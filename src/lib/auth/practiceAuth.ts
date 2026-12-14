/**
 * CR-08 auth + RBAC helpers. Username+PIN maps to a synthetic email so
 * kids never share real contact data (PRD 18.3 R-A2/R-A6).
 */
import type { Session } from '@supabase/supabase-js';
import { getSupabase } from '../supabase/client';
import { turnstileToken } from '../qb/turnstile';

export const EMAIL_DOMAIN = 'students.ioe-practice.example';
export const USERNAME_RE = /^[a-z0-9_-]{3,20}$/;

export type PracticeRole = 'admin' | 'student' | 'teacher';

export interface PracticeAccount {
  id: string;
  username: string;
  display_name: string;
  role: PracticeRole;
  /** CR-23: lop goi y tu bai placement (null khi chua lam). */
  placement_grade?: string | null;
}

export function usernameToEmail(username: string): string {
  return `${username.trim().toLowerCase()}@${EMAIL_DOMAIN}`;
}

export async function login(username: string, pin: string): Promise<string | null> {
  // CR-108: invisible Turnstile token cho Supabase Auth captcha - bo qua
  // khi captcha chua bat; bot cu phai qua challenge moi goi duoc.
  const captchaToken = await turnstileToken();
  const { error } = await (await getSupabase()).auth.signInWithPassword({
    email: usernameToEmail(username),
    password: pin,
    options: captchaToken ? { captchaToken } : undefined,
  });
  return error ? 'Tên đăng nhập hoặc mã PIN chưa đúng.' : null;
}

export async function logout(): Promise<void> {
  // r13: signOut() reports failure through its error channel, not a
  // throw - silently discarding it makes a failed logout look done.
  const { error } = await (await getSupabase()).auth.signOut();
  if (error) throw error;
}

/**
 * r281: local-scope sign-out - removes the persisted session
 * synchronously (no server roundtrip) so navigation never waits on
 * the network and a shared school device cannot auto-login the
 * previous account on next launch.
 */
export async function logoutLocal(): Promise<void> {
  const { error } = await (await getSupabase()).auth.signOut({ scope: 'local' });
  if (error) throw error;
}

/** r283: bounded race - stragglers/rejects resolve `fallback`, the
    timer is cleared on every settle. */
export function withTimeout<T>(p: Promise<T>, ms: number, fallback: T): Promise<T> {
  return new Promise<T>((resolve) => {
    const timer = setTimeout(() => resolve(fallback), ms);
    p.then(
      (v) => { clearTimeout(timer); resolve(v); },
      () => { clearTimeout(timer); resolve(fallback); },
    );
  });
}

/**
 * r281: remote revocation of a captured access token, fire-and-forget.
 * The bearer is explicit, so it revokes the OLD session server-side
 * and can never touch a successor session - unlike a late-settling
 * global signOut(), which removes whatever session is then stored.
 * r283: non-2xx resolves `fetch` too - the status is logged (never the
 * token); `keepalive` lets a same-tick tab close still send it.
 */
export function revokeSessionRemotely(accessToken: string): void {
  const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
  const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;
  if (!url || !key) {
    console.warn('remote revoke skipped: Supabase env missing');
    return;
  }
  void fetch(`${url}/auth/v1/logout?scope=global`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${accessToken}`, apikey: key },
    keepalive: true,
  })
    .then((res) => { if (!res.ok) console.warn(`remote revoke returned ${res.status}`); })
    .catch((e) => console.warn('remote revoke failed:', e));
}

/* r283: getSession() can trigger a refresh-token network call for
   expired sessions - the capture gets a bound so teardown still runs
   on a stalled school network. */
const TEARDOWN_CAPTURE_TIMEOUT_MS = 1500;

/**
 * r281-r283: end the stored session without ever touching a successor.
 * `expectedUid` is the bound uid captured synchronously BEFORE the
 * teardown pends - if the stored session resolves to a different user
 * (a successor signed in mid-flight) the wipe+revoke is skipped whole.
 * A failed/stalled capture resolves null: the local wipe still runs
 * (idempotent, no server wait) and remote revoke is skipped since
 * there is no token to pin it to.
 */
export async function endSessionLocally(expectedUid: string | null): Promise<void> {
  const session = await withTimeout(
    getSession().catch((e) => { console.warn('session capture failed:', e); return null; }),
    TEARDOWN_CAPTURE_TIMEOUT_MS,
    null,
  );
  const token = session?.access_token ?? null;
  if (expectedUid && session && session.user.id !== expectedUid) {
    console.info('session teardown skipped: stored session changed hands');
    return;
  }
  await logoutLocal().catch((e) => console.warn('local signOut failed:', e));
  if (token) revokeSessionRemotely(token);
}

/** CR-17: student self-service PIN change (Supabase password update on the
 *  live session). PIN is alphanumeric, >= 6 chars - matches practice-admin. */
export async function changePin(newPin: string): Promise<string | null> {
  if (newPin.length < 6) return 'Mã PIN cần ít nhất 6 ký tự.';
  const { error } = await (await getSupabase()).auth.updateUser({ password: newPin });
  return error ? 'Chưa đổi được mã PIN - thử lại nhé.' : null;
}

export async function getSession(): Promise<Session | null> {
  /* r283: the error channel was silently discarded - a failed capture
     is unobservable without this. */
  const { data, error } = await (await getSupabase()).auth.getSession();
  if (error) console.warn('getSession failed:', error.message);
  return data.session;
}

export async function onAuthChange(callback: (session: Session | null) => void): Promise<{
  unsubscribe: () => void;
}> {
  const { data } = (await getSupabase()).auth.onAuthStateChange((_event, session) => {
    callback(session);
  });
  return data.subscription;
}

/** Own row in practice.accounts - RLS restricts it to self/admin. */
export async function fetchMyAccount(): Promise<PracticeAccount | null> {
  const { data: { user } } = await (await getSupabase()).auth.getUser();
  if (!user) return null;
  const { data, error } = await (await getSupabase())
    .from('accounts')
    .select('id, username, display_name, role, placement_grade')
    .eq('id', user.id)
    .maybeSingle();
  // maybeSingle phan biet "khong co row" voi "query loi" - loi phai log ra
  // chu khong tra null nhu khong co account (im lang sai quyen hien thi).
  if (error) console.warn('[auth] fetch my account:', error.message);
  return (data as PracticeAccount | null) ?? null;
}

/** Union of class_grade_scopes across the student's enrollments. */
export async function fetchMyAllowedGrades(): Promise<string[]> {
  const supa = await getSupabase();
  const { data: { user } } = await supa.auth.getUser();
  if (!user) return [];
  // Chi lay scopes cua cac lop account nay da enroll - doc ca bang tra
  // moi truong lop tren he thong cho moi hoc sinh (unbounded + sai scope).
  const { data: enr, error: enrErr } = await supa
    .from('enrollments')
    .select('class_id')
    .eq('student_id', user.id);
  if (enrErr) console.warn('[auth] fetch enrollments:', enrErr.message);
  const classIds = (enr ?? []).map((r: { class_id: string }) => r.class_id);
  if (!classIds.length) return [];
  // bounded-ok: classIds la enrollments cua 1 hoc sinh - it lop.
  const { data, error } = await supa
    .from('class_grade_scopes')
    .select('grade_id')
    .in('class_id', classIds);
  // query loi khong duoc render nhu "khong co quyen truy cap" - log de biet.
  if (error) console.warn('[auth] fetch allowed grades:', error.message);
  const ids = new Set((data ?? []).map((r: { grade_id: string }) => r.grade_id));
  return [...ids].sort();
}

import { useCallback, useEffect, useRef, useState } from 'react';
import { getSupabase } from '../lib/supabase/client';
import { fetchAllRows } from '../lib/supabase/fetch-all';
import type { PracticeAccount } from '../lib/auth/practiceAuth';
import { fetchRecentResults, type ResultWithStudent } from '../lib/practiceResults';
import {
  assignmentClose,
  assignmentCreate,
  assignmentList,
  assignmentRemediate,
  assignmentReport,
  type AssignmentReport,
  type ListRow,
  type ReportSkillStudentRow,
} from '../lib/assignments';
import ClassTroubleCard from './ClassTroubleCard';
import ReviewQueueCard from './ReviewQueueCard';
import OutreachTab from './admin/OutreachTab';
import BulkImportCard from './admin/BulkImportCard';
import { GRADES } from '../data/grades';
import {
  BODY,
  CARD,
  CARD_TINT,
  CHIP_SKY,
  H1,
  H2,
  NAV_PILL,
  SCREEN_ENTER,
} from '../lib/ui/tokens';
import { IconCrown } from './icons';

const INPUT =
  'w-full rounded-2xl border-2 border-sky-200 bg-sky-50 px-4 py-3 text-base font-bold text-sky-900 shadow-inner transition placeholder:font-normal placeholder:text-sky-400 focus:border-sky-400 focus:bg-white focus:outline-none focus:ring-4 focus:ring-sky-300/70';
const BTN =
  'rounded-2xl bg-gradient-to-b from-emerald-400 to-emerald-600 px-5 py-3 text-base font-extrabold text-white shadow-[inset_0_-3px_0_rgba(0,0,0,0.15),0_3px_8px_-3px_rgba(0,0,0,0.25)] transition hover:-translate-y-0.5 active:translate-y-0 active:scale-95 disabled:translate-y-0 disabled:opacity-60 motion-reduce:transition-none motion-reduce:hover:translate-y-0 focus:outline-none focus:ring-4 focus:ring-emerald-400';
const BTN_SECONDARY =
  'rounded-2xl bg-white px-4 py-2 text-sm font-bold text-sky-700 ring-1 ring-sky-200 transition hover:bg-sky-50 focus:outline-none focus:ring-4 focus:ring-sky-300';
const BTN_DANGER =
  'rounded-2xl bg-white px-4 py-2 text-sm font-bold text-rose-600 ring-1 ring-rose-200 transition hover:bg-rose-50 focus:outline-none focus:ring-4 focus:ring-rose-300';

type Tab = 'accounts' | 'classes' | 'enroll' | 'scope' | 'assign' | 'progress' | 'review' | 'gtm';

interface PracticeClass {
  id: string;
  name: string;
  grade_id: string;
  school_year: string | null;
  join_code: string;
}

interface AdminScreenProps {
  account: PracticeAccount;
  onSignOut: () => void;
  /** r281: sign-out in flight - the CTA disables so repeat taps no-op. */
  signingOut?: boolean;
  /** Preview the practice flow (all grades) without leaving admin. */
  onPractice?: () => void;
}

export default function AdminScreen({ account, onSignOut, signingOut, onPractice }: AdminScreenProps) {
  // CR-98: teachers land here too - account creation and question review
  // stay admin-only; class/assignment surfaces are already RLS-scoped.
  const isAdmin = account.role === 'admin';
  const [tab, setTab] = useState<Tab>(isAdmin ? 'accounts' : 'classes');
  const [toast, setToast] = useState<string | null>(null);
  const [accounts, setAccounts] = useState<PracticeAccount[]>([]);
  const [classes, setClasses] = useState<PracticeClass[]>([]);
  const [enrolled, setEnrolled] = useState<Record<string, string[]>>({});
  const [scopes, setScopes] = useState<Record<string, string[]>>({});
  const [enrollClassId, setEnrollClassId] = useState('');
  const [scopeClassId, setScopeClassId] = useState('');

  const [newUser, setNewUser] = useState({ username: '', displayName: '', pin: '' });
  const [newClass, setNewClass] = useState({ name: '', gradeId: 'grade-2', schoolYear: '' });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [results, setResults] = useState<ResultWithStudent[] | null>(null);

  // r15: every post-await state write carries a generation - a refresh
  // issued before a mutation-triggered one must never overwrite it.
  const refreshGenRef = useRef(0);

  useEffect(() => {
    if (tab !== 'progress' || results !== null) return;
    const gen = ++refreshGenRef.current;
    void fetchRecentResults().then((r) => {
      if (gen === refreshGenRef.current) setResults(r);
    });
    return () => { refreshGenRef.current++; };
  }, [tab, results]);

  const say = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2500);
  }, []);

  const refresh = useCallback(async () => {
    const gen = ++refreshGenRef.current;
    const supa = await getSupabase();
    // r5: ca 4 bang deu vuot duoc cap ~1000 rows o quy mo multi-school -
    // phai paginate va fail-closed (loi -> hien thong bao, khong render
    // du lieu truncated nhu the la day du).
    const [a, c, e, s] = await Promise.all([
      fetchAllRows<PracticeAccount>((f, t) => supa.from('accounts').select('id, username, display_name, role, placement_grade').order('username').range(f, t)),
      fetchAllRows<PracticeClass>((f, t) => supa.from('classes').select('id, name, grade_id, school_year, join_code').order('name').range(f, t)),
      fetchAllRows<{ class_id: string; student_id: string }>((f, t) => supa.from('enrollments').select('class_id, student_id').order('class_id').order('student_id').range(f, t)),
      fetchAllRows<{ class_id: string; grade_id: string }>((f, t) => supa.from('class_grade_scopes').select('class_id, grade_id').order('class_id').order('grade_id').range(f, t)),
    ]);
    const loadErr = a.error ?? c.error ?? e.error ?? s.error;
    const truncated = a.truncated || c.truncated || e.truncated || s.truncated;
    if (gen !== refreshGenRef.current) return; // a newer refresh owns the view
    if (loadErr || truncated) {
      say(`Không tải hết dữ liệu quản trị - vui lòng thử lại.`);
      if (loadErr) console.error('[admin] refresh:', loadErr.message);
      else console.error('[admin] refresh truncated');
    }
    setAccounts(a.rows);
    setClasses(c.rows);
    const emap: Record<string, string[]> = {};
    for (const r of e.rows) {
      (emap[r.class_id] ??= []).push(r.student_id);
    }
    setEnrolled(emap);
    const smap: Record<string, string[]> = {};
    for (const r of s.rows) {
      (smap[r.class_id] ??= []).push(r.grade_id);
    }
    setScopes(smap);
  }, [say]);

  useEffect(() => {
    void refresh();
    return () => { refreshGenRef.current++; }; // unmount invalidates in-flight
  }, [refresh]);

  async function invokeAdmin(payload: Record<string, unknown>): Promise<{ err: string | null; accountId?: string }> {
    const { data, error } = await (await getSupabase()).functions.invoke('practice-admin', { body: payload });
    if (error) return { err: data?.error ?? error.message };
    if (data?.error) return { err: data.error };
    return { err: null, accountId: data?.accountId };
  }

  async function handleCreateAccount(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { err } = await invokeAdmin({
      action: 'create-account',
      username: newUser.username,
      displayName: newUser.displayName,
      pin: newUser.pin,
      role: 'student',
    });
    setBusy(false);
    if (err) return setError(err);
    setNewUser({ username: '', displayName: '', pin: '' });
    say(`Đã tạo tài khoản ${newUser.username}`);
    void refresh();
  }

  async function handleResetPin(acc: PracticeAccount): Promise<void> {
    const pin = window.prompt(`Mã PIN mới cho ${acc.username} (tối thiểu 6 ký tự):`);
    if (!pin) return;
    const { err } = await invokeAdmin({ action: 'reset-pin', accountId: acc.id, pin });
    if (err) return setError(err);
    say(`Đã đổi PIN cho ${acc.username}`);
  }

  async function handleDeleteAccount(acc: PracticeAccount): Promise<void> {
    if (!window.confirm(`Xóa tài khoản ${acc.username}?`)) return;
    const { err } = await invokeAdmin({ action: 'delete-account', accountId: acc.id });
    if (err) return setError(err);
    say(`Đã xóa ${acc.username}`);
    void refresh();
  }

  async function handleCreateClass(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error: err } = await (await getSupabase()).from('classes').insert({
      name: newClass.name.trim(),
      grade_id: newClass.gradeId,
      school_year: newClass.schoolYear.trim() || null,
      created_by: account.id,
    });
    setBusy(false);
    if (err) return setError('Lớp đã tồn tại hoặc dữ liệu chưa hợp lệ.');
    setNewClass({ name: '', gradeId: 'grade-2', schoolYear: '' });
    say(`Đã tạo lớp ${newClass.name}`);
    void refresh();
  }

  async function handleDeleteClass(cls: PracticeClass): Promise<void> {
    if (!window.confirm(`Xóa lớp ${cls.name}?`)) return;
    const { error: delErr } = await (await getSupabase()).from('classes').delete().eq('id', cls.id);
    if (delErr) return setError('Không xóa được lớp - vui lòng thử lại.');
    say(`Đã xóa lớp ${cls.name}`);
    void refresh();
  }

  async function toggleEnroll(classId: string, studentId: string, isIn: boolean): Promise<void> {
    const supa = await getSupabase();
    const { error: eErr } = isIn
      ? await supa.from('enrollments').delete().eq('class_id', classId).eq('student_id', studentId)
      : await supa.from('enrollments').insert({ class_id: classId, student_id: studentId });
    if (eErr) return setError('Không cập nhật được danh sách lớp - vui lòng thử lại.');
    void refresh();
  }

  async function toggleScope(classId: string, gradeId: string, isOn: boolean): Promise<void> {
    const supa = await getSupabase();
    const { error: sErr } = isOn
      ? await supa.from('class_grade_scopes').delete().eq('class_id', classId).eq('grade_id', gradeId)
      : await supa.from('class_grade_scopes').insert({ class_id: classId, grade_id: gradeId });
    if (sErr) return setError('Không cập nhật được phạm vi lớp - vui lòng thử lại.');
    void refresh();
  }

  const tabs: { id: Tab; label: string }[] = [
    ...(isAdmin ? [{ id: 'accounts' as Tab, label: 'Tài khoản' }] : []),
    { id: 'classes', label: 'Lớp học' },
    // CR-98: enrollment is self-service via join codes - direct roster
    // assignment stays admin-only.
    ...(isAdmin ? [{ id: 'enroll' as Tab, label: 'Gán học sinh' }] : []),
    { id: 'scope', label: 'Nội dung' },
    { id: 'assign', label: 'Giao bài' },
    { id: 'progress', label: 'Tiến độ' },
    ...(isAdmin ? [{ id: 'review' as Tab, label: 'Duyệt câu hỏi' }] : []),
    ...(isAdmin ? [{ id: 'gtm' as Tab, label: 'Tiếp thị' }] : []),
  ];
  const students = accounts.filter((a) => a.role === 'student');

  return (
    <div className={`mx-auto max-w-3xl px-4 py-6 ${SCREEN_ENTER}`}>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <button type="button" onClick={onSignOut} disabled={signingOut} data-testid="admin-signout" className={NAV_PILL}>
          {signingOut ? 'Đang đăng xuất...' : 'Thoát'}
        </button>
        {onPractice && (
          <button type="button" onClick={onPractice} data-testid="admin-practice" className={NAV_PILL}>
            Luyện thử
          </button>
        )}
        <h1 className={H1}>Quản trị</h1>
        {/* CR-12 DS-X5: gold role badge for the admin identity chip. */}
        <span
          className="ml-auto inline-flex min-h-9 items-center gap-1.5 rounded-full bg-gradient-to-b from-amber-100 to-amber-200 px-3 py-1 text-sm font-bold text-amber-900 shadow-md ring-1 ring-amber-300/80"
        >
          <span aria-hidden="true" className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-white/70 text-xs"><IconCrown size={18} className="inline-block" /></span>
          {account.display_name}
        </span>
      </div>

      <div className="mb-4 flex flex-wrap gap-2">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            data-testid={`admin-tab-${t.id}`}
            onClick={() => { setTab(t.id); setError(null); }}
            className={
              tab === t.id
                ? 'rounded-full bg-gradient-to-b from-blue-400 to-blue-600 px-5 py-2 text-base font-bold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.4),0_4px_10px_-3px_rgba(37,99,235,0.5)] transition focus:outline-none focus:ring-4 focus:ring-blue-300'
                : `${CHIP_SKY} cursor-pointer transition hover:bg-sky-100`
            }
          >
            {t.label}
          </button>
        ))}
      </div>

      {toast && (
        <div data-testid="admin-toast" className={`mb-4 ${CARD_TINT.emerald} py-3 text-center font-bold`}>
          {toast}
        </div>
      )}
      {error && (
        <div data-testid="admin-error" className={`mb-4 ${CARD_TINT.rose} py-3 text-center font-bold`}>
          {error}
        </div>
      )}

      {tab === 'accounts' && (
        <div className={CARD}>
          <h2 className={`mb-4 ${H2}`}>Tài khoản</h2>
          <form data-testid="account-create-form" onSubmit={handleCreateAccount} className="mb-6 grid gap-3 sm:grid-cols-4">
            <input
              data-testid="account-username"
              className={INPUT}
              placeholder="tên đăng nhập"
              value={newUser.username}
              onChange={(e) => setNewUser({ ...newUser, username: e.target.value })}
            />
            <input
              data-testid="account-displayname"
              className={INPUT}
              placeholder="tên hiển thị"
              value={newUser.displayName}
              onChange={(e) => setNewUser({ ...newUser, displayName: e.target.value })}
            />
            <input
              data-testid="account-pin"
              className={INPUT}
              placeholder="PIN (>=6 số)"
              inputMode="numeric"
              value={newUser.pin}
              onChange={(e) => setNewUser({ ...newUser, pin: e.target.value })}
            />
            <button data-testid="account-create-submit" className={BTN} disabled={busy} type="submit">
              Tạo tài khoản
            </button>
          </form>
          <BulkImportCard classes={classes} onDone={() => void refresh()} invokeAdmin={invokeAdmin} />
          <ul data-testid="account-list" className="flex flex-col gap-2">
            {accounts.map((a) => (
              <li
                key={a.id}
                data-testid={`account-row-${a.username}`}
                className="flex flex-wrap items-center gap-2 rounded-2xl bg-gradient-to-r from-sky-50 to-white px-4 py-3 shadow-sm ring-1 ring-sky-100 transition hover:bg-sky-100/60 hover:shadow-md hover:ring-sky-200"
              >
                <span className={`${BODY} font-bold`}>{a.display_name}</span>
                <span className="text-sm text-sky-600">@{a.username}</span>
                <span className="rounded-full bg-blue-50 px-2 py-0.5 text-xs font-bold text-blue-700 ring-1 ring-blue-200">
                  {a.role === 'admin' ? 'Quản trị' : 'Học sinh'}
                </span>
                <span className="ml-auto flex gap-2">
                  <button type="button" className={BTN_SECONDARY} onClick={() => handleResetPin(a)}>
                    Đổi PIN
                  </button>
                  <button type="button" className={BTN_DANGER} onClick={() => handleDeleteAccount(a)}>
                    Xóa
                  </button>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {tab === 'classes' && (
        <div className={CARD}>
          <h2 className={`mb-4 ${H2}`}>Lớp học</h2>
          <form data-testid="class-create-form" onSubmit={handleCreateClass} className="mb-6 grid gap-3 sm:grid-cols-4">
            <input
              data-testid="class-name"
              className={INPUT}
              placeholder="tên lớp (vd: 3A1)"
              value={newClass.name}
              onChange={(e) => setNewClass({ ...newClass, name: e.target.value })}
            />
            <select
              data-testid="class-grade"
              className={INPUT}
              value={newClass.gradeId}
              onChange={(e) => setNewClass({ ...newClass, gradeId: e.target.value })}
            >
              {GRADES.map((g) => (
                <option key={g.id} value={g.id}>{g.name}</option>
              ))}
            </select>
            <input
              data-testid="class-year"
              className={INPUT}
              placeholder="năm học (vd: 2026-2027)"
              value={newClass.schoolYear}
              onChange={(e) => setNewClass({ ...newClass, schoolYear: e.target.value })}
            />
            <button data-testid="class-create-submit" className={BTN} disabled={busy} type="submit">
              Tạo lớp
            </button>
          </form>
          <ul data-testid="class-list" className="flex flex-col gap-2">
            {classes.map((c) => (
              <li
                key={c.id}
                data-testid={`class-row-${c.name}`}
                className="flex flex-wrap items-center gap-2 rounded-2xl bg-gradient-to-r from-sky-50 to-white px-4 py-3 shadow-sm ring-1 ring-sky-100 transition hover:bg-sky-100/60 hover:shadow-md hover:ring-sky-200"
              >
                <span className={`${BODY} font-bold`}>{c.name}</span>
                <span className="text-sm text-sky-600">
                  {GRADES.find((g) => g.id === c.grade_id)?.name ?? c.grade_id}
                  {c.school_year ? ` · ${c.school_year}` : ''}
                </span>
                <span
                  data-testid={`class-code-${c.name}`}
                  className="rounded-lg bg-sky-100 px-2.5 py-1 font-display text-sm font-extrabold tracking-[0.2em] text-sky-800 ring-1 ring-sky-200"
                  title="Mã lớp - học sinh nhập mã này để tự vào lớp"
                >
                  {c.join_code}
                </span>
                <button type="button" className={`ml-auto ${BTN_DANGER}`} onClick={() => handleDeleteClass(c)}>
                  Xóa
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {tab === 'enroll' && isAdmin && (
        <div className={CARD}>
          <h2 className={`mb-4 ${H2}`}>Gán học sinh vào lớp</h2>
          <select
            data-testid="enroll-class-select"
            className={`mb-4 ${INPUT}`}
            value={enrollClassId}
            onChange={(e) => setEnrollClassId(e.target.value)}
          >
            <option value="">- chọn lớp -</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
          {enrollClassId && (
            <ul data-testid="enroll-student-list" className="flex flex-col gap-2">
              {students.map((s) => {
                const isIn = (enrolled[enrollClassId] ?? []).includes(s.id);
                return (
                  <li key={s.id} className="flex items-center gap-3 rounded-2xl bg-sky-50 px-4 py-3 ring-1 ring-sky-100">
                    <span className={`${BODY} font-bold`}>{s.display_name}</span>
                    <span className="text-sm text-sky-600">@{s.username}</span>
                    <button
                      type="button"
                      data-testid={`enroll-toggle-${s.username}`}
                      className={`ml-auto ${isIn ? BTN_SECONDARY : BTN}`}
                      onClick={() => toggleEnroll(enrollClassId, s.id, isIn)}
                    >
                      {isIn ? 'Gỡ khỏi lớp' : 'Thêm vào lớp'}
                    </button>
                  </li>
                );
              })}
              {students.length === 0 && (
                <li className="py-4 text-center text-slate-500">Chưa có học sinh nào - hãy tạo tài khoản trước.</li>
              )}
            </ul>
          )}
        </div>
      )}

      {tab === 'scope' && (
        <div className={CARD}>
          <h2 className={`mb-4 ${H2}`}>Nội dung lớp được học</h2>
          <select
            data-testid="scope-class-select"
            className={`mb-4 ${INPUT}`}
            value={scopeClassId}
            onChange={(e) => setScopeClassId(e.target.value)}
          >
            <option value="">- chọn lớp -</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
          {scopeClassId && (
            <div className="grid gap-3 sm:grid-cols-2">
              {GRADES.map((g) => {
                const isOn = (scopes[scopeClassId] ?? []).includes(g.id);
                return (
                  <button
                    key={g.id}
                    type="button"
                    data-testid={`scope-grade-${g.id}`}
                    onClick={() => toggleScope(scopeClassId, g.id, isOn)}
                    className={`min-h-[76px] rounded-3xl border-4 p-4 text-left font-display text-xl font-bold transition hover:-translate-y-0.5 active:scale-95 motion-reduce:transition-none motion-reduce:hover:translate-y-0 focus:outline-none focus:ring-4 ${
                      isOn
                        ? 'border-emerald-400 bg-gradient-to-b from-emerald-50 to-emerald-100/60 text-emerald-800 shadow-[inset_0_2px_0_rgba(255,255,255,0.9),0_6px_14px_-6px_rgba(5,150,105,0.4)] focus:ring-emerald-300'
                        : 'border-slate-200 bg-gradient-to-b from-white to-sky-50/70 text-slate-500 shadow-[inset_0_2px_0_rgba(255,255,255,0.9),0_4px_10px_-4px_rgba(15,23,42,0.12)] focus:ring-sky-300'
                    }`}
                  >
                    {g.name}
                    <span className="block text-sm font-normal">
                      {isOn ? 'Đang mở' : 'Chưa mở'}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {tab === 'assign' && (
        <AssignmentsPanel classes={classes} scopes={scopes} say={say} setError={setError} />
      )}

      {tab === 'review' && (
        <div className={CARD}>
          <ReviewQueueCard />
        </div>
      )}

      {tab === 'gtm' && isAdmin && <OutreachTab onError={setError} />}

      {tab === 'progress' && (
        <div className={CARD}>
          <h2 className={`mb-4 ${H2}`}>Tiến độ học sinh</h2>
          {results !== null && (
            <WeeklyReport results={results} classes={classes} enrolled={enrolled} />
          )}
          <ClassTroubleCard classes={classes} />
          {results === null && <p className={BODY}>Đang tải...</p>}
          {results !== null && results.length === 0 && (
            <p className={BODY} data-testid="progress-empty">
              Chưa có kết quả nào - học sinh hoàn thành bài luyện tập sẽ xuất hiện ở đây.
            </p>
          )}
          {results !== null && results.length > 0 && (
            <ProgressTable results={results} students={students} />
          )}
        </div>
      )}
    </div>
  );
}

const GRADE_NAME = new Map(GRADES.map((g) => [g.id, g.name]));

/** Tong hop ket qua theo hoc sinh - moi hoc sinh 1 dong, sap xep theo lan choi gan nhat. */
function ProgressTable({ results, students }: { results: ResultWithStudent[]; students: PracticeAccount[] }) {
  const byAccount = new Map<string, ResultWithStudent[]>();
  for (const r of results) {
    const arr = byAccount.get(r.account_id) ?? [];
    arr.push(r);
    byAccount.set(r.account_id, arr);
  }
  const nameOf = (id: string) =>
    students.find((s) => s.id === id)?.display_name ??
    results.find((r) => r.account_id === id)?.accounts?.display_name ??
    '-';
  const rows = [...byAccount.entries()]
    .map(([id, rs]) => {
      const correct = rs.reduce((s, r) => s + r.correct_count, 0);
      const total = rs.reduce((s, r) => s + r.total_questions, 0);
      const grades = [...new Set(rs.map((r) => r.grade_id))].map((g) => GRADE_NAME.get(g) ?? g);
      return { id, batches: rs.length, correct, total, pct: total ? Math.round((correct / total) * 100) : 0, last: rs[0]?.created_at, grades };
    })
    .sort((a, b) => (b.last ?? '').localeCompare(a.last ?? ''));
  return (
    <div className="overflow-x-auto rounded-2xl bg-sky-50 p-4 ring-1 ring-sky-100" data-testid="progress-table">
      <table className="w-full text-left text-sm">
        <thead>
          <tr className="border-b-2 border-sky-100 text-sky-700">
            <th className="py-2 pr-3">Học sinh</th>
            <th className="py-2 pr-3">Số bài</th>
            <th className="py-2 pr-3">Đúng</th>
            <th className="py-2 pr-3">Tỉ lệ</th>
            <th className="py-2 pr-3">Vùng đất</th>
            <th className="py-2 pr-3">Lớp gợi ý</th>
            <th className="py-2">Lần cuối</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-sky-50">
          {rows.map((r) => (
            <tr key={r.id}>
              <td className="py-2 pr-3 font-bold text-sky-900">{nameOf(r.id)}</td>
              <td className="py-2 pr-3">{r.batches}</td>
              <td className="py-2 pr-3">{r.correct}/{r.total}</td>
              <td className="py-2 pr-3">
                <span className={`inline-block min-w-12 rounded-full px-2 py-0.5 text-center font-bold ${r.pct >= 80 ? 'bg-emerald-100 text-emerald-700' : r.pct >= 50 ? 'bg-amber-100 text-amber-700' : 'bg-rose-100 text-rose-700'}`}>
                  {r.pct}%
                </span>
              </td>
              <td className="py-2 pr-3 text-xs">{r.grades.join(', ')}</td>
              <td className="py-2 pr-3 text-xs">
                {students.find((s) => s.id === r.id)?.placement_grade
                  ? (GRADE_NAME.get(students.find((s) => s.id === r.id)!.placement_grade!) ?? '-')
                  : '-'}
              </td>
              <td className="py-2 text-xs text-slate-500">
                {r.last ? new Date(r.last).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }) : '-'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** CR-23: bao cao tuan - tong hop 7 ngay gan nhat theo lop de GV nam tien do. */
function WeeklyReport({
  results,
  classes,
  enrolled,
}: {
  results: ResultWithStudent[];
  classes: PracticeClass[];
  enrolled: Record<string, string[]>;
}) {
  const since = Date.now() - 7 * 24 * 3600 * 1000;
  const week = results.filter((r) => new Date(r.created_at).getTime() >= since);
  const active = new Set(week.map((r) => r.account_id)).size;
  const correct = week.reduce((s, r) => s + r.correct_count, 0);
  const total = week.reduce((s, r) => s + r.total_questions, 0);
  const perClass = classes.map((c) => {
    const ids = new Set(enrolled[c.id] ?? []);
    const rows = week.filter((r) => ids.has(r.account_id));
    const c2 = rows.reduce((s, r) => s + r.correct_count, 0);
    const t2 = rows.reduce((s, r) => s + r.total_questions, 0);
    return {
      name: c.name,
      sessions: rows.length,
      active: new Set(rows.map((r) => r.account_id)).size,
      students: ids.size,
      pct: t2 ? Math.round((c2 / t2) * 100) : null,
    };
  });
  return (
    <div className="mb-4 rounded-2xl bg-sky-50 p-4 ring-1 ring-sky-100" data-testid="weekly-report">
      <h3 className="mb-2 text-base font-bold text-sky-900">Báo cáo tuần (7 ngày)</h3>
      <p className={`${BODY} mb-3`}>
        {week.length} lượt luyện - {active} học sinh hoạt động - tỉ lệ đúng{' '}
        {total ? Math.round((correct / total) * 100) : 0}%
      </p>
      {perClass.length > 0 && (
        <ul className="flex flex-col gap-1.5">
          {perClass.map((c) => (
            <li key={c.name} className="flex flex-wrap gap-2 text-sm">
              <span className="font-bold text-sky-900">{c.name}</span>
              <span className="text-sky-700">
                {c.sessions} lượt - {c.active}/{c.students} HS -{' '}
                {c.pct === null ? 'chưa có dữ liệu' : `${c.pct}% đúng`}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

const PROGRAM_LABELS: Record<string, string> = {
  english: 'Tiếng Anh',
  math: 'Toán tiếng Anh',
  science: 'Khoa học tiếng Anh',
};

/**
 * CR-98: teacher assigns a fixed đề to a class - everyone sits the SAME
 * question set, once. List shows completion at a glance; the report
 * drills into per-student scores and per-question accuracy, and the
 * "luyện lại" action mints a remediation assignment on the weak skills.
 */
function AssignmentsPanel({ classes, scopes, say, setError }: {
  classes: PracticeClass[];
  scopes: Record<string, string[]>;
  say: (msg: string) => void;
  setError: (msg: string | null) => void;
}) {
  const [classId, setClassId] = useState('');
  const [rows, setRows] = useState<ListRow[] | null>(null);
  const [listError, setListError] = useState<string | null>(null);
  const [form, setForm] = useState({ title: '', gradeId: '', programId: 'english', count: 10, due: '' });
  const [busy, setBusy] = useState(false);
  const [report, setReport] = useState<{ id: string; data: AssignmentReport } | null>(null);
  const [remediateDue, setRemediateDue] = useState('');

  const classGrades = scopes[classId] ?? [];

  // Generation + identity guards: a reload for a class that is no longer
  // selected (e.g. a mutation finishing after the teacher switched away)
  // must not paint that class's rows under the current selection.
  const reloadGen = useRef(0);
  const classIdRef = useRef(classId);
  const reload = useCallback(async (cid: string) => {
    // Identity guard first: a stale-class reload must not even bump the
    // generation, or it cancels the selected class's in-flight request.
    if (cid !== classIdRef.current) return;
    const gen = ++reloadGen.current;
    if (!cid) { setRows(null); setListError(null); return; }
    const { rows: list, error } = await assignmentList(cid);
    if (gen === reloadGen.current && cid === classIdRef.current) {
      setRows(error ? null : list);
      setListError(error);
    }
  }, []);

  useEffect(() => {
    classIdRef.current = classId;
    setReport(null);
    setRows(null);
    setListError(null);
    void reload(classId);
  }, [classId, reload]);

  // default grade = first scope the class allows (RPC enforces it anyway)
  useEffect(() => {
    setForm((f) => ({ ...f, gradeId: classGrades.includes(f.gradeId) ? f.gradeId : (classGrades[0] ?? '') }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [classId]);

  async function handleCreate(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    if (!classId || !form.gradeId || !form.due || busy) return;
    setBusy(true);
    setError(null);
    const res = await assignmentCreate(
      classId, form.title.trim(), form.gradeId, form.programId,
      form.count, new Date(form.due).toISOString(),
    );
    setBusy(false);
    if ('error' in res) {
      setError(res.error === 'grade-out-of-scope'
        ? 'Lớp này chưa được mở nội dung cho khối đó - kiểm tra tab Nội dung.'
        : res.error === 'no-eligible-questions'
          ? 'Ngân hàng chưa có đủ câu hỏi cho lựa chọn này.'
          : `Chưa tạo được bài (${res.error}).`);
      return;
    }
    say('Đã giao bài cho lớp.');
    setForm((f) => ({ ...f, title: '' }));
    void reload(classId);
  }

  async function handleReport(id: string): Promise<void> {
    if (report?.id === id) { setReport(null); return; }
    const { data, error } = await assignmentReport(id);
    if (!data) { setError(error ? `Chưa tải được báo cáo (${error}).` : 'Chưa tải được báo cáo.'); return; }
    setReport({ id, data });
  }

  async function handleClose(id: string): Promise<void> {
    const res = await assignmentClose(id);
    if (!res.ok) { setError('Chưa đóng được bài.'); return; }
    say('Đã đóng bài.');
    setReport(null);
    void reload(classId);
  }

  async function handleRemediate(id: string): Promise<void> {
    if (!remediateDue) { setError('Chọn hạn nộp cho bài luyện lại.'); return; }
    const res = await assignmentRemediate(id, new Date(remediateDue).toISOString());
    if ('error' in res) {
      setError(res.error === 'no-weak-skills'
        ? 'Lớp làm tốt cả rồi - chưa cần bài luyện lại.'
        : `Chưa tạo được bài luyện lại (${res.error}).`);
      return;
    }
    say('Đã giao bài luyện lại cho lớp.');
    setReport(null);
    void reload(classId);
  }

  return (
    <div className={CARD}>
      <h2 className={`mb-4 ${H2}`}>Giao bài cho lớp</h2>
      <select
        data-testid="assign-class-select"
        aria-label="Chọn lớp để giao bài"
        className={`mb-4 ${INPUT}`}
        value={classId}
        onChange={(e) => setClassId(e.target.value)}
      >
        <option value="">- chọn lớp -</option>
        {classes.map((c) => (
          <option key={c.id} value={c.id}>{c.name}</option>
        ))}
      </select>

      {classId && classGrades.length === 0 && (
        <p className={`mb-4 ${CARD_TINT.amber} py-3 text-center font-bold`}>
          Lớp chưa được mở nội dung - sang tab Nội dung để bật khối trước khi giao bài.
        </p>
      )}

      {classId && classGrades.length > 0 && (
        <form data-testid="assign-create-form" onSubmit={handleCreate} className="mb-6 grid gap-3">
          <input
            data-testid="assign-title"
            aria-label="Tên bài tập"
            className={INPUT}
            placeholder="tên bài (vd: Kiểm tra từ vựng Unit 5)"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <select
              data-testid="assign-grade"
              aria-label="Khối lớp"
              className={INPUT}
              value={form.gradeId}
              onChange={(e) => setForm({ ...form, gradeId: e.target.value })}
            >
              {classGrades.map((g) => (
                <option key={g} value={g}>{GRADE_NAME.get(g) ?? g}</option>
              ))}
            </select>
            <select
              data-testid="assign-program"
              aria-label="Môn học"
              className={INPUT}
              value={form.programId}
              onChange={(e) => setForm({ ...form, programId: e.target.value })}
            >
              {Object.entries(PROGRAM_LABELS).map(([id, label]) => (
                <option key={id} value={id}>{label}</option>
              ))}
            </select>
            <select
              data-testid="assign-count"
              aria-label="Số câu hỏi"
              className={INPUT}
              value={form.count}
              onChange={(e) => setForm({ ...form, count: Number(e.target.value) })}
            >
              {[5, 10, 15, 20].map((n) => (
                <option key={n} value={n}>{n} câu</option>
              ))}
            </select>
            <input
              data-testid="assign-due"
              aria-label="Hạn nộp bài"
              title="Hạn nộp bài"
              type="datetime-local"
              className={INPUT}
              value={form.due}
              onChange={(e) => setForm({ ...form, due: e.target.value })}
            />
          </div>
          <button
            data-testid="assign-create-submit"
            className={BTN}
            disabled={busy || !form.title.trim() || !form.due}
            type="submit"
          >
            Giao bài
          </button>
        </form>
      )}

      {classId && listError && (
        <div data-testid="assign-list-error" className="flex items-center justify-between gap-3 rounded-xl bg-rose-50 px-4 py-2 text-sm font-bold text-rose-700 ring-1 ring-rose-200">
          <span>Chưa tải được danh sách bài của lớp.</span>
          <button
            type="button"
            data-testid="assign-list-retry"
            onClick={() => void reload(classId)}
            className="shrink-0 rounded-lg bg-rose-600 px-3 py-1.5 text-white transition hover:bg-rose-500 active:scale-95"
          >
            Thử lại
          </button>
        </div>
      )}
      {classId && (
        <ul data-testid="assign-list" className="flex flex-col gap-2">
          {(rows ?? []).map((r) => (
            <li key={r.id} className="rounded-2xl bg-gradient-to-r from-sky-50 to-white px-4 py-3 shadow-sm ring-1 ring-sky-100">
              <div className="flex flex-wrap items-center gap-2">
                <span className={`${BODY} font-bold`}>{r.title}</span>
                <span className="text-sm text-sky-600">
                  {PROGRAM_LABELS[r.programId] ?? r.programId} · {GRADE_NAME.get(r.gradeId) ?? r.gradeId}
                </span>
                <span className={`rounded-full px-2 py-0.5 text-xs font-bold ring-1 ${
                  r.status === 'closed' ? 'bg-slate-100 text-slate-600 ring-slate-300' : 'bg-emerald-50 text-emerald-700 ring-emerald-200'
                }`}>
                  {r.status === 'closed' ? 'Đã đóng' : 'Đang mở'}
                </span>
                <span className="ml-auto text-sm font-bold text-sky-800" data-testid={`assign-progress-${r.id}`}>
                  {r.submitted}/{r.roster} nộp{r.started > 0 ? ` · ${r.started} đang làm` : ''}
                </span>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-slate-500">
                <span>hạn {new Date(r.dueAt).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })}</span>
                <span className="ml-auto flex gap-2">
                  <button type="button" className={BTN_SECONDARY} data-testid={`assign-report-${r.id}`} onClick={() => void handleReport(r.id)}>
                    {report?.id === r.id ? 'Ẩn báo cáo' : 'Báo cáo'}
                  </button>
                  {r.status !== 'closed' && (
                    <button type="button" className={BTN_DANGER} onClick={() => void handleClose(r.id)}>
                      Đóng bài
                    </button>
                  )}
                </span>
              </div>
              {report?.id === r.id && (
                <div className="mt-3 rounded-2xl bg-white/70 p-3 ring-1 ring-sky-100" data-testid={`assign-report-panel-${r.id}`}>
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-sky-100 text-sky-700">
                        <th className="py-1.5 pr-3">Học sinh</th>
                        <th className="py-1.5 pr-3">Trạng thái</th>
                        <th className="py-1.5 pr-3">Điểm</th>
                        <th className="py-1.5">Thời gian</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-sky-50">
                      {report.data.roster.map((s) => (
                        <tr key={s.student_id}>
                          <td className="py-1.5 pr-3 font-bold text-sky-900">{s.student_name}</td>
                          <td className="py-1.5 pr-3">
                            {s.submitted_at
                              ? (s.late ? 'Nộp muộn' : 'Đã nộp')
                              : s.started_at ? 'Đang làm'
                                : new Date(report.data.assignment.due_at) < new Date()
                                  ? <span className="font-bold text-rose-600">Quá hạn, chưa nộp</span>
                                  : 'Chưa làm'}
                          </td>
                          <td className="py-1.5 pr-3 font-bold">
                            {s.submitted_at ? `${s.score}/${s.total}` : '-'}
                          </td>
                          <td className="py-1.5 text-slate-500">
                            {s.time_sec ? `${Math.round(s.time_sec / 60)}p` : '-'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {report.data.questions.length > 0 && (
                    <div className="mt-3">
                      <p className="mb-1.5 text-xs font-bold uppercase tracking-wide text-sky-700">Câu sai nhiều nhất</p>
                      <ul className="flex flex-col gap-1">
                        {report.data.questions.slice(0, 5).map((q) => (
                          <li key={q.q_id} className="flex items-center gap-2 text-sm">
                            <span className={`inline-block w-14 rounded-full px-2 py-0.5 text-center text-xs font-bold ${
                              q.accuracy >= 0.8 ? 'bg-emerald-100 text-emerald-700' : q.accuracy >= 0.5 ? 'bg-amber-100 text-amber-700' : 'bg-rose-100 text-rose-700'
                            }`}>
                              {Math.round(q.accuracy * 100)}%
                            </span>
                            <span className="text-sky-800">{q.skill ?? q.q_id}</span>
                            <span className="text-xs text-slate-400">({q.attempts} lượt)</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {/* CR-125: trouble groups - em nao yeu ky nang nao (accuracy <70%).
                      Co the giao bai luyen lai ngay bang nut ben duoi. */}
                  {(report.data.skill_students ?? []).filter((s) => s.accuracy < 0.7).length > 0 && (
                    <div className="mt-3" data-testid={`assign-trouble-groups-${r.id}`}>
                      <p className="mb-1.5 text-xs font-bold uppercase tracking-wide text-sky-700">Em nào yếu kỹ năng nào</p>
                      <ul className="flex flex-col gap-1.5">
                        {Object.entries(
                          (report.data.skill_students ?? [])
                            .filter((s) => s.accuracy < 0.7)
                            .reduce<Record<string, ReportSkillStudentRow[]>>((acc, s) => {
                              const k = s.skill ?? 'Khác';
                              (acc[k] ??= []).push(s);
                              return acc;
                            }, {}),
                        ).map(([skill, students]) => (
                          <li key={skill} className="text-sm">
                            <span className="font-bold text-sky-800">{skill}:</span>{' '}
                            {students.map((s) => (
                              <span key={s.student_id} className="mr-2 inline-flex items-center gap-1">
                                <span className="text-sky-900">{s.student_name}</span>
                                <span className="rounded-full bg-rose-100 px-1.5 py-0.5 text-xs font-bold text-rose-700">
                                  {Math.round(s.accuracy * 100)}%
                                </span>
                              </span>
                            ))}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-sky-100 pt-3">
                    <input
                      type="datetime-local"
                      className="rounded-xl border-2 border-sky-200 bg-white px-3 py-1.5 text-sm font-bold text-sky-900 focus:border-sky-400 focus:outline-none"
                      value={remediateDue}
                      onChange={(e) => setRemediateDue(e.target.value)}
                    />
                    <button
                      type="button"
                      className={BTN_SECONDARY}
                      data-testid={`assign-remediate-${r.id}`}
                      onClick={() => void handleRemediate(r.id)}
                    >
                      Giao bài luyện lại phần yếu
                    </button>
                  </div>
                </div>
              )}
            </li>
          ))}
          {rows !== null && rows.length === 0 && (
            <li className="py-4 text-center text-slate-500" data-testid="assign-empty">
              Chưa giao bài nào - tạo bài ở form phía trên.
            </li>
          )}
        </ul>
      )}
    </div>
  );
}

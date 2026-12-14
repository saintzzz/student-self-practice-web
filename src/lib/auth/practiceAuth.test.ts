import { afterEach, describe, expect, it, vi } from 'vitest';
import { endSessionLocally, logout, usernameToEmail, USERNAME_RE, EMAIL_DOMAIN } from './practiceAuth';

const signOutMock = vi.fn(async () => ({ error: null }));
type SessionRes = { data: { session: { user: { id: string }; access_token: string } | null }; error: null };
const getSessionMock = vi.fn(async (): Promise<SessionRes> => ({ data: { session: null }, error: null }));
vi.mock('../supabase/client', () => ({
  getSupabase: async () => ({ auth: { signOut: signOutMock, getSession: getSessionMock } }),
  isSupabaseConfigured: () => true,
}));

const session = (uid: string) => ({ user: { id: uid }, access_token: `tok-${uid}` });

describe('practiceAuth username mapping (CR-08)', () => {
  it('maps username to the synthetic student email domain', () => {
    expect(usernameToEmail('BeAn_03')).toBe(`bean_03@${EMAIL_DOMAIN}`);
    expect(usernameToEmail('  hs-lop3  ')).toBe(`hs-lop3@${EMAIL_DOMAIN}`);
  });

  it('USERNAME_RE accepts lowercase letters, digits, dash and underscore (3-20)', () => {
    for (const ok of ['hs01', 'be_an-3', 'a'.repeat(20), '123456']) {
      expect(USERNAME_RE.test(ok), ok).toBe(true);
    }
    for (const bad of ['ab', 'A' + 'b'.repeat(19) + 'a', 'có dấu', 'sp ace', 'x'.repeat(21), '']) {
      expect(USERNAME_RE.test(bad), bad).toBe(false);
    }
  });
});

describe('logout - r13 signOut error propagation', () => {
  it('rejects when signOut reports an error through its channel', async () => {
    signOutMock.mockResolvedValueOnce({ error: { message: 'revoke failed' } as never });
    await expect(logout()).rejects.toThrow('revoke failed');
    signOutMock.mockResolvedValueOnce({ error: null });
    await expect(logout()).resolves.toBeUndefined();
  });
});

describe('endSessionLocally - r283 teardown race', () => {
  afterEach(() => {
    signOutMock.mockClear();
    getSessionMock.mockReset().mockResolvedValue({ data: { session: null }, error: null } as SessionRes);
    vi.useRealTimers();
  });

  it('wipes the local session when capture rejects', async () => {
    getSessionMock.mockRejectedValueOnce(new Error('storage dead'));
    await endSessionLocally('u1');
    expect(signOutMock).toHaveBeenCalledWith({ scope: 'local' });
  });

  it('wipes the local session when capture hangs past the bound', async () => {
    vi.useFakeTimers();
    getSessionMock.mockReturnValueOnce(new Promise(() => {}) as never);
    const done = endSessionLocally('u1');
    await vi.advanceTimersByTimeAsync(1600);
    await done;
    expect(signOutMock).toHaveBeenCalledWith({ scope: 'local' });
  });

  it('skips the wipe when the stored session changed hands mid-capture', async () => {
    /* successor signed in while the capture pended - wiping or
       revoking now would kill THEIR session. */
    getSessionMock.mockResolvedValueOnce({ data: { session: session('u2') }, error: null });
    await endSessionLocally('u1');
    expect(signOutMock).not.toHaveBeenCalled();
  });

  it('wipes and revokes the matching session', async () => {
    const fetchSpy = vi.fn(async () => ({ ok: true }));
    vi.stubGlobal('fetch', fetchSpy);
    vi.stubEnv('VITE_SUPABASE_URL', 'https://x.supabase.co');
    vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', 'key');
    getSessionMock.mockResolvedValueOnce({ data: { session: session('u1') }, error: null });
    await endSessionLocally('u1');
    expect(signOutMock).toHaveBeenCalledWith({ scope: 'local' });
    expect(fetchSpy).toHaveBeenCalledWith(
      'https://x.supabase.co/auth/v1/logout?scope=global',
      expect.objectContaining({ headers: expect.objectContaining({ Authorization: 'Bearer tok-u1' }) }),
    );
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });
});

import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';

// r17 cross-tab-stale-session: once the app bound a real account uid,
// a session change delivered from another tab (switch or sign-out)
// must reload to a clean slate - this tab would otherwise keep
// displaying the old student while new requests authenticate as the
// new one.

type Session = { user: { id: string } };
const sessionRef = { current: { user: { id: 'user-a' } } as Session | null };
let authCb: ((session: Session | null) => void) | null = null;

vi.mock('./lib/supabase/client', () => ({
  isSupabaseConfigured: () => true,
  getSupabase: vi.fn(),
}));

vi.mock('./lib/auth/practiceAuth', () => ({
  getSession: vi.fn(async () => sessionRef.current),
  fetchMyAccount: vi.fn(async () => ({
    id: 'user-a',
    role: 'student',
    display_name: 'An A',
    parent_email: null,
    parent_verified: false,
  })),
  fetchMyAllowedGrades: vi.fn(async () => ['grade-1', 'grade-2', 'grade-3', 'grade-4', 'grade-5']),
  logout: vi.fn(async () => undefined),
  logoutLocal: vi.fn(async () => undefined),
  revokeSessionRemotely: vi.fn(),
  endSessionLocally: vi.fn(async () => undefined),
  withTimeout: vi.fn(<T,>(p: Promise<T>) => p),
  onAuthChange: vi.fn(async (cb: (s: Session | null) => void) => {
    authCb = cb;
    return { unsubscribe: () => undefined };
  }),
}));

const reloadSpy = vi.fn();
vi.mock('./lib/reload', () => ({ reloadPage: () => reloadSpy() }));

vi.mock('./lib/engagement/sync', () => ({
  bindEngagement: vi.fn(async () => undefined),
  flushEngagement: vi.fn(async () => true),
  unbindEngagement: vi.fn(),
}));

vi.mock('./lib/engagement/store', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./lib/engagement/store')>();
  return {
    ...actual,
    getOwnerAccountId: vi.fn(() => 'user-a'),
    clearEngagementLocal: vi.fn(),
  };
});

vi.mock('./lib/practiceResults', () => ({
  bindActivityOwner: vi.fn(async () => undefined),
}));

import App from './App';
import { endSessionLocally } from './lib/auth/practiceAuth';
import { flushEngagement } from './lib/engagement/sync';
import { clearEngagementLocal } from './lib/engagement/store';
import userEvent from '@testing-library/user-event';

afterEach(() => {
  reloadSpy.mockClear();
  vi.mocked(clearEngagementLocal).mockClear();
  vi.mocked(flushEngagement).mockReset().mockResolvedValue(true);
  authCb = null;
  sessionRef.current = { user: { id: 'user-a' } };
});

describe('App cross-tab auth change (r17)', () => {
  it('reloads when the session changes to a different account', async () => {
    render(<App />);
    await waitFor(() => expect(screen.getByTestId('grade-card-grade-1')).toBeVisible());
    expect(authCb).not.toBeNull();

    act(() => authCb!({ user: { id: 'user-b' } }));
    expect(reloadSpy).toHaveBeenCalledTimes(1);
  });

  it('reloads when the session is dropped from another tab', async () => {
    render(<App />);
    await waitFor(() => expect(screen.getByTestId('grade-card-grade-1')).toBeVisible());

    act(() => authCb!(null));
    expect(reloadSpy).toHaveBeenCalledTimes(1);
  });

  it('ignores same-uid events (token refresh, re-validation)', async () => {
    render(<App />);
    await waitFor(() => expect(screen.getByTestId('grade-card-grade-1')).toBeVisible());

    act(() => authCb!({ user: { id: 'user-a' } }));
    expect(reloadSpy).not.toHaveBeenCalled();
  });

  it('r280 own sign-out lands on login without the reload race', async () => {
    /* auth-js awaits SIGNED_OUT subscribers inside _removeSession
       before the teardown resolves - simulate that ordering: the uid
       is unbound BEFORE the await, so authCb(null) must not reload. */
    vi.mocked(endSessionLocally).mockImplementationOnce(async () => {
      authCb?.(null);
    });
    render(<App />);
    await waitFor(() => expect(screen.getByTestId('grade-card-grade-1')).toBeVisible());

    await userEvent.click(screen.getByTestId('signout-button'));
    await waitFor(() => expect(screen.getByTestId('login-username')).toBeTruthy());
    expect(reloadSpy).not.toHaveBeenCalled();
  });

  it('r281 a synced flush clears the owned blob on sign-out', async () => {
    render(<App />);
    await waitFor(() => expect(screen.getByTestId('grade-card-grade-1')).toBeVisible());

    await userEvent.click(screen.getByTestId('signout-button'));
    await waitFor(() => expect(screen.getByTestId('login-username')).toBeTruthy());
    expect(clearEngagementLocal).toHaveBeenCalledTimes(1);
  });

  it('r281 a failed flush keeps the local blob (no clearEngagementLocal)', async () => {
    /* The blocker this regression guards: a discard-the-boolean wrapper
       resolved the race `true` even when the push never reached the
       server, so sign-out wiped progress that exists nowhere else. */
    vi.mocked(flushEngagement).mockResolvedValueOnce(false);
    render(<App />);
    await waitFor(() => expect(screen.getByTestId('grade-card-grade-1')).toBeVisible());

    await userEvent.click(screen.getByTestId('signout-button'));
    await waitFor(() => expect(screen.getByTestId('login-username')).toBeTruthy());
    expect(clearEngagementLocal).not.toHaveBeenCalled();
  });
});

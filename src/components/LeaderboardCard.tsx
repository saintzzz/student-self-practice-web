import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchClassLeaderboard, fetchLeaderboard, type LeaderboardEntry } from '../lib/leaderboard';
import { fetchMyClassName } from '../lib/classJoin';
import { isSupabaseConfigured } from '../lib/supabase/client';
import { CARD_DAY, BTN_SECONDARY_PAPER, ROW_DAY } from '../lib/ui/tokens';
import { useViewer } from '../lib/viewer/ViewerContext';
import { IconLock, IconMedal, IconTrophy } from './icons';

interface LeaderboardCardProps {
  gradeId: string;
  /** Guest -> lock prompt instead of any data. */
  isGuest: boolean;
  onLogin?: () => void;
  /** r281: student "Đăng nhập lại" runs a real sign-out - it disables
      while the teardown runs so repeat taps no-op. */
  signingOut?: boolean;
}

const MEDAL_COLORS = ['text-amber-500', 'text-slate-400', 'text-orange-500'];

/**
 * CR-30: weekly leaderboard card on the grade home screen. Aggregate
 * standings only (name + weekly totals) - the rpc never exposes other
 * students' history.
 */
export default function LeaderboardCard({ gradeId, isGuest, onLogin, signingOut }: LeaderboardCardProps) {
  const [entries, setEntries] = useState<LeaderboardEntry[] | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [unauth, setUnauth] = useState(false);
  const configured = isSupabaseConfigured();
  const { density } = useViewer();
  const gen = useRef(0);
  const headingRef = useRef<HTMLHeadingElement>(null);

  /* CR-163 (W53): enrolled students get a second scope - their own
     class - shown FIRST because it is the winnable board (IOE's
     nested-cohort lesson). Non-enrolled callers never see the tab. */
  const [scope, setScope] = useState<'grade' | 'class'>('grade');
  const [className, setClassName] = useState<string | null>(null);
  const [classResolved, setClassResolved] = useState(false);

  useEffect(() => {
    if (isGuest || !configured) return;
    let alive = true;
    void fetchMyClassName().then((name) => {
      if (!alive) return;
      setClassName(name);
      if (name) setScope('class');
      setClassResolved(true);
    });
    return () => { alive = false; };
  }, [isGuest, configured]);

  const load = useCallback(() => {
    const g = ++gen.current;
    setLoaded(false);
    setFailed(false);
    setUnauth(false);
    const request = scope === 'class'
      ? fetchClassLeaderboard()
      : fetchLeaderboard(gradeId);
    void request.then((res) => {
      if (g !== gen.current) return;
      if (res.status === 'ok') setEntries(res.rows);
      else if (res.status === 'unauth') setUnauth(true);
      else setFailed(true);
      setLoaded(true);
    });
  }, [gradeId, scope]);

  useEffect(() => {
    if (isGuest || !configured || !classResolved) return;
    load();
  }, [gradeId, isGuest, configured, classResolved, load]);

  /* r276: after a retry-initiated success the error block (and its
     focused button) unmounts - return focus to the card heading. */
  const wasFailed = useRef(false);
  useEffect(() => {
    if (failed) wasFailed.current = true;
    else if (wasFailed.current && loaded) {
      wasFailed.current = false;
      headingRef.current?.focus();
    }
  }, [failed, loaded]);

  return (
    <div data-testid="leaderboard-card" className={`mt-4 ${CARD_DAY} text-left`}>
      <h2 ref={headingRef} tabIndex={-1} className="font-display text-xl font-extrabold text-amber-800"><IconTrophy size={20} className="mr-1.5 inline-block" /> Bảng xếp hạng tuần</h2>
      {className && !isGuest && (
        <div className="mt-2 inline-flex rounded-xl bg-sky-100 p-1" role="group" aria-label="Phạm vi xếp hạng">
          {([
            { id: 'class', label: 'Lớp tôi' },
            { id: 'grade', label: 'Toàn khối' },
          ] as const).map((s) => (
            <button
              key={s.id}
              type="button"
              data-testid={`leaderboard-scope-${s.id}`}
              aria-pressed={scope === s.id}
              onClick={() => setScope(s.id)}
              className={`min-h-[44px] rounded-lg px-4 py-2 text-sm font-extrabold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 motion-reduce:transition-none ${
                scope === s.id
                  ? 'bg-white text-amber-800 shadow-sm ring-1 ring-amber-300'
                  : 'text-sky-800/70 hover:text-sky-900'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
      )}
      {scope === 'class' && className && (
        <p data-testid="leaderboard-class-name" className="mt-1 text-xs font-bold text-slate-500">
          {className}
        </p>
      )}
      {isGuest || unauth ? (
        <div className="mt-3 text-center">
          <p className="text-sm font-semibold text-slate-600">
            {unauth && !isGuest
              /* r278: App now passes onLogin for every auth mode, so
                 an expired signed-in session gets the real button. */
              ? 'Phiên đăng nhập đã hết - em đăng nhập lại để thi đua nhé.'
              : 'Đăng nhập để thi đua xếp hạng với các bạn cùng lớp nhé!'}
          </p>
          {onLogin && (
            <button
              type="button"
              data-testid="leaderboard-login"
              onClick={onLogin}
              disabled={signingOut}
              className={`mt-3 ${BTN_SECONDARY_PAPER}`}
              style={{ minHeight: density.primaryMinH }}
            >
              {signingOut ? 'Đang đăng xuất...' : 'Đăng nhập'}
            </button>
          )}
        </div>
      ) : !configured ? (
        /* CR-73: explicit locked/empty state when Supabase is absent -
           the card used to spin "Đang tải…" forever. CR-159 r276: no
           "thử lại" promise here - retry cannot fix a missing env. */
        <p data-testid="leaderboard-locked" className="mt-3 text-sm font-semibold text-slate-500">
          <IconLock size={16} className="mr-1 inline-block" /> Bảng xếp hạng tạm chưa kết nối.
        </p>
      ) : !loaded ? (
        <p className="mt-3 text-sm font-semibold text-slate-500">Đang tải bảng xếp hạng...</p>
      ) : failed ? (
        <div data-testid="leaderboard-error" role="alert" className="mt-3">
          <p className="text-sm font-semibold text-rose-600">Chưa tải được bảng xếp hạng - em thử lại nhé.</p>
          <button
            type="button"
            data-testid="leaderboard-retry"
            onClick={load}
            className={`mt-2 ${BTN_SECONDARY_PAPER}`}
          >
            Thử lại
          </button>
        </div>
      ) : entries!.length === 0 ? (
        <p data-testid="leaderboard-empty" className="mt-3 text-sm font-semibold text-slate-600">
          Chưa có ai lên bảng tuần này - bé hãy là người đầu tiên!
        </p>
      ) : (
        <ul className="mt-3 space-y-1.5">
          {entries!.map((entry) => (
            <li
              key={`${entry.rank}-${entry.display_name}`}
              data-testid={`leaderboard-row-${entry.rank}`}
              className={`flex items-center gap-3 rounded-xl px-3 py-2 ${
                entry.is_me
                  ? 'bg-amber-100 ring-2 ring-amber-400'
                  : ROW_DAY
              }`}
            >
              <span className="w-8 shrink-0 text-center font-display text-lg font-extrabold text-sky-950">
                {entry.rank <= 3
                  ? <><IconMedal size={20} className={`mx-auto ${MEDAL_COLORS[entry.rank - 1]}`} /><span className="sr-only">Hạng {entry.rank}</span></>
                  : `${entry.rank}`}
              </span>
              <span className={`min-w-0 flex-1 truncate text-sm font-bold ${entry.is_me ? 'text-amber-800' : 'text-sky-950'}`}>
                {entry.display_name}
                {entry.is_me && ' (mình)'}
              </span>
              <span className="shrink-0 text-sm font-extrabold text-amber-800">
                {entry.weekly_points} điểm
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

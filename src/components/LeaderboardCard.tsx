import { useCallback, useEffect, useState } from 'react';
import { fetchLeaderboard, type LeaderboardEntry } from '../lib/leaderboard';
import { isSupabaseConfigured } from '../lib/supabase/client';
import { CARD_DAY, BTN_SECONDARY_PAPER, ROW_DAY } from '../lib/ui/tokens';
import { useViewer } from '../lib/viewer/ViewerContext';
import { IconLock, IconMedal, IconTrophy } from './icons';

interface LeaderboardCardProps {
  gradeId: string;
  /** Guest -> lock prompt instead of any data. */
  isGuest: boolean;
  onLogin?: () => void;
}

const MEDAL_COLORS = ['text-amber-500', 'text-slate-400', 'text-orange-500'];

/**
 * CR-30: weekly leaderboard card on the grade home screen. Aggregate
 * standings only (name + weekly totals) - the rpc never exposes other
 * students' history.
 */
export default function LeaderboardCard({ gradeId, isGuest, onLogin }: LeaderboardCardProps) {
  const [entries, setEntries] = useState<LeaderboardEntry[] | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const configured = isSupabaseConfigured();
  const { density } = useViewer();

  const load = useCallback(() => {
    setLoaded(false);
    setFailed(false);
    void fetchLeaderboard(gradeId).then((rows) => {
      if (rows === null) {
        /* CR-159: the rpc collapses errors AND no-session to null - a
           configured+signed-in viewer seeing null is a fetch failure,
           not an empty board, so it gets the retry affordance. */
        setFailed(true);
      } else {
        setEntries(rows);
      }
      setLoaded(true);
    });
  }, [gradeId]);

  useEffect(() => {
    if (isGuest || !configured) return;
    load();
  }, [gradeId, isGuest, configured, load]);

  return (
    <div data-testid="leaderboard-card" className={`mt-4 ${CARD_DAY} text-left`}>
      <h2 className="font-display text-xl font-extrabold text-amber-800"><IconTrophy size={20} className="mr-1.5 inline-block" /> Bảng xếp hạng tuần</h2>
      {isGuest ? (
        <div className="mt-3 text-center">
          <p className="text-sm font-semibold text-slate-600">
            Đăng nhập để thi đua xếp hạng với các bạn cùng lớp nhé!
          </p>
          {onLogin && (
            <button
              type="button"
              data-testid="leaderboard-login"
              onClick={onLogin}
              className={`mt-3 ${BTN_SECONDARY_PAPER}`}
              style={{ minHeight: density.primaryMinH }}
            >
              Đăng nhập
            </button>
          )}
        </div>
      ) : !configured ? (
        /* CR-73: explicit locked/empty state when Supabase is absent -
           the card used to spin "Đang tải…" forever. */
        <p data-testid="leaderboard-locked" className="mt-3 text-sm font-semibold text-slate-500">
          <IconLock size={16} className="mr-1 inline-block" /> Bảng xếp hạng tạm chưa kết nối - thử lại sau nhé!
        </p>
      ) : !loaded ? (
        <p className="mt-3 text-sm font-semibold text-slate-500">Đang tải bảng xếp hạng...</p>
      ) : failed ? (
        <div data-testid="leaderboard-error" className="mt-3">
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

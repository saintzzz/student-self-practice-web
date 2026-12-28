import { getSupabase } from './supabase/client';
import { getSession } from './auth/practiceAuth';

export interface LeaderboardEntry {
  rank: number;
  display_name: string;
  weekly_points: number;
  weekly_correct: number;
  is_me: boolean;
}

/**
 * CR-30: weekly leaderboard per grade via the aggregate-only
 * weekly_leaderboard rpc.
 * CR-159 (r276): the result discriminates no-session from fetch
 * failure - 'unauth' routes to the login affordance, 'error' routes
 * to retry; conflating them gave an expired session an endless
 * retry loop with no way out.
 */
export type LeaderboardResult =
  | { status: 'ok'; rows: LeaderboardEntry[] }
  | { status: 'unauth' }
  | { status: 'error' };

export async function fetchLeaderboard(gradeId: string, limit = 10): Promise<LeaderboardResult> {
  try {
    const session = await getSession();
    if (!session) return { status: 'unauth' };
    const { data, error } = await (await getSupabase()).rpc('weekly_leaderboard', {
      p_grade_id: gradeId,
      p_limit: limit,
    });
    if (error) return { status: 'error' };
    return { status: 'ok', rows: (data ?? []) as LeaderboardEntry[] };
  } catch {
    return { status: 'error' };
  }
}

/**
 * CR-163 (W53): class-scope weekly board - the caller's own class
 * resolved server-side from enrollments, same aggregate-only
 * contract as the grade board. Non-enrolled callers get an empty
 * ok result; the card hides the scope tab for them entirely.
 */
export async function fetchClassLeaderboard(limit = 10): Promise<LeaderboardResult> {
  try {
    const session = await getSession();
    if (!session) return { status: 'unauth' };
    const { data, error } = await (await getSupabase()).rpc('class_weekly_leaderboard', {
      p_limit: limit,
    });
    if (error) return { status: 'error' };
    return { status: 'ok', rows: (data ?? []) as LeaderboardEntry[] };
  } catch {
    return { status: 'error' };
  }
}

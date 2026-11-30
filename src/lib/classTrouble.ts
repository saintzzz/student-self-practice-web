/** CR-152 (edu-research W49 G2): class practice trouble-spots.
 *  Typed wrapper for the class_practice_trouble RPC - same fail-closed
 *  shape as assignments.ts (unconfigured/guest -> empty ok; RPC error
 *  surfaces as error). */

import { getSupabase } from './supabase/client';

export interface TroubleSkillRow {
  skill: string;
  subject: string;
  attempts: number;
  wrong: number;
  accuracy: number;
  /** Enrolled learners below 60% on this skill (min 3 attempts each). */
  learnersWeak: number;
}

export interface TroubleQuestionRow {
  questionId: string;
  prompt: string;
  skill: string;
  attempts: number;
  wrong: number;
  /** Distinct enrolled learners who missed this question. */
  learnersMissed: number;
}

export interface ClassTroubleReport {
  days: number;
  roster: number;
  learnersWithEvents: number;
  events: number;
  skills: TroubleSkillRow[];
  questions: TroubleQuestionRow[];
}

const msg = (e: unknown): string =>
  e instanceof Error ? e.message : typeof e === 'object' && e && 'message' in e ? String((e as { message: unknown }).message) : 'unknown';

/** Resolve the client; null = unconfigured/guest (legitimate empty). */
async function tryClient(): Promise<{ rpc: (fn: string, args?: Record<string, unknown>) => Promise<unknown> } | null> {
  try {
    const supa = (await getSupabase()) as { rpc?: unknown } | null | undefined;
    return supa && typeof supa.rpc === 'function' ? (supa as never) : null;
  } catch {
    return null;
  }
}

export async function classPracticeTrouble(
  classId: string,
  days = 30,
): Promise<{ data: ClassTroubleReport | null; error: string | null }> {
  const supa = await tryClient();
  if (!supa) return { data: null, error: null };
  try {
    const { data, error } = (await supa.rpc('class_practice_trouble', {
      p_class_id: classId,
      p_days: days,
    })) as { data: unknown; error: { message?: string } | null };
    if (error) return { data: null, error: msg(error) };
    if (!data || typeof data !== 'object') return { data: null, error: null };
    const d = data as Record<string, unknown>;
    return {
      data: {
        days: Number(d.days ?? days),
        roster: Number(d.roster ?? 0),
        learnersWithEvents: Number(d.learnersWithEvents ?? 0),
        events: Number(d.events ?? 0),
        skills: ((d.skills ?? []) as Record<string, unknown>[]).map((r) => ({
          skill: String(r.skill ?? ''),
          subject: String(r.subject ?? ''),
          attempts: Number(r.attempts ?? 0),
          wrong: Number(r.wrong ?? 0),
          accuracy: Number(r.accuracy ?? 0),
          learnersWeak: Number(r.learners_weak ?? 0),
        })),
        questions: ((d.questions ?? []) as Record<string, unknown>[]).map((r) => ({
          questionId: String(r.question_id ?? ''),
          prompt: String(r.prompt ?? ''),
          skill: String(r.skill ?? ''),
          attempts: Number(r.attempts ?? 0),
          wrong: Number(r.wrong ?? 0),
          learnersMissed: Number(r.learners_missed ?? 0),
        })),
      },
      error: null,
    };
  } catch (e) {
    return { data: null, error: msg(e) };
  }
}

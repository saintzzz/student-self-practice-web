import { describe, expect, it, vi, beforeEach } from 'vitest';
import { classPracticeTrouble } from './classTrouble';

// CR-152: wrapper maps snake_case RPC payload, fails closed.

const rpcMock = vi.fn();

vi.mock('./supabase/client', () => ({
  isSupabaseConfigured: () => true,
  getSupabase: vi.fn(async () => ({
    rpc: (name: string, args: unknown) => rpcMock(name, args),
  })),
}));

describe('classPracticeTrouble', () => {
  beforeEach(() => rpcMock.mockReset());

  it('calls the RPC with class id + day window', async () => {
    rpcMock.mockResolvedValue({ data: { days: 30, roster: 0, learnersWithEvents: 0, events: 0, skills: [], questions: [] }, error: null });
    await classPracticeTrouble('cls-1');
    expect(rpcMock).toHaveBeenCalledWith('class_practice_trouble', { p_class_id: 'cls-1', p_days: 30 });
  });

  it('maps snake_case rows to the typed report', async () => {
    rpcMock.mockResolvedValue({
      data: {
        days: 30, roster: 12, learnersWithEvents: 9, events: 400,
        skills: [{ skill: 'grammar-use-of-english', subject: 'english', attempts: 40, wrong: 18, accuracy: 55, learners_weak: 3 }],
        questions: [{ question_id: 'q9', prompt: 'She ___ to school.', skill: 'grammar-use-of-english', attempts: 20, wrong: 12, learners_missed: 4 }],
      },
      error: null,
    });
    const { data, error } = await classPracticeTrouble('cls-1');
    expect(error).toBeNull();
    expect(data?.roster).toBe(12);
    expect(data?.learnersWithEvents).toBe(9);
    expect(data?.skills[0]).toMatchObject({ skill: 'grammar-use-of-english', accuracy: 55, learnersWeak: 3 });
    expect(data?.questions[0]).toMatchObject({ questionId: 'q9', learnersMissed: 4 });
  });

  it('surfaces an RPC error instead of fabricating a report', async () => {
    rpcMock.mockResolvedValue({ data: null, error: { message: 'forbidden' } });
    const { data, error } = await classPracticeTrouble('cls-x');
    expect(data).toBeNull();
    expect(error).toBe('forbidden');
  });

  it('null payload reads as empty ok', async () => {
    rpcMock.mockResolvedValue({ data: null, error: null });
    const { data, error } = await classPracticeTrouble('cls-1');
    expect(data).toBeNull();
    expect(error).toBeNull();
  });
});

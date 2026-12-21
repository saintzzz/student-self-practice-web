import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import ExamScreen from './ExamScreen';
import { resetForTests } from '../lib/engagement/store';
import type { QbRow } from '../lib/qb/bank';

/**
 * CR-143 math-vi live arena (AC-143.*): math-vi has no bundled pool, so
 * a live race cannot regenerate the room's set from the seed - it pulls
 * the fixed snapshot via the member-only `arena_live_questions` RPC.
 * These tests pin the client branch: seeded generation must NOT run
 * (it throws for bank-only programs) and the RPC rows must render as
 * the identical sheet.
 */

const { liveQuestionsMock, subscribeMock, liveStateMock, liveFinishMock, liveLeaveMock, getSessionMock, createExamSpy } =
  vi.hoisted(() => ({
    liveQuestionsMock: vi.fn(),
    subscribeMock: vi.fn(),
    liveStateMock: vi.fn(),
    liveFinishMock: vi.fn(),
    liveLeaveMock: vi.fn(),
    getSessionMock: vi.fn(),
    createExamSpy: vi.fn(),
  }));

vi.mock('../lib/arenaLive', () => ({
  liveRoomQuestions: liveQuestionsMock,
  liveRoomState: liveStateMock,
  liveRoomFinish: liveFinishMock,
  liveRoomLeave: liveLeaveMock,
  subscribeLiveRoom: subscribeMock,
}));

vi.mock('../lib/auth/practiceAuth', () => ({ getSession: getSessionMock }));

vi.mock('../lib/supabase/client', () => ({
  getSupabase: async () => ({ rpc: vi.fn() }),
  isSupabaseConfigured: () => true,
}));

vi.mock('../lib/practiceResults', () => ({
  saveExamResult: vi.fn(),
  bindActivityOwner: vi.fn(),
  activityOwnerMatches: vi.fn(async () => true),
}));

vi.mock('../lib/exam/examSession', async () => {
  const actual = await vi.importActual<typeof import('../lib/exam/examSession')>('../lib/exam/examSession');
  return { ...actual, createExam: createExamSpy };
});

const ROW = (id: string, n: number): QbRow => ({
  id,
  grade: 3,
  subject: 'math-vi',
  domain: 'so-hoc',
  skill: 'cong-tru',
  question_type: 'mcq',
  difficulty: 1,
  topic_key: null,
  prompt_text: `${n} + ${n} = ?`,
  transcript: null,
  passage: null,
  choices: [String(n + n), String(n + n + 1), String(n + n - 1), String(n * n)],
  variant_group_id: null,
  asset_paths: [],
  audio_transcripts: [],
});

const LIVE = { kind: 'live' as const, seed: 'live-X-1', liveRoomId: 'room-1' };
const fakeChannel = { send: vi.fn(), sendProgress: vi.fn(), sendFinish: vi.fn(), unsubscribe: vi.fn() };

function renderLive() {
  render(
    <ExamScreen
      programId="math-vi"
      gradeId="grade-3"
      gradeLabel="Lớp 3"
      studentName="Minh"
      mode="arena"
      arena={LIVE}
      onExit={vi.fn()}
    />,
  );
}

describe('CR-143: live arena on a bank-only program', () => {
  beforeEach(() => {
    resetForTests();
    vi.clearAllMocks();
    getSessionMock.mockResolvedValue({ user: { id: 'me-id' } });
    subscribeMock.mockResolvedValue(fakeChannel);
    liveStateMock.mockResolvedValue({ status: 'racing', hostId: 'host', players: [] });
    liveFinishMock.mockResolvedValue({ ok: true });
  });

  it('begin pulls the room snapshot via arena_live_questions - seeded createExam never runs', async () => {
    liveQuestionsMock.mockResolvedValue([ROW('m1', 2), ROW('m2', 5)]);
    renderLive();
    fireEvent.click(screen.getByTestId('exam-begin'));
    await waitFor(() => expect(liveQuestionsMock).toHaveBeenCalledWith('room-1'));
    expect(createExamSpy).not.toHaveBeenCalled();
    // The keyless snapshot row renders as a normal MCQ sheet.
    await screen.findByTestId('exam-option-0');
  });

  it('an empty/failed snapshot blocks the race with a retry prompt instead of a broken sheet', async () => {
    liveQuestionsMock.mockResolvedValue(null);
    renderLive();
    fireEvent.click(screen.getByTestId('exam-begin'));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Thử lại' })).toBeInTheDocument());
    expect(screen.queryByTestId('exam-option-0')).toBeNull();
  });

  it('subscribe uses the live room channel', async () => {
    liveQuestionsMock.mockResolvedValue([ROW('m1', 2)]);
    renderLive();
    await waitFor(() => expect(subscribeMock).toHaveBeenCalledWith('room-1', { id: 'me-id', name: 'Minh' }, expect.anything()));
  });
});

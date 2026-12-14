import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import GradeSelect from './components/GradeSelect';
import PwaUi from './components/PwaUi';
import JoinClassCard from './components/JoinClassCard';
import AssignmentsInbox from './components/AssignmentsInbox';
import { assignmentTake, type InboxItem } from './lib/assignments';
import StartBatchScreen from './components/StartBatchScreen';
// BatchScreen stays eager: it is the primary kid play surface - every session
// reaches it, so lazy-loading would only delay the main flow.
import BatchScreen from './components/BatchScreen';
import AuthScreen from './components/AuthScreen';
// Route-level code splitting: adult/secondary surfaces load on demand so the
// kid first-paint bundle stays light (low-end school devices).
const ParentReportScreen = lazy(() => import('./components/ParentReportScreen'));
const ClassShowScreen = lazy(() => import('./components/ClassShowScreen'));
const ArenaLiveLobby = lazy(() => import('./components/ArenaLiveLobby'));
const CreditsScreen = lazy(() => import('./components/CreditsScreen'));
const PlacementScreen = lazy(() => import('./components/PlacementScreen'));
const AdminScreen = lazy(() => import('./components/AdminScreen'));
import ExamRouteBoundary from './components/exam/ExamRouteBoundary';
import LandShell from './components/LandShell';
import { LottieBudgetProvider, PRE_ROUND_SLOTS } from './components/fx/LottieBudget';
import { bandForGrade, type LandKey, type SceneTone } from './lib/ui/theme';
import { isSupabaseConfigured } from './lib/supabase/client';
import {
  fetchMyAccount,
  fetchMyAllowedGrades,
  getSession,
  logoutLocal,
  onAuthChange,
  revokeSessionRemotely,
  type PracticeAccount,
} from './lib/auth/practiceAuth';
import { reloadPage, reloadPageOnce } from './lib/reload';
import { bindEngagement, flushEngagement, unbindEngagement } from './lib/engagement/sync';
import { clearEngagementLocal, getOwnerAccountId, parkOwnerBlob } from './lib/engagement/store';
import { confirmParentEmail } from './lib/parentContact';
import { bindActivityOwner } from './lib/practiceResults';
import { GRADES } from './data/grades';
import { contentBankReady, ensureContentBank, warmupContentBank } from './lib/content/contentBank';
import { ViewerProvider } from './lib/viewer/ViewerContext';
import { clearParentVerification } from './components/ParentGate';
import { __resetInstructionAutoplay } from './components/InstructionSpeaker';
import type { ExamProgramId } from './types/exam';
import FlashcardErrorBoundary from './components/flashcards/FlashcardErrorBoundary';
import GameRouteBoundary from './games/GameRouteBoundary';
import RestBanner from './components/RestBanner';
import {
  advanceRoundQuestion,
  completeGameRound,
  createBatch,
  endBatchEarly,
  endRoundEarly,
  goToNextRound,
  updateRoundSession,
  type BatchState,
} from './lib/batch/batchSession';
import {
  submitExtraLetterAnswer,
  submitListeningAnswer,
  submitOptionAnswer,
  submitPairMatchingAnswer,
  submitPronunciationAnswer,
  submitTracingAnswer,
} from './lib/practiceSession';
import type { PronunciationScoringOptions } from './lib/rounds/pronunciationScoring';
import type { Grade, TracingMeta } from './types';
import type { GameEnd } from './games/types';

export type Screen = 'login' | 'admin' | 'grade-select' | 'start-batch' | 'batch' | 'credits' | 'placement' | 'exam' | 'report' | 'flashcards' | 'game' | 'classshow';

// r16: StrictMode replays the mount effect - the confirm RPC consumes
// the token on first success, so a naive second call would see
// "expired". Share the in-flight promise per token instead: one
// network call, and the surviving effect displays its result.
const emailVerifyCache = new Map<string, Promise<boolean>>();
/** 'off' = Supabase not configured (pre-CR-08 guest-only behavior). */
type AuthMode = 'off' | 'loading' | 'login' | 'guest' | 'student' | 'admin';

declare global {
  interface Window {
    /**
     * Dev-only test hook: pin the next batch's seed so E2E can
     * deterministically reach seed-dependent content (e.g. a G1-2 gap
     * bank item) instead of relying on random coverage. Read once per
     * "Chơi" press, dev builds only (r34-B6).
     */
    __batchSeedForTesting?: string;
  }
}

// CR-82 (R-v5-12): the flashcards screen mounts INSIDE a retryable
// lazy boundary so a flaky-chunk failure leaves an explicit retry /
// skip affordance instead of a blank route (same family pattern as
// TracingChunkBoundary). The boundary owns its lazy type + Suspense.
function RouteFlashcards({ grade, onExit }: { grade: Grade; onExit: () => void }) {
  return <FlashcardErrorBoundary grade={grade} onExit={onExit} />;
}

/** CR-143 P3: cold-open paint is the login card's skeleton, not a dead
 *  gradient - the milk-glass card, inputs and gold CTA arrive in the
 *  first frame so the app reads as "loading" instead of "blank".
 *  Shared by the auth-loading splash and the lazy-route fallback. */
export function SplashSkeleton({ full = false }: { full?: boolean }) {
  const bone = 'animate-pulse rounded-2xl bg-sky-200/50 motion-reduce:animate-none';
  return (
    <div className={`flex ${full ? 'min-h-screen' : 'min-h-[42vh]'} items-center justify-center px-4`}>
      <div className="w-full max-w-md rounded-3xl bg-white/80 p-6 shadow-xl ring-1 ring-sky-200/80 backdrop-blur-md sm:p-8">
        <div className="mx-auto h-8 w-3/5 animate-pulse rounded-xl bg-sky-300/40 motion-reduce:animate-none" />
        <div className="mx-auto mt-3 h-4 w-4/5 animate-pulse rounded-lg bg-sky-200/50 motion-reduce:animate-none" />
        <div className={`mt-6 h-[76px] border-2 border-sky-200/80 bg-sky-50/80 ${bone}`} />
        <div className={`mt-3 h-[76px] border-2 border-sky-200/80 bg-sky-50/80 ${bone}`} />
        <div className="mt-4 h-[76px] animate-pulse rounded-3xl bg-gradient-to-b from-amber-200/70 to-amber-300/70 motion-reduce:animate-none" />
        <div className={`mx-auto mt-4 h-11 w-3/4 ${bone}`} />
        <p className="mt-5 text-center text-sm font-bold text-sky-700/80" role="status">Đang tải...</p>
      </div>
    </div>
  );
}

/** Suspense fallback for lazy route chunks - matches the auth-loading state. */
function RouteFallback() {
  return <SplashSkeleton full />;
}
const suspense = (node: ReactNode) => <Suspense fallback={<RouteFallback />}>{node}</Suspense>;

export default function App() {
  const configured = isSupabaseConfigured();
  const [authMode, setAuthMode] = useState<AuthMode>(configured ? 'loading' : 'off');
  const [myAccount, setMyAccount] = useState<PracticeAccount | null>(null);
  const [allowedGrades, setAllowedGrades] = useState<string[] | null>(null);
  const [screen, setScreen] = useState<Screen>('grade-select');
  const [selectedGradeId, setSelectedGradeId] = useState<string | null>(null);
  const [examProgramId, setExamProgramId] = useState<ExamProgramId>('english');
  const [examMode, setExamMode] = useState<'practice' | 'exam' | 'review' | 'arena' | 'assignment'>('exam');
  /** CR-34: pending arena duel context for the exam screen. */
  const [arenaRun, setArenaRun] = useState<import('./components/ExamScreen').ArenaRun | null>(null);
  /** CR-98: assignment the student is about to sit - id+title from
   *  assignment_take; cleared whenever another exam path launches. */
  const [assignmentRun, setAssignmentRun] = useState<{ id: string; title: string; dueAt: string } | null>(null);
  const [assignmentError, setAssignmentError] = useState<string | null>(null);
  /** CR-97: live-race lobby overlay over the hub screen. */
  const [liveLobbyOpen, setLiveLobbyOpen] = useState(false);
  /** CR-48 phase 5: pinned V6 assessment form for the current exam run. */
  const [examFormId, setExamFormId] = useState<string | null>(null);
  /** CR-58/59: drill focus for the current run - coach skill drill or
   *  advanced-tier difficulty floor. */
  const [examFocus, setExamFocus] = useState<{ skills?: string[]; minDifficulty?: number; label?: string; cupRound?: string } | null>(null);
  const [batch, setBatch] = useState<BatchState | null>(null);
  const [focusCreditsLink, setFocusCreditsLink] = useState(false);
  /** CR-83: which Game Zone title the 'game' screen is playing. */
  const [activeGame, setActiveGame] = useState<import('./games/types').GameId | null>(null);
  /** Hub tile expanded on the next start-batch mount - set by whichever
   *  sub-screen the kid returns from (game exit -> 'games'), reset on
   *  every other hub entry so a stale tile can't reopen. */
  const [hubOpenTile, setHubOpenTile] = useState<string | null>(null);
  /** r6: parent-email confirm-link outcome, rendered as its own screen. */
  const [verifyNotice, setVerifyNotice] = useState<'ok' | 'fail' | null>(null);
  /** r17: the auth uid this tab has loaded state for. Compared against
   *  session-change events - a second tab switching accounts must not
   *  leave this tab acting under the old identity. */
  const boundUidRef = useRef<string | null>(null);

  useEffect(() => {
    const token = new URLSearchParams(window.location.search).get('verify_email');
    if (!token) return;
    let p = emailVerifyCache.get(token);
    if (!p) {
      p = confirmParentEmail(token);
      emailVerifyCache.set(token, p);
      void p.finally(() => emailVerifyCache.delete(token));
    }
    let cancelled = false;
    void p.then((ok) => {
      window.history.replaceState(null, '', window.location.pathname);
      if (!cancelled) setVerifyNotice(ok ? 'ok' : 'fail');
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!configured) return;
    let cancelled = false;
    void (async () => {
      const session = await getSession();
      boundUidRef.current = session?.user?.id ?? null;
      if (!session || cancelled) {
        if (!cancelled) setAuthMode('login');
        return;
      }
      const account = await fetchMyAccount();
      if (cancelled) return;
      if (!account) {
        setAuthMode('login');
        return;
      }
      setMyAccount(account);
      boundUidRef.current = account.id;
      // CR-98: teachers land on the same admin surface - RLS scopes every
      // class/enrollment/assignment query to what they own.
      if (account.role === 'admin' || account.role === 'teacher') {
        setAuthMode('admin');
        setScreen('admin');
      } else {
        void bindEngagement(account.id);
        setAllowedGrades(await fetchMyAllowedGrades());
        if (!cancelled) {
          setAuthMode('student');
          setScreen('grade-select');
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [configured]);

  // r17: the mount effect above loads auth ONCE - without this
  // subscription a second tab's sign-out or account switch leaves this
  // tab displaying the old student while new requests authenticate as
  // the new one (stale grades, activity owner, engagement binding).
  // Once a real uid is bound, any identity change reloads to a clean
  // slate; unbound states (login screen, guest) stay put.
  useEffect(() => {
    if (!configured) return;
    let sub: { unsubscribe: () => void } | null = null;
    void onAuthChange((session) => {
      const next = session?.user?.id ?? null;
      if (boundUidRef.current && next !== boundUidRef.current) reloadPage();
    }).then((s) => {
      sub = s;
    });
    return () => {
      sub?.unsubscribe();
    };
  }, [configured]);

  async function handleLoggedIn(): Promise<void> {
    const account = await fetchMyAccount();
    if (!account) return;
    setMyAccount(account);
    boundUidRef.current = account.id;
    /* External-review r1 #3: the instruction-autoplay ledger is per
       viewer session - a new account must hear the voice-first intro
       again. */
    __resetInstructionAutoplay();
    if (account.role === 'admin' || account.role === 'teacher') {
      setAuthMode('admin');
      setScreen('admin');
    } else {
      void bindEngagement(account.id);
      setAllowedGrades(await fetchMyAllowedGrades());
      setAuthMode('student');
      setScreen('grade-select');
    }
  }

  /* r280/r281: sign-out CTAs (auth chip + leaderboard re-login) can
     fire on an offline/stalled path - the flush gets a bounded race so
     the flow always lands on the login screen, and repeat taps are
     no-ops via the in-flight guard + signingOut busy state. */
  const signingOutRef = useRef(false);
  const [signingOut, setSigningOut] = useState(false);
  const SIGN_OUT_FLUSH_TIMEOUT_MS = 5000;

  /** r281/r282: race-with-cleanup - the timer is created before any
      thenable can attach and is cleared on every settle, so no stray
      closures linger after sign-out. */
  function withTimeout<T>(p: Promise<T>, ms: number, fallback: T): Promise<T> {
    return new Promise<T>((resolve) => {
      const timer = setTimeout(() => resolve(fallback), ms);
      p.then(
        (v) => { clearTimeout(timer); resolve(v); },
        () => { clearTimeout(timer); resolve(fallback); },
      );
    });
  }

  /* r282: shared session teardown - the local wipe is synchronous and
     idempotent; remote revocation uses the token captured BEFORE the
     wipe so it can only ever hit the session just removed, never a
     successor. Failures are logged, not swallowed. */
  async function endSessionLocally(): Promise<void> {
    const token = (await getSession().catch(() => null))?.access_token;
    await logoutLocal().catch((e) => console.warn('local signOut failed:', e));
    if (token) revokeSessionRemotely(token);
  }

  async function handleSignOut(): Promise<void> {
    if (signingOutRef.current) return;
    signingOutRef.current = true;
    setSigningOut(true);
    /* CR-45 (M4): flush while the session is still valid, then unbind,
       then clear the blob - but only when the flush actually reached
       the server. Clearing after a failed/offline flush would destroy
       progress that exists nowhere else; the owner marker keeps the
       blob safe until the same account resumes (and B1's pre-pull
       discard still protects any different account that logs in).
       r281: the flush's own boolean is preserved - a false/timeout
       resolution means the blob stays. */
    const synced = await withTimeout(flushEngagement(), SIGN_OUT_FLUSH_TIMEOUT_MS, false);
    unbindEngagement();
    if (synced && getOwnerAccountId()) clearEngagementLocal();
    try {
      // r280: unbind BEFORE the local sign-out - auth-js fires
      // SIGNED_OUT subscribers inside _removeSession, so a later unbind
      // would let the :230 callback see (uid -> null) and reloadPage()
      // race the SPA navigation.
      boundUidRef.current = null;
      /* r281: local session removal first - synchronous, no server
         wait, kills the stored session so next launch cannot auto-login
         the previous kid. */
      await endSessionLocally();
    } finally {
      signingOutRef.current = false;
      setSigningOut(false);
      setMyAccount(null);
      setAllowedGrades(null);
      setBatch(null);
      setSelectedGradeId(null);
      setLiveLobbyOpen(false);
      setAuthMode('login');
      setScreen('login');
      /* kids-UX dev-review #2: a parent-gate pass is an in-memory
         authorization - sign-out/account change must revoke it so the
         next user on the device never inherits it. */
      clearParentVerification();
      // External-review r1 #3: same for the autoplay ledger.
      __resetInstructionAutoplay();
    }
  }

  function handleGuest(): void {
    // r5: an account-owned blob (kept after a failed logout sync) must
    // not be what the guest sees. Park it under its owner id - the
    // owner's next login restores it via bindEngagement.
    parkOwnerBlob();
    // Dev-review #2: switching to guest = leaving the account context -
    // revoke the parent pass too.
    clearParentVerification();
    // External-review r1 #3: a guest session gets its own autoplay ledger.
    __resetInstructionAutoplay();
    /* r280: mirror the sign-out teardown - a session-but-no-account
       entry (:187-195) binds boundUidRef before the user picks guest;
       leaving it bound makes guest->login-as-other hit the :230
       reload mid-flow. */
    boundUidRef.current = null;
    unbindEngagement();
    /* r281: also END the underlying session - :187-195 can arrive with a
       live Supabase session but no account; picking guest without a
       local sign-out leaves an orphan session able to auto-login the
       previous account on next launch. Local scope = synchronous, and
       boundUidRef is already null so the :230 watcher stays quiet.
       r282: shares endSessionLocally - failures logged, never silent. */
    void endSessionLocally();
    setMyAccount(null);
    setAllowedGrades(null);
    setBatch(null);
    setLiveLobbyOpen(false);
    setAuthMode('guest');
    setScreen('grade-select');
  }

  function handleSelectGrade(gradeId: string): void {
    // Dev-review #2: switching grade leaves the parent corner's context -
    // the gate token is revoked so reports/pricing re-gate.
    if (gradeId !== selectedGradeId) clearParentVerification();
    // CR-103: picking a grade is the natural prefetch boundary - the word
    // bank downloads while the kid lands on the hub, not inside a session.
    warmupContentBank();
    setSelectedGradeId(gradeId);
    setHubOpenTile(null);
    setScreen('start-batch');
  }

  function handleBackToGrades(): void {
    // Dev-review #2: the only exit from the report corner - revoke the
    // pass on the way back to kid surfaces (design s3.6: the token is a
    // UX control, not a persistent credential).
    clearParentVerification();
    setSelectedGradeId(null);
    setBatch(null);
    setScreen('grade-select');
  }

  function handleOpenCredits(): void {
    setFocusCreditsLink(false);
    setScreen('credits');
  }

  function handleCreditsBack(): void {
    // AC-7.10: focus returns to the "Nguồn hình ảnh" pill on grade-select.
    setFocusCreditsLink(true);
    setScreen('grade-select');
  }

  async function handleStartBatch(): Promise<void> {
    // r16: the finished batch's result row belongs to whoever started it.
    void bindActivityOwner();
    // CR-103: the sync round builder reads the bank via contentBank -
    // guarantee it is loaded before createBatch runs. A chunk-load
    // failure (stale deploy, flaky network) gets the same recovery as
    // lazy screens: reload for a fresh index.html.
    if (!contentBankReady()) {
      try {
        await ensureContentBank();
      } catch {
        reloadPageOnce('content-bank');
        return;
      }
    }
    const seedOverride = import.meta.env.DEV ? window.__batchSeedForTesting : undefined;
    setBatch(createBatch(seedOverride, selectedGradeId ?? 'grade-2'));
    setScreen('batch');
  }

  /** CR-24/25: 'practice' = 20-question drill; 'exam' = 200q/30min mock.
   *  CR-28: 'review' = spaced-repetition session over due wrong questions.
   *  CR-58/59: focus = skill drill or advanced-tier filter. */
  function handleStartExam(programId: ExamProgramId, mode: 'practice' | 'exam' | 'review', formId?: string, focus?: { skills?: string[]; minDifficulty?: number; label?: string; cupRound?: string }): void {
    setExamProgramId(programId);
    setExamMode(mode);
    setExamFormId(formId ?? null);
    setExamFocus(focus ?? null);
    setArenaRun(null);
    setAssignmentRun(null);
    setScreen('exam');
  }

  /** CR-98: take an assignment - the take RPC creates/resumes the single
   *  attempt and returns the authoritative grade/program, then the exam
   *  route loads the fixed form via assignment_form. */
  async function handleTakeAssignment(item: InboxItem): Promise<void> {
    setAssignmentError(null);
    const res = await assignmentTake(item.assignmentId);
    if ('error' in res) {
      setAssignmentError(
        res.error === 'upcoming' ? 'Bài này chưa mở - em chờ cô nhé.'
        : res.error === 'closed' ? 'Bài này đã đóng rồi.'
        : res.error === 'not-enrolled' ? 'Em chưa vào lớp của bài này.'
        : 'Chưa mở được bài - em thử lại nhé.',
      );
      return;
    }
    if (res.state === 'done') {
      setAssignmentError('Bài này em đã nộp rồi.');
      return;
    }
    if (GRADES.some((g) => g.id === res.gradeId)) setSelectedGradeId(res.gradeId);
    const pid: ExamProgramId =
      res.programId === 'math' || res.programId === 'science' || res.programId === 'math-vi' ? res.programId : 'english';
    setExamProgramId(pid);
    setExamMode('assignment');
    setExamFormId(null);
    setExamFocus(null);
    setArenaRun(null);
    setAssignmentRun({ id: item.assignmentId, title: item.title, dueAt: item.dueAt });
    setScreen('exam');
  }

  /** CR-34: arena duels always run the English program - the app is
   *  "English Arena" and the bank is deepest there. */
  function newSeed(): string {
    return `arena-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  }

  function handleArenaCreate(): void {
    setExamProgramId('english');
    setExamMode('arena');
    setExamFocus(null);
    setArenaRun({ kind: 'create', seed: newSeed() });
    setAssignmentRun(null);
    setScreen('exam');
  }

  function handleArenaAccept(challenge: { id: string; seed: string; program_id?: string }): void {
    // The accepted duel must replay the challenge's OWN program with its
    // seed - otherwise an identical seed would render a different set.
    const pid: ExamProgramId =
      challenge.program_id === 'math' || challenge.program_id === 'science' || challenge.program_id === 'math-vi' ? challenge.program_id : 'english';
    setExamProgramId(pid);
    setExamMode('arena');
    setExamFocus(null);
    setArenaRun({ kind: 'accept', seed: challenge.seed, challengeId: challenge.id });
    setAssignmentRun(null);
    setScreen('exam');
  }

  function handleArenaBot(): void {
    setExamProgramId('english');
    setExamMode('arena');
    setExamFocus(null);
    setArenaRun({ kind: 'bot', seed: newSeed() });
    setAssignmentRun(null);
    setScreen('exam');
  }

  /** CR-97: live race - the lobby opens as an overlay; when the host
   *  starts, every client launches the same seeded arena run and the
   *  room id rides along for the standings broadcast. */
  function handleLiveStart(ctx: { roomId: string; code: string; seed: string; gradeId: string }): void {
    setLiveLobbyOpen(false);
    // The room's grade is authoritative - a joiner who opened the lobby
    // from a different grade hub still races the host's question set.
    if (GRADES.some((g) => g.id === ctx.gradeId)) setSelectedGradeId(ctx.gradeId);
    setExamProgramId('english');
    setExamMode('arena');
    setExamFocus(null);
    setArenaRun({ kind: 'live', seed: ctx.seed, liveRoomId: ctx.roomId });
    setAssignmentRun(null);
    setScreen('exam');
  }

  function handleSubmitOption(index: number): void {
    if (!batch) return;
    setBatch(updateRoundSession(batch, (session) => submitOptionAnswer(session, index)));
  }

  function handleSubmitListening(typedAnswer: string): void {
    if (!batch) return;
    setBatch(updateRoundSession(batch, (session) => submitListeningAnswer(session, typedAnswer)));
  }

  function handleSubmitExtraLetter(letterIndex: number): void {
    if (!batch) return;
    setBatch(updateRoundSession(batch, (session) => submitExtraLetterAnswer(session, letterIndex)));
  }

  function handleSubmitPronunciation(transcript: string, options?: PronunciationScoringOptions): void {
    if (!batch) return;
    setBatch(updateRoundSession(batch, (session) => submitPronunciationAnswer(session, transcript, options)));
  }

  function handleSubmitPairMatching(isCorrect: boolean): void {
    if (!batch) return;
    setBatch(updateRoundSession(batch, (session) => submitPairMatchingAnswer(session, isCorrect)));
  }

  /** CR-82 (D-10): tracing submits carry assisted/attempts telemetry. */
  function handleSubmitTracing(isCorrect: boolean, meta: TracingMeta): void {
    if (!batch) return;
    setBatch(updateRoundSession(batch, (session) => submitTracingAnswer(session, isCorrect, meta)));
  }

  function handleNextQuestion(): void {
    if (!batch) return;
    setBatch(advanceRoundQuestion(batch));
  }

  function handleNextRound(): void {
    if (!batch) return;
    setBatch(goToNextRound(batch));
  }

  /** Round's 5:00 countdown reached 0 (plan.md v7 AC28) - end the Round now, scored on whatever was answered so far. */
  function handleRoundTimeExpired(): void {
    if (!batch) return;
    setBatch(endRoundEarly(batch));
  }

  function handleEndBatchEarly(): void {
    if (!batch) return;
    setBatch(endBatchEarly(batch));
  }

  /** CR-86: the bonus game Round's run ended - GameEnd becomes the RoundOutcome. */
  function handleCompleteGameRound(end: GameEnd): void {
    if (!batch) return;
    setBatch(completeGameRound(batch, end));
  }

  // CR-10 DS-T1 + CR-82 (M2, spec s6.6): every screen lives inside a
  // land shell. Kid world surfaces (GradeSelect map, AuthScreen login,
  // loading splash, launchpad) ride the sunny day register (CR-116/117/
  // 118 - launchpad gets the compact band since its content is tall);
  // batch play boards keep the band scene (G1-2 dusk / G3-5 night);
  // adult surfaces keep the brand strip. Exam keeps its own desk
  // register.
  const shell = (node: ReactNode, opts?: { gradeId?: string | null; hero?: boolean | 'compact'; land?: LandKey; tone?: SceneTone }) => {
    if (opts?.gradeId) {
      // CR-118: the launchpad (start-batch) joins the kid day register -
      // callers may override tone/hero; default keeps the band scene.
      const tone = opts.tone ?? (bandForGrade(opts.gradeId) === 'G12' ? 'dusk' : 'night');
      const variant = opts.hero === 'compact' ? 'hero-compact' : 'hero';
      return <LandShell gradeId={opts.gradeId} tone={tone} variant={variant}>{node}</LandShell>;
    }
    const variant = opts?.hero === 'compact' ? 'hero-compact' : opts?.hero ? 'hero' : 'strip';
    return <LandShell land={opts?.land ?? 'brand'} tone={opts?.tone ?? 'night'} variant={variant}>{node}</LandShell>;
  };

  // kids-UX (ADR KUX-5): every screen renders inside one ViewerProvider so
  // band-aware components (StartBatchScreen launchpad, Khám phá sheet,
  // speakers) read the real grade band + login state anywhere in the tree.
  // The early returns below become renderScreen() results - routing and
  // screen composition are unchanged.
  function renderScreen(): ReactNode {
  if (verifyNotice) {
    return shell(
      <div className="flex min-h-screen items-center justify-center px-4">
        <div className="max-w-md rounded-2xl bg-white/90 p-6 text-center ring-1 ring-sky-200">
          <p className="text-lg font-extrabold text-sky-900">
            {verifyNotice === 'ok'
              ? 'Đã xác nhận email! Ba mẹ sẽ nhận báo cáo hàng tuần.'
              : 'Link xác nhận đã hết hạn hoặc đã dùng - vào app gửi lại email xác nhận.'}
          </p>
          <button
            type="button"
            data-testid="verify-email-continue"
            onClick={() => setVerifyNotice(null)}
            className="mt-4 rounded-xl bg-sky-600 px-5 py-2 font-extrabold text-white transition hover:bg-sky-500"
          >
            Tiếp tục
          </button>
        </div>
      </div>,
    );
  }

  if (authMode === 'loading') {
    return shell(<SplashSkeleton />, { hero: 'compact', land: 'map', tone: 'day' });
  }

  /* CR-82 (D-21 / AC-2.5): pre-round screens mount ZERO Lottie players -
     the greeting mascot renders its static pose so no player chunk, WASM
     or mascot/emoji JSON request fires before the first question.
     CR-116 rev3: the kid login rides the same sunny world-map register
     as the journey map - one continuous day surface into the arena. */
  if (configured && (authMode === 'login' || screen === 'login')) {
    return shell(
      <LottieBudgetProvider slots={PRE_ROUND_SLOTS}>
        <AuthScreen onLoggedIn={handleLoggedIn} onGuest={handleGuest} />
      </LottieBudgetProvider>,
      { hero: 'compact', land: 'map', tone: 'day' },
    );
  }

  if (screen === 'admin' && myAccount) {
    return shell(
      suspense(
        <AdminScreen
          account={myAccount}
          onSignOut={handleSignOut}
          signingOut={signingOut}
          onPractice={() => setScreen('grade-select')}
        />,
      ),
    );
  }

  if (screen === 'credits') {
    return shell(suspense(<CreditsScreen onBack={handleCreditsBack} />));
  }

  const authChipProps =
    authMode === 'guest'
      ? { onLogin: () => { setAuthMode('login'); setScreen('login'); } }
      : authMode === 'student' || authMode === 'admin'
        ? { onSignOut: handleSignOut, signingOut }
        : {};

  // CR-47: joining a class can open new grade scopes - refetch them so
  // the newly unlocked lands show without a reload.
  const joinClassSlot = (
    <>
      <JoinClassCard
        isGuest={authMode !== 'student'}
        tone="day"
        onJoined={() => void fetchMyAllowedGrades().then(setAllowedGrades).catch(() => {})}
      />
      <AssignmentsInbox
        isGuest={authMode !== 'student'}
        tone="day"
        error={assignmentError}
        onTake={(item) => void handleTakeAssignment(item)}
      />
    </>
  );

  if (screen === 'grade-select') {
    return shell(
      <LottieBudgetProvider slots={PRE_ROUND_SLOTS}>
        <GradeSelect
        grades={GRADES}
        onSelectGrade={handleSelectGrade}
        onOpenCredits={handleOpenCredits}
        onPlacement={() => setScreen('placement')}
        onReport={() => setScreen('report')}
        focusCreditsLink={focusCreditsLink}
        allowedGrades={authMode === 'student' ? (allowedGrades ?? []) : undefined}
        guestTrial={authMode === 'guest'}
        studentName={myAccount?.display_name}
        joinClassSlot={joinClassSlot}
        {...authChipProps}
        />
      </LottieBudgetProvider>,
      { hero: true, land: 'map', tone: 'day' },
    );
  }

  if (screen === 'report') {
    return shell(
      suspense(
        <ParentReportScreen
          grades={GRADES}
          onBack={handleBackToGrades}
          isLoggedIn={authMode === 'student'}
        />,
      ),
    );
  }

  if (screen === 'placement') {
    return shell(
      suspense(
        <PlacementScreen
          isLoggedIn={authMode === 'student'}
          onStartGrade={(gradeId) => handleSelectGrade(gradeId)}
          onBack={handleBackToGrades}
        />,
      ),
    );
  }

  const selectedGrade = GRADES.find((grade) => grade.id === selectedGradeId);

  if (screen === 'start-batch' && selectedGrade) {
    return shell(
      <LottieBudgetProvider slots={PRE_ROUND_SLOTS}>
        <StartBatchScreen
        grade={selectedGrade}
        onStartBatch={handleStartBatch}
        onStartExam={handleStartExam}
        onArenaCreate={handleArenaCreate}
        onArenaAccept={handleArenaAccept}
        onArenaBot={handleArenaBot}
        onArenaLive={myAccount ? () => setLiveLobbyOpen(true) : undefined}
        onStartFlashcards={() => setScreen('flashcards')}
        onStartGame={(gameId) => {
          setActiveGame(gameId);
          setScreen('game');
        }}
        onStartClassShow={() => setScreen('classshow')}
        onBack={handleBackToGrades}
        initialHubTile={hubOpenTile}
        /* r281: admin is not a guest - !== 'student' left admin with
           dead guest copy (a "Đăng nhập" CTA under a live teacher
           session). Only real guests/unauthed get guest treatment. */
        isGuest={authMode === 'guest' || authMode === 'off'}
        isAdmin={authMode === 'admin'}
        signingOut={signingOut}
        /* r279/r280: students route through handleSignOut (flush/unbind/
           clear identity, lands on login); guests navigate bare; admins
           get no CTA - a live teacher session must not be signed out by
           a student-facing leaderboard prompt. */
        onLogin={authMode === 'student'
          ? () => void handleSignOut()
          : authMode === 'guest'
            ? () => { setAuthMode('login'); setScreen('login'); }
            : undefined}
        />
        {liveLobbyOpen && myAccount && suspense(
          <ArenaLiveLobby
            gradeId={selectedGrade.id}
            me={{ id: myAccount.id, name: myAccount.display_name }}
            onStart={handleLiveStart}
            onClose={() => setLiveLobbyOpen(false)}
          />,
        )}
      </LottieBudgetProvider>,
      { gradeId: selectedGradeId, tone: 'day', hero: 'compact' },
    );
  }

  // CR-82 (R-v5-12): flashcards is a top-level arena route - same
  // grade-scoped hero shell as the hub, and the PRE_ROUND_SLOTS budget
  // keeps the screen Lottie-free outside its own perch slot.
  if (screen === 'flashcards' && selectedGrade) {
    return shell(
      <LottieBudgetProvider slots={PRE_ROUND_SLOTS}>
        <RouteFlashcards
          grade={selectedGrade}
          onExit={() => {
            setHubOpenTile(null);
            setScreen('start-batch');
          }}
        />
      </LottieBudgetProvider>,
      { gradeId: selectedGradeId },
    );
  }

  // CR-114: Sân khấu lớp - teacher-led projector show. Grade-scoped so
  // question content matches the class the teacher opened it from.
  if (screen === 'classshow' && selectedGrade) {
    return shell(
      suspense(
        <ClassShowScreen
          initialGradeId={selectedGradeId}
          onBack={() => {
            setHubOpenTile('arena');
            setScreen('start-batch');
          }}
        />,
      ),
      { gradeId: selectedGradeId },
    );
  }

  // CR-83: Game Zone - arcade run inside the grade's land vignette; the
  // whole game subtree loads as one lazy chunk behind a retry boundary.
  if (screen === 'game' && selectedGrade && activeGame) {
    return shell(
      <LottieBudgetProvider slots={PRE_ROUND_SLOTS}>
        <GameRouteBoundary
          grade={selectedGrade}
          gameId={activeGame}
          onExit={() => {
            setActiveGame(null);
            /* "Quay lai khu tro choi" must reopen the games tile - the
               hub remounts collapsed without it (bug: exit landed on the
               bare launchpad instead of the shelf). */
            setHubOpenTile('games');
            setScreen('start-batch');
          }}
        />
      </LottieBudgetProvider>,
      { gradeId: selectedGradeId },
    );
  }

  // CR-24: exam runs full-screen on its own dark chrome (IOE-style) - not
  // inside the brand LandShell, matching the real exam's "leave the app,
  // enter the exam hall" feel.
  if (screen === 'exam' && selectedGrade) {
    return (
      /* CR-82 M9: the exam subtree loads as a lazy chunk behind a
         retryable boundary (entry-bundle D-03 cap). */
      <ExamRouteBoundary
        programId={examProgramId}
        gradeId={selectedGrade.id}
        gradeLabel={selectedGrade.name}
        studentName={myAccount?.display_name}
        mode={examMode}
        arena={arenaRun ?? undefined}
        assignment={assignmentRun ?? undefined}
        formId={examFormId ?? undefined}
        focus={examFocus ?? undefined}
        onExit={() => {
          setHubOpenTile(null);
          setAssignmentRun(null);
          setScreen('start-batch');
        }}
      />
    );
  }

  if (screen === 'batch' && batch) {
    return shell(
      <BatchScreen
        batch={batch}
        onSubmitOption={handleSubmitOption}
        onSubmitListening={handleSubmitListening}
        onSubmitExtraLetter={handleSubmitExtraLetter}
        onSubmitPronunciation={handleSubmitPronunciation}
        onSubmitPairMatching={handleSubmitPairMatching}
        onSubmitTracing={handleSubmitTracing}
        onNextQuestion={handleNextQuestion}
        onNextRound={handleNextRound}
        onStartNewBatch={handleStartBatch}
        onChooseGrade={handleBackToGrades}
        onEndBatch={handleEndBatchEarly}
        onRoundTimeExpired={handleRoundTimeExpired}
        onCompleteGameRound={handleCompleteGameRound}
        guestLocked={authMode === 'guest'}
        onRequestLogin={() => {
          setAuthMode('login');
          setScreen('login');
        }}
        onPlayGame={(gameId) => {
          setActiveGame(gameId);
          setScreen('game');
        }}
      />,
      { gradeId: batch.gradeId },
    );
  }

  return shell(
    <LottieBudgetProvider slots={PRE_ROUND_SLOTS}>
      <GradeSelect
        grades={GRADES}
        onSelectGrade={handleSelectGrade}
        onOpenCredits={handleOpenCredits}
        focusCreditsLink={focusCreditsLink}
        allowedGrades={authMode === 'student' ? (allowedGrades ?? []) : undefined}
        guestTrial={authMode === 'guest'}
        studentName={myAccount?.display_name}
        joinClassSlot={joinClassSlot}
        {...authChipProps}
      />
    </LottieBudgetProvider>,
    { hero: true, land: 'map', tone: 'day' },
  );
  }

  return (
    <ViewerProvider
      gradeId={selectedGradeId}
      loggedIn={authMode === 'student' || authMode === 'admin'}
    >
      {renderScreen()}
      <PwaUi screen={screen} />
      <RestBanner />
    </ViewerProvider>
  );
}

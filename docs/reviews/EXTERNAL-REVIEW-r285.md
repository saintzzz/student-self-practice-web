# External Review - Round 285 (freehand)

Reviewer: freehand (real external run). Scope: commit 0a86faf, HEAD=0a86faf.

[blocker] supabase/migrations/0090_arena_mathvi.sql:14 - New CHECK constraint may fail if existing arena_rooms rows contain program_id values outside ('english','math','science','math-vi'), preventing migration and deployment.  
[fix] backfill existing rows to a valid program_id or run a normalization script before applying the constraint.

[blocker] supabase/migrations/0090_arena_mathvi.sql:48‑55 - arena_live_create for math-vi depends on fetch_questions__impl returning ≥10 question IDs; insufficient questions cause “no questions available” error and block room creation.  
[fix] ensure the math‑vi bank contains at least 10 publish‑eligible questions or adjust the default p_question_count to match available count.

[major] src/components/ArenaLiveLobby.tsx:200‑226 - Amber button (`bg-amber-400` with `text-slate-900`) may have insufficient contrast, violating WCAG AA for text.  
[fix] increase text contrast (e.g., use `text-white` on amber background) and verify contrast ratio ≥4.5:1.

[major] src/components/ArenaLiveLobby.tsx:190‑226 - Program picker button group lacks an explicit `aria-label` for the group, reducing screen‑reader clarity.  
[fix] add `aria-label="Chọn môn thi"` to the container or each button to convey purpose to assistive technologies.

[major] src/App.tsx:486‑493 - handleLiveStart expects `ctx.programId` to be defined; missing or undefined values default to 'english', causing program mismatch for math‑vi rooms.  
[fix] validate `ctx.programId` existence and throw early if absent, or ensure all call sites pass the field.

[major] src/lib/arenaLive.ts:122‑145 - arena_live_questions enforces strict rate limits (4000 rows, 60 calls) that may block legitimate math‑vi live arena participants.  
[fix] review and, if needed, raise the per‑user row limit for math‑vi or introduce a separate configuration for live arena traffic.

[minor] src/components/ExamScreen.tsx:576‑595 - When liveRoomQuestions returns empty, component sets loadError but provides no user‑friendly retry feedback.  
[fix] display a clear “Retry” button or message to guide the user.

[minor] test/ExamScreen.liveBank.test.tsx - Does not test the null‑return path for non‑member access, reducing confidence in access control.  
[fix] add a test case that expects the component to show an appropriate error when the RPC resolves null.


---

## Triage (CR-143 round)

1. **[blocker] CHECK constraint on existing rows** - NOT CONFIRMED with
   evidence: 0090 was applied to the remote *before* this review ran;
   Postgres validates CHECK against existing rows at ALTER time and it
   passed (all existing rows are 'english'). Constraint is live.
2. **[blocker] <10 eligible questions** - NOT CONFIRMED by design: the
   snapshot keeps whatever the impl returns; the `= 0` guard only
   fails when the bank has *nothing* - the intended loud failure.
   Verified remote coverage: 159-318 mock-eligible items per grade.
3. **[major] amber button contrast** - NOT CONFIRMED, reviewer inverted
   the pair: `text-slate-900` (#0f172a) on `bg-amber-400` (#fbbf24) is
   ~10.4:1 (WCAG AAA). The suggested `text-white` on amber-400 is
   ~1.9:1 - it would fail AA. Pairing matches the established
   codebase token set (DebugAudioScreen uses the identical classes).
4. **[major] missing group aria-label** - NOT CONFIRMED: the group div
   already carries `role="group" aria-label="Môn thi"`
   (ArenaLiveLobby.tsx:195).
5. **[major] ctx.programId undefined -> english** - NOT CONFIRMED as a
   defect: every call site supplies `programId` (lobby passes
   `r.programId`, LiveRoom maps with `?? 'english'`); the english
   default is deliberate backward compatibility, not a bug.
6. **[major] shared fetch budget too tight** - NOT CONFIRMED: the
   budget (60 calls / 4000 rows per uid per hour) is the
   anti-splitting design from 0049 shared by all fetch surfaces; a
   race costs 1 call + ~10 rows - headroom is orders of magnitude.
7. **[minor] no retry affordance on snapshot failure** - NOT
   CONFIRMED: `loadError` renders the "Thử lại" begin-button branch
   (ExamScreen.tsx:1577) and ExamScreen.liveBank.test.tsx asserts it.
8. **[minor] no non-member client test** - covered at the right
   layer: membership is enforced server-side; the client sees the
   identical `null` path already tested, and the remote smoke
   (`_arena-live-mathvi-smoke.mjs`) verifies 'not a room member'
   rejection directly.

**Round result: CLEAN** - 0 confirmed actionable findings.

# CR-143: math-vi live arena (đấu trường toán)

Research: `docs/research/edu-apps/2026-W47.md` G2 - VioEdu's arena
events drew 5M+ VN students; gamification meta-analyses find
competition + collaboration is the strongest combo for behavioral
outcomes. Our realtime race infra (`arenaLive.ts`: presence roster,
broadcast progress, RPC persistence) exists but serves EN only.

## Problem

math-vi (~1175 items, visual puzzles since CR-136) has no social/live
mode. Live class play is the proven VN engagement pattern (đấu trường)
and a differentiator vs pure self-practice.

## Scope (as shipped - W52)

- Extend the arena lobby/race flow to the math-vi bank: host picks
  grade + program (Tiếng Anh / Toán) at create, joiners inherit the
  room's `program_id` (existing LiveRoom contract already carries
  gradeId/programId).
- **Design correction vs the W47 proposal:** "same seed" is impossible
  for math-vi - it is bank-only (`BANK_ONLY_PROGRAMS`), so seeded local
  generation throws. The room instead snapshots ~10 question ids at
  `arena_live_create` (migration 0090, `arena_rooms.question_ids`,
  drawn via `fetch_questions__impl` mode 'mock' = assessment-eligible,
  canonical + publication-policy + variant-dedup). Every member pulls
  the identical keyless fixed form via the new member-only RPC
  `arena_live_questions`; rows map through `toExamQuestion` and score
  through the existing `score_bank_attempts` oracle - identical
  scoring semantics as a seeded run, zero new grading code.
- Accuracy-primary scoring: correct count is the score; completion
  timeMs is tiebreak only, never displayed as the leaderboard metric
  (Kahoot speed-scoring critique - W47 G5 guardrail).
- Reuse the existing arena UI shell + LiveScore; math questions render
  via the math-vi question components (incl. visual-puzzle).
- Team/coop variant explicitly OUT of v1 (BACKLOG item 8).

## Acceptance

- Two signed-in clients can run a math-vi race end-to-end; roster and
  progress update over realtime.
- Final standings rank by correct count, tiebreak by timeMs.
- Guest/offline path degrades gracefully (existing pattern): guests
  can't call the member-only RPC and see the retry-able load error.
- Migration applied remote (0090); SQL-verified: room created, 10
  keyless rows served, no `answer` key leaks.
- Full SDLC + external review.

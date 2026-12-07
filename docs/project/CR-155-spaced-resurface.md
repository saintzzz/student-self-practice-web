# CR-155: spaced missed-item resurfacing (ôn lại câu sai)

Research: `docs/research/edu-apps/2026-W50.md` G1 - distributed/
interleaved practice is the strongest measured math-practice effect in
this cycle's survey: Rohrer's mixed-vs-blocked experiments (5th grade)
showed 77% vs 38% on novel test items; Barzagar Nazari 2019 (N=213)
confirmed the spacing effect in grade-3 classrooms; the Frontiers 2019
subtraction RCT (236 third graders) shows interleaving works via
strategy selection per task, not just repetition. Spaced retrieval of
PERSONALLY missed items is the highest-value slice: our telemetry
already knows exactly what each learner missed and when.

## Problem

A wrong answer in practice has no scheduled consequence. The adaptive
fetch picks per-skill ZPD targets but ignores WHICH items were missed;
the client's `ea-seen:` window (80 ids) keeps recent items out, and once
a missed item rolls out of that window it re-enters the random pool
indistinguishably - a child can miss the same misconception repeatedly
across weeks with zero spaced re-exposure.

## Scope

- `fetch_questions_adaptive__impl`: before the ZPD pool draw, compute
  the learner's "open misses" - variant-groups whose LATEST
  qb_attempt_events outcome is incorrect, last event >= 1 day and
  <= 30 days ago (spacing window), bounded per-call (ceil(n*0.25),
  max 5). A group is "open" only if no later correct event exists on
  ANY row of that group.
- Emit open-miss groups first (canonical+eligible, same publication
  gates + taught exclusion), flagged `resurface: true` in the row
  jsonb; exclude them from the remaining ZPD pool; the rest of the
  draw is unchanged.
- Client (`bank.ts` `pickUnseenFirst` path): resurfaced rows bypass
  the unseen-first filter and are interleaved through the session
  (every ~4th slot), not clumped at front/back.
- Kid-facing: a small "Ôn lại" chip on resurfaced questions so the
  re-ask is honest (spacing benefits when the learner knows why) -
  reuse the existing question-chip slot, hyphen-only VN copy.
- Exam/mock/fixed-form paths unchanged - resurfacing applies to
  `p_mode = 'practice'` only.

## Acceptance

- An authenticated learner with a missed item from >1 day ago gets
  that variant-group re-served within a practice session (flagged
  `resurface`), interleaved not appended at the end.
- A miss followed by a later correct (any variant of the group) closes
  the miss - it does not resurface.
- Learners with no open misses get a pure ZPD draw (no behavior
  change); guests and mock/exam unchanged.
- Self-test + vitest coverage; lint + build green.

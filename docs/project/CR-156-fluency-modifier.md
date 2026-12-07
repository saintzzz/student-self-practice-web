# CR-156: latency/fluency modifier in ZPD targeting

Research: `docs/research/edu-apps/2026-W50.md` G2 - correct-but-slow
is not the same mastery state as correct-and-fast (fluency/
automaticity literature; DreamBox/i-Ready engines all use response
time as a mastery modifier). Evidence is indirect - no isolated causal
study of latency-driven selection - so this is filed as a small,
reversible tuning CR, not a headline feature.

## Problem

`fetch_questions_adaptive__impl` promotes a skill to target difficulty
4 on >=0.85 rolling accuracy alone. A learner who gets every item
right but needs 45 seconds each is not fluent; promoting them loads
harder items on an unconsolidated skill. `latency_ms` is already
logged in qb_attempt_events (0017) and never read.

## Scope (proposal - NOT this cycle)

- In the `target` CTE, keep the accuracy tiers but gate promotion:
  >=0.85 accuracy promotes to 4 only when median latency on the last
  30 events is below a per-question-type cap (e.g. 2x the item's
  expected solve time - needs a per-skill or per-type constant chosen
  from qb_item_stats.avg_latency_ms, NOT a magic global).
- Slow-but-correct holds at target 3 (consolidate, don't demote -
  fluency work, not harder content).
- CPA representation-fading note (W50 G4): at target-4 promotion,
  prefer non-visual variants when the variant-group carries both a
  `visual-puzzle`/model-marked row and a symbolic row - fade toward
  abstract at high mastery (EEF guidance).
- Keep it explainable: qb_adaptive_decisions rationale should name
  the latency gate when it binds.

## Acceptance

- A skill at >=0.85 with fast median latency promotes; same accuracy
  with slow median latency holds at 3.
- Skills below 0.85 are unaffected; learners with <10 events
  unaffected (cold-start rule preserved).

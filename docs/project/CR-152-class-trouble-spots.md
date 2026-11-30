# CR-152: class practice trouble-spots (teacher progress tab)

Research: `docs/research/edu-apps/2026-W49.md` G2 - IXL Trouble Spots
(auto-groups students stuck on the same concept down to item type) and
Azota "cau sai nhieu" are the signature differentiation surfaces of the
category leaders; digital-monitoring meta-analysis (n=14): ES=.12
overall, ES=.14 primary education. Zearn usage data: reports that feed
grouping/flex-day decisions are the ones teachers actually open.

## Problem

Teachers see aggregate practice results (correct/total per student per
class, weekly counts) and per-assignment question accuracy + skill
cross-tabs (CR-98/CR-125), but the bulk of child activity is free
practice - there the class-level question is unanswerable: "what is my
class weakest at this month, and who needs reteaching?" The data
exists (qb_attempt_events logs every bank-path answer) but no
teacher-legible aggregation exposes it.

## Scope (this cycle)

- Migration `0085_class_practice_trouble.sql`: SECURITY DEFINER RPC
  `practice.class_practice_trouble(p_class_id uuid, p_days int default 30)`
  guarded by `is_admin() or (is_teacher() and owns_class(p_class_id))`.
  Aggregates qb_attempt_events for students enrolled in the class over
  the trailing window, joined to qb_questions for skill/topic_key/
  prompt_text. Returns jsonb:
  - `skills`: per-skill attempts, wrong, accuracy, distinct learners
    with accuracy < 60% (min-attempts floor so tiny samples don't rank).
  - `questions`: top most-missed bank questions (question_id, prompt,
    skill, attempts, wrong, distinct learners who missed).
  - `coverage`: learners_with_events vs roster size so the card can
    disclose partial coverage honestly.
- Client lib `src/lib/classTrouble.ts`: typed wrapper, fail-closed
  (guest/unconfigured -> empty ok; RPC error -> error), assignments.ts
  pattern.
- UI: `ClassTroubleCard` on the AdminScreen progress tab under
  WeeklyReport - class picker (teacher's own classes; admin sees all),
  skill table sorted by ascending accuracy, top-5 most-missed questions.
  Copy discloses bank-path scope ("câu hỏi ngân hàng") - never implies
  all practice.
- No new tables, no new PII surface: teacher already reads results +
  accounts for the same students; aggregation adds no row-level access.
- Tests: lib wrapper (rpc mock, error paths), component test (render +
  empty/error states), parity-style SQL review against
  owns_class/is_teacher guards.

## Acceptance

- Teacher sees weakest skills + most-missed questions for their class
  on the progress tab; another teacher's class returns an error/empty.
- Struggling-learner counts only count learners over the attempts floor.
- Copy states coverage scope; Vietnamese copy uses hyphens, no em/en-dash.
- Full SDLC gates: tests + lint + build green, live RPC verified,
  external review.

## Out of scope

Live presence monitoring, CSV export, small-group assignment actions
(backlog), generated-question coverage (telemetry logs bank path only).

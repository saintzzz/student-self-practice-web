# CR-157: worked-example path for stuck skills

Research: `docs/research/edu-apps/2026-W50.md` G3 - worked-examples
meta-analysis (Ed. Psych. Review 2023, 55 studies): g=0.48 medium;
faded examples (steps progressively removed) outperform static
example-problem pairs (Renkl); correct examples alone beat mixed
correct/incorrect; IMPORTANT negative moderator - self-explanation
prompts made things WORSE vs plain examples, so the design must not
bolt on reflection prompts.

## Problem

When a learner's rolling accuracy on a skill drops below 0.5, the
engine's only response is easier items - difficulty 2 forever. But a
systematic misconception is not fixed by more attempts at lower
difficulty; it is fixed by seeing the method worked correctly once.
The 68-RCT standalone-program meta found practice paired WITH
instruction beats practice-only. We have `explanation_vi` and CPA art
but no "show me how" intervention between failure and retry.

## Scope (proposal - NOT this cycle; Designer phase required)

- Trigger: skill rolling accuracy < 0.5 over >=10 events (same
  window as the ZPD computation).
- Intervention: a "Cùng xem ví dụ" card - one fully worked example on
  the stuck skill (solved steps + bar model where the bank carries
  one), then a faded variant (same structure, last step blank for the
  child to complete), then normal items resume.
- Design constraints from the evidence: correct examples only; steps
  fade backward; NO self-explanation prompts; ungraded - worked-
  example interactions never write attempt events (mirror the CR-145
  predict-tap guardrail).
- Content: prefer existing canonical items' explanation_vi + CPA art;
  where explanation is thin, this CR may require targeted
  explanation authoring - flag content cost at BA.
- Candidates for where it lives: inline in the practice session
  (interleaved) vs a "bị vướng" state on the session-summary screen -
  Designer decision.

## Acceptance

- A learner at <0.5 on a skill is offered exactly one worked-example
  intervention per stuck skill per session (no nag loop); completing
  or skipping it resumes the normal draw.
- No attempt events written for example steps; streaks/combos/skills
  stats unaffected.
- Kid-readable, hyphen-only VN copy; Designer sign-off on the faded-
  step presentation.

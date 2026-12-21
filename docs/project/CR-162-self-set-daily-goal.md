# CR-162: self-set daily goal ("Mục tiêu mỗi ngày")

Research: `docs/research/edu-apps/2026-W52.md` G3 - co-regulated
goal prompts + monitoring in adaptive practice produced MORE
problems solved at HIGHER accuracy at primary level (Frontiers
2024 ALT study); grade-5 SRL vocab study positive (EVLAPP-SRLM);
Duolingo's goal choice at signup is the canonical shape.

## Problem

`goal_target` is server-fixed at 5 for every learner. No agency
(goal-setting theory: chosen goals commit harder) and no
calibration (a grade-1 reader and a grade-5 student get the same
number).

## Scope (proposal)

- Per-account daily-goal setting: 3 / 5 / 10 questions per day
  (bounded - never below 3, never above 10; the floor keeps the
  streak meaningful, the ceiling keeps rest sacred).
- Storage: `practice.accounts` metadata or a `practice.user_prefs`
  row (whichever the repo's convention supports); `streak_status()`
  returns the caller's target instead of the constant.
- Picker UI on the daily-goal chip / settings - child-facing,
  3 big options, one tap, saved with the standard prefs pattern.
- Changing the goal applies from the next day (same-day changes
  would invite gaming the goal to "done").

## Acceptance

- A signed-in learner can pick 3/5/10; the goal chip and
  streak_status agree on the chosen target.
- Guests keep the default 5 (localStorage streak untouched).
- Same-day edits do not retroactively complete today's goal.
- Full SDLC + external review.

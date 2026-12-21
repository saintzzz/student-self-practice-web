# CR-161: streak earn-back ("Lấy lại chuỗi")

Research: `docs/research/edu-apps/2026-W52.md` G2 - Duolingo's Earn
Back (return within a window, do a few lessons, streak restored)
beat paid Streak Repair outright in A/B testing and was called a
"retention winner" by the retention Group PM (Shuttleworth).
Loss aversion peaks exactly at the moment of loss - the recovery
offer is the cheapest retention mechanic we don't have.

## Problem

`practice.streak_status()` derives the day streak purely from
completed-round days (CR-138). A single missed weekday ends the
streak permanently; streak freeze + weekend amulet only cover
planned rests. A child who built a 12-day streak and missed one
Tuesday gets nothing back - the highest-frustration moment with
no offer attached.

## Scope (proposal)

- New table `practice.streak_repairs(account_id, day)` - one row per
  repaired gap day; written by a new RPC `practice.streak_earn_back()`
  that succeeds only when (a) the streak broke <= 2 days ago, (b) the
  gap is a single day, (c) the caller has completed the earn-back
  requirement today (>= 1 completed round), (d) not already repaired.
- `streak_status()` counts repaired days as active; returns
  `earnback_available` + `earnback_deadline` when the gap exists.
- DailyQuestCard / streak chip: when `earnback_available`, show
  "Lấy lại chuỗi" - completing today's first round triggers the RPC
  and restores the streak with a small celebration (existing
  StreakBurst, no new assets).
- Never purchasable, never gem-gated (Duolingo's own finding + W52
  G6 guardrail).

## Acceptance

- A learner with streak >= 3 who missed exactly yesterday sees the
  earn-back offer on the streak surface.
- Completing one round today restores the streak count (including
  the gap day) via the RPC; refreshing shows the restored streak.
- Two+ missed days or a second gap shows no offer (honest - the
  streak is gone).
- Guest/local streak path unchanged.
- Full SDLC + external review.

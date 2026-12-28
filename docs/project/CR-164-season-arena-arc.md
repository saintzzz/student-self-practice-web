# CR-164: weekly appointment + season arena arc ("Đấu trường tuần")

Research: `docs/research/edu-apps/2026-W53.md` G2 - VioEdu's
retention spine is not any single race but the 25-week season:
one fixed-slot weekly đấu trường (Friday evening, grades 1-4
20:00-20:15 / grades 5-9 20:30-20:45) feeding season-long "Điểm
sức mạnh" that unlock milestone titles. The appointment + arc pair
is what turns a feature into a habit; engagement-structure claim
only (vendor docs, no efficacy study) - adopt the structure, keep
our accuracy-primary scoring and no-penalty reward rules.

## Problem

Arena (CR-143) is ad-hoc: someone must create a room and gather
players. There is no scheduled moment the whole cohort converges
on, and no progression that persists past the weekly reset - so
each week starts from zero. The VN-native format parents already
know (đấu trường Friday slot, IOE weekly rounds) is a scheduled
appointment with a season arc.

## Scope (proposal)

- Weekly đấu trường window: server-defined open window per grade
  band (single weekly slot per grade, announced on the arena card);
  during the window a system room auto-hosts (or first-joiner hosts)
  a fixed-form race using the CR-143 snapshot path.
- `practice.arena_season_points` (or equivalent): per-account
  season accumulation - participation points for every finisher
  (everyone-scores rule, VioEdu table: finisher > winner gap kept
  small), win/top-N bonus; NO pay stratification, NO purchase
  (W52 G6 / W53 G7 guardrails).
- Milestone titles (danh hiệu) at season point thresholds - display
  only, deterministic, no random drops (W52 G5).
- Weekly missions ("Nhiệm vụ tuần") batch into this design rather
  than shipping as a separate quest layer (W53 G8).
- Missed week: no make-up (VioEdu rule - keeps the appointment
  honest); absence never blocks future weeks.
- Accuracy-primary standings unchanged; no speed bonus, no
  zero-reset mechanics (W52 rules).

## Acceptance

- A student visiting during the weekly window can join the đấu
  trường race without a room code; outside the window the surface
  shows the next scheduled slot.
- Finishing a đấu trường race credits season points; the season
  surface shows current points + next milestone title.
- Points table identical for all accounts; no RNG in rewards.
- Full SDLC + external review.

## Estimate note

Largest CR in the arena family - scheduling + season schema + UI.
Slice order when picked up: (1) season points + milestone titles on
EXISTING ad-hoc races, (2) scheduled window + auto-room.

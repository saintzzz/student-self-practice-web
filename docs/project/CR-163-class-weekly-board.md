# CR-163: class-scope weekly board ("Bảng lớp")

Research: `docs/research/edu-apps/2026-W53.md` G1 - IOE nests its
weekly leaderboards class -> school -> xa/phuong -> tinh -> quoc gia,
so every child can top SOME board. This is the same winnability
property Duolingo bought with algorithmic leagues (W52 G4 - judged
too large with thin K-5 evidence) but IOE gets it for free from real
class structure: no matchmaking, no demotion, and it is exactly the
comparison frame VN schools already use. Evidence: MyReadscape g2-3
effort+ via social comparison; Slavin small-group context. Honest
counter-signal stays logged: the gamification meta found
leaderboard+reward elements can demotivate - keep the existing
no-penalty, self-framed design.

## Problem

The only competitive board is per-grade, national-scope
(`practice.weekly_leaderboard`, CR-30). Most children can never
plausibly rank on it, so the board is decoration for the median
learner. A class-scope board gives every enrolled child a winnable
comparison cohort they actually know - with zero new social
machinery (the class already exists for lantern/trouble-spots).

## Scope (proposal)

- Migration 0091: `practice.class_weekly_leaderboard(p_limit int
  default 10)` - SECURITY DEFINER, `set search_path = ''`, resolves
  the caller's class from `practice.enrollments` (earliest
  `assigned_at`, matching `fetchMyClassName`), aggregates this
  week's `practice.results` over that class's enrolled students,
  filtered to the class's `grade_id` (metric parity with the grade
  board). Same output shape and rules as `weekly_leaderboard`:
  rank, display_name, weekly_points, weekly_correct, is_me;
  `rank <= p_limit or account_id = caller`; authenticated only.
- `src/lib/leaderboard.ts`: `fetchClassLeaderboard(limit)` with the
  same ok/unauth/error contract.
- `LeaderboardCard`: when the student is enrolled (existing
  `fetchMyClassName`), render a scope toggle "Lớp tôi" / "Toàn
  khối"; class scope is the default for enrolled students (the
  winnable board first). Non-enrolled students see the grade board
  only - no dead tab. Empty/error/retry/unauth states identical to
  the grade scope (CR-159 parity). Class name shown in the board
  heading or subline.
- No write path, no new tables, no PII expansion - classmates
  already see each other's names via class surfaces and the grade
  board exposes names at national scope.

## Acceptance

- An enrolled student sees the "Lớp tôi" board by default with a
  "Toàn khối" toggle; switching scopes refetches and re-renders.
- The class board lists only classmates, ranked by weekly points
  (correct-count tiebreak), caller's row always included.
- A student in no class sees exactly today's card (no toggle).
- Error -> "Thử lại", unauth -> login affordance: identical
  behavior in both scopes.
- Unit tests cover scope toggle, default scope, is_me, empty and
  error parity.
- Full SDLC + external review.

# CR-153: teacher weekly digest email

Research: `docs/research/edu-apps/2026-W49.md` G1 - Zearn PNAS 2025
megastudy (140,461 teachers / 2.99M students, randomized): a weekly
email nudging the teacher to look at updated class data produced +5.06%
student math progress on the best arm; emails containing personalized
classroom statistics outperformed generic nudges by +2.26%; effects
persisted 8 weeks after. IES NCEE-2019-4008 + the LAD review both say
dashboards alone don't move achievement - the push channel driving the
teacher to the data is the intervention.

## Problem

All teacher surfaces are pull-only: a teacher must remember to open
AdminScreen to see the weekly class report. The single highest-causal-
evidence mechanism in teacher tooling (a personalized weekly push) does
not exist for teachers - we already run it for parents (CR-31/0039) but
teacher accounts carry no contact channel at all.

## Scope (proposal - NOT this cycle)

- `practice.teacher_contacts` mirroring parent_contacts: one email per
  teacher account, `opted_in`, `verified` (same default-deny RLS shape;
  self read/write via RPC, admin all).
- Verify flow reusing the parent pattern: save RPC + signed confirm
  link (`?verify_email=` route already exists in App.tsx for parents -
  extend, don't duplicate: token type column or a parallel
  request/confirm pair).
- `practice.send_teacher_weekly_digest()`: per verified teacher,
  per-owned-class personalized stats for the trailing 7 days - active
  students/roster, sessions, accuracy vs prior week, top-3 weak skills
  (reuses the CR-152 aggregation), unsubmitted assignment counts.
  Resend via pg_net, key in Vault, idempotent per day; cron Mondays
  19:00 VN so the digest lands before the school week.
- AdminScreen profile card: email field + opt-in toggle + verify
  status, same component pattern as the student parent-contact card.
- Email copy in Vietnamese, hyphen separators only; stats must be
  classroom-specific (the +2.26% personalization premium is the point).

## Acceptance (when picked up)

- Verified+opted-in teacher receives one weekly email per owned class
  set with real personalized stats; unverified addresses never send.
- Opt-out is one tap and honored; render is previewable by service_role
  without sending.
- Full SDLC + external review.

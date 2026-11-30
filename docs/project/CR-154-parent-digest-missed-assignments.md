# CR-154: missed-assignment line in the weekly parent digest

Research: `docs/research/edu-apps/2026-W49.md` G3 - Bergman & Chan
(J. Human Resources 2021, RCT across 22 schools): automated weekly
alerts to parents about missed assignments/grades/absences cut course
failures 27% and raised attendance 12%. Missed assignments were the
highest-value alert type; the mechanism is correcting parents' beliefs
("school is fine, homework done") with ground truth.

## Problem

Our weekly parent digest (0039) reports activity - sessions, minutes,
mock trend, weak skills - but never flags obligations. When a teacher
giao bai and the child doesn't do it, the digest stays silent; parents
get the child's self-report instead. The assignment + attempt data is
already server-side.

## Scope (proposal - NOT this cycle)

- Extend `practice.weekly_report_html(p_account_id)`: for the account's
  enrollments, list open assignments where `due_at > now()` and no
  submitted attempt ("Bài tập cô giao - còn N bài chưa nộp: <title>,
  hạn <date>") plus recently-overdue unattempted ones ("Quá hạn:
  <title>").
- Keep the existing no-activity rule? Revisit: a child with zero
  sessions AND an overdue assignment is exactly the case Bergman-Chan
  says matters - the digest should send when there is an obligation
  even with zero activity (subject: "Bài tập chưa nộp" variant).
  Decision point for the BA pass.
- Assignment titles and class names are teacher-entered text - must go
  through `email_esc` like display_name does.
- Verify via service_role preview render for a fixture account; no new
  tables, no new email surface (same verified contacts, same sender).

## Acceptance (when picked up)

- A child with an unsubmitted open assignment gets a digest containing
  the assignment title(s) and due date(s); a fully-submitted child sees
  no such line.
- Zero-activity + overdue still sends (if the BA ruling agrees).
- Full SDLC + external review.

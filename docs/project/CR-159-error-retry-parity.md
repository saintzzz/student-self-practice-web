# CR-159: retry-action parity on async error states

Research: `docs/research/edu-apps/2026-W51.md` G2 - wrong-is-safe
design (Khan Kids: an error is a moment to try again, not a dead
end) plus NN/g affordance consistency. Our own convention already
exists: AssignmentsInbox and GameSection render a real "Thử lại"
button on load failure.

## Problem

Three surfaces hit an async failure and render copy that promises
retry without delivering it:

- `CreditsScreen`: "Không tải được danh sách nguồn hình ảnh. Vui
  lòng thử lại sau." - text only, no action.
- `ClassTroubleCard`: "Không tải được báo cáo - thử lại sau." -
  text only; the teacher must re-pick the class to retry.
- `LeaderboardCard` disconnected state: "Bảng xếp hạng tạm chưa kết
  nối - thử lại sau nhé!" - text only.

Copy that says "thử lại" with no retry control is a false affordance
in reverse: the words promise agency the UI doesn't deliver.

## Scope (this cycle)

- Add the standard retry button (AssignmentsInbox pattern:
  `data-testid`, `onClick=reload`, `active:scale-95` press) to the
  three error states. Keep the honest copy; the button carries the
  action.
- `ClassTroubleCard`: retry re-runs the current selection's load;
  no selection changes.
- `LeaderboardCard`: retry re-runs the entry fetch; only shown when
  configured-but-failed vs the deliberate !configured lock.
  `fetchLeaderboard` becomes a discriminated result (ok / unauth /
  error): no-session routes to the login affordance, never an
  endless retry (r276).
- `CreditsScreen`: retry re-runs the same load path the mount effect
  uses.
- Regression tests: error state renders the button; clicking it
  re-invokes the loader.

## Acceptance

- Every async-failure surface audited in scope offers a working
  retry action, not just retry copy.
- `npm test` green.

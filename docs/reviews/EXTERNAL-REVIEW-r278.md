# External Review - Round 278 (freehand)

Reviewer: freehand (real external run). Scope: commit 2567b70, HEAD=2567b70.

1. [major] src/components/LeaderboardCard.tsx:65-85 - expired-session branch now says "em đăng nhập lại" but still renders no action: `onLogin` is only passed for guests (src/App.tsx:691), and the hub screen has no sign-out/login affordance, so a signed-in kid with an expired session hits a dead end - copy alone is not the "FIXED" triage #3 claims; pass a sign-out+login callback for authed users too so the existing button renders when `unauth`, and extend LeaderboardCard.test.tsx:80-86 (currently locks in the dead end) to assert the button renders and fires for unauth+onLogin.
2. [minor] src/components/ClassTroubleCard.tsx:40,103-115 - clicking "Thử lại" clears `error` and the `!loading` gate unmounts the focused retry button, dropping keyboard focus to `<body>`; sibling cards got r276 focus-return (LeaderboardCard.tsx:53-60, CreditsScreen.tsx:43-50) but this one did not - on retry success return focus to the card heading/select (and drop the now-dead `disabled={loading}` at :109).

Verified not-confirmed triage items hold: gen-ref drop at LeaderboardCard.tsx:32-43 prevents stale overwrites; locked copy at :92 has no retry promise; `BTN_SECONDARY_NAVY` (tokens.ts:287-289, sky-200 on white/10 over navy/rose tint ≳6:1) meets AA and CreditsScreen.tsx:85 uses it, no hard-coded emerald. Touched tests pass (16/16).


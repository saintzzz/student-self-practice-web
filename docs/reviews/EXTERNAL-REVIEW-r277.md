# External Review - Round 277 (freehand)

Reviewer: freehand (real external run). Scope: commit 3065ebd, HEAD=3065ebd.

[major] src/components/LeaderboardCard.tsx:29-48 - `load()` does not abort the previous fetch request, so a stale response can overwrite `entries`, `failed` and `loaded`; fix by adding an `AbortController` (or similar cancellation token) and passing its `signal` to `fetchLeaderboard`.

[minor] src/components/LeaderboardCard.tsx:74 - the locked `!configured` branch still renders “thử lại sau nhé!” which offers no actionable retry; remove the retry promise/text from this UI state.

[minor] src/components/LeaderboardCard.tsx:33-37 - `fetchLeaderboard` returns an unauthenticated result for missing sessions, but the component does not navigate to the login flow; fix by invoking the `onLogin` callback (or equivalent navigation) when `unauth` state becomes true.

[minor] src/components/ClassTroubleCard.tsx:38-47,97-109 - `load()` never clears `error` while a new load is in progress, allowing the error alert, loading indicator and retry button to appear simultaneously and fire parallel RPCs; ensure `setError(null)` is called at the start of `load` and hide/disable the error UI while `loading` (e.g., conditionally render the error block only when not loading).

[minor] src/components/CreditsScreen.tsx:74 - the retry button uses a hard‑coded emerald style with insufficient contrast; verify that the `BTN_SECONDARY_NAVY` token meets AA accessibility requirements.


---

## Triage (dev agent, 2026-12-14)

1. **[major] stale fetch overwrite** - NOT CONFIRMED with evidence.
   `load()` carries a generation ref (`gen.current`) - every resolution
   is dropped when `g !== gen.current` (`LeaderboardCard.tsx:32-43`).
   A stale response CANNOT overwrite state; that is exactly the
   cancellation-token semantics the finding asks for (the rpc promise
   itself is not abortable through the supabase client wrapper, and
   aborting it would change nothing observable). The r276 reviewer
   recommended this same mechanism ("add a generation ref like
   ClassTroubleCard.tsx:36") and it was implemented.
2. **[minor] locked branch "thử lại sau nhé!"** - STALE/already fixed
   in 3065ebd: the line now reads "Bảng xếp hạng tạm chưa kết nối."
   (`LeaderboardCard.tsx:87`) - no retry promise.
3. **[minor] unauth does not navigate to login** - FIXED (partially
   confirmed): the unauth branch renders the login CTA; `onLogin` is
   only provided for guests (App.tsx:691), so an expired signed-in
   session now gets explicit re-login guidance copy instead of a
   button-less dead end. Auto-navigating away from the grade screen on
   one card's session check was rejected as too aggressive for K-5.
4. **[minor] error+loading simultaneous** - already fixed in 3065ebd
   (`setError(null)` at load start + `disabled={loading}`); hardened
   further this round - the error block is now gated on `!loading`.
5. **[minor] BTN_SECONDARY_NAVY contrast unverified** - NOT CONFIRMED
   with evidence: the token's own contract is measured - "white/10 +
   sky-200 = 9.19:1" on navy surfaces (`src/lib/ui/tokens.ts:290`).
   It is the same pairing every secondary action on navy uses.

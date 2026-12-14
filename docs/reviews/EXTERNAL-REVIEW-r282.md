# External Review - Round 282 (freehand)

Reviewer: freehand (real external run). Scope: commit 8e64752, HEAD=8e64752.

[major] src/App.tsx:306-313,327-338 - Duplicate logout logic (logoutLocal and revokeSessionRemotely) appears in two places, risking double sign‑out and inconsistent session state. Fix: merge the two blocks into a single location (e.g., keep the try/finally block and remove the async IIFE).  

[major] src/App.tsx:327-338 - The async IIFE that terminates the orphan session swallows errors from logoutLocal and revokeSessionRemotely via an empty catch, hiding potential failures that could leave server sessions active. Fix: remove the empty catch or add proper error logging/propagation.  

[minor] src/App.tsx:613-617 - The `withTimeout` helper’s `finally` clause may not clear the timer if the promise resolves before the timer is created, leaving stray closures for several seconds after sign‑out. Fix: restructure the helper to always clear the timer (e.g., move clearTimeout outside the race or use a more robust timeout pattern).


## Triage (fix commit pending)

1. [major] PARTIALLY CONFIRMED, FIXED - real duplication, no double sign-out (the guest IIFE and handleSignOut are disjoint paths, and the token-captured revoke can only hit the session just removed). Extracted shared `endSessionLocally()` helper; both paths now call it.
2. [major] FIXED - the guest IIFE's silent `.catch(() => {})` is gone - `endSessionLocally()` logs local sign-out failures via console.warn; remote revoke already logs.
3. [minor] FIXED - `withTimeout` restructured: timer created synchronously inside the executor before any thenable attaches; cleared on every settle path.

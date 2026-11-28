# External Review - Round 264 (codex)

Reviewer: codex (real external run). Scope: commit c48594f, HEAD=c48594f.

1. [major] src/components/scene/LandArt.tsx:49 - All five allowed lands still lack committed `land-*-tet.webp` assets. During January 15-March 10, each seasonal lookup fails and falls back to ordinary art, so Tet artwork never appears. - Ship the five assets declared in `manifest-p19-tet.mjs` and verify their URLs load successfully.

## Triage

1. **deferred (art-in-flight, not a code defect)** - the manifest is
   queued on the Flow lane (watcher armed behind manifest-p18) and the
   fallback chain is the designed dormant state: missing `*-tet.webp`
   fails through to the normal art silently (pinned by LandArt tests).
   This mirrors the sticker pattern - `class-lantern`/`game-master`
   catalog entries shipped with `art pending artgen` notes. Cost
   meanwhile: one 404 per seasonal-land render inside the window,
   self-healing once `resize2.py` converts the landed PNGs and the
   webp batch is committed. No code change needed; assets ship when
   the lane drains.


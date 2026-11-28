# External Review - Round 263 (codex)

Reviewer: codex (real external run). Scope: commit a4af0bc, HEAD=a4af0bc.

1. [major] `src/components/scene/LandArt.tsx:47` - The Tet variant is requested for every land, but no `*-tet.webp` assets are present; seasonal renders 404 and fall back to ordinary art. Ship the five generated assets and limit lookup to supported lands.
2. [minor] `scripts/artgen/resize2.py:14` - The new manifest uses JavaScript object literals and a `${SCENE}` template string, while the loader parses manifests with `json.loads`; it cannot process these assets. Parse the manifest as JavaScript or make it JSON-compatible.


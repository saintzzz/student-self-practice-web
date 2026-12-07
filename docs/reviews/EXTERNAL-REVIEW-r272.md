# External Review - Round 272 (codex)

Reviewer: codex (real external run). Scope: commit 45d683f, HEAD=45d683f.

1. [severity major] supabase/migrations/0088_spaced_resurface.sql:76 - Retry quota is applied before eligibility filtering. Five newer misses from another subject, grade, skill, or taught items can consume every slot, preventing eligible older misses from resurfacing. - Restrict groups to those having eligible variants before ordering and limiting; add a database regression test.

2. [severity major] src/lib/qb/bank.ts:311 - `rowFlags` never reaches the `reorder` return at line 425, so resurfaced word-order questions lose priority and can be sliced off. The label also requires `bankId`, which reorder questions lack. - Preserve `bankResurface` on word-order questions and render the label independently of server-scoring status; test mapping, selection, and display.


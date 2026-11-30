# External Review - Round 267 (codex)

Reviewer: codex (real external run). Scope: commit 62b452a, HEAD=62b452a.

1. [severity major] supabase/migrations/0086_class_trouble_order_fix.sql:111 - Editing migration 0086 leaves databases that already applied r265 returning up to eight questions; migration tracking will skip this change. - Add a new migration replacing the function with `LIMIT 5`, then verify the deployed RPC returns the five highest-ranked questions from at least nine qualifying items.


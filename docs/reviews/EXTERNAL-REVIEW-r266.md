# External Review - Round 266 (codex)

Reviewer: codex (real external run). Scope: commit f79998c, HEAD=f79998c.

1. [severity minor] supabase/migrations/0086_class_trouble_order_fix.sql:110 - `LIMIT 8` still violates CR-152’s top-five requirement; the client renders every returned question, so classes with six or more qualifying items show extra rows. - Change to `LIMIT 5` and verify with at least nine qualifying questions that exactly the five highest-ranked items are returned.


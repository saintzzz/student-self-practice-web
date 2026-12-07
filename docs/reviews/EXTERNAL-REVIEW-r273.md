# External Review - Round 273 (codex)

Reviewer: codex (real external run). Scope: commit 2a6eef1, HEAD=2a6eef1.

1. [severity major] supabase/migrations/0088_spaced_resurface.sql:98 - Editing an existing migration leaves databases that already applied 0088 running the old quota-before-eligibility function; normal migration deployment skips it. - Add a new numbered migration replacing the function, then verify the deployed definition and eligible-retry behavior.


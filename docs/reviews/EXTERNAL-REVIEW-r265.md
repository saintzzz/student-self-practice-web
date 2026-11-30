# External Review - Round 265 (codex)

Reviewer: codex (real external run). Scope: base 58ce31a, HEAD=f1c8a89.

1. [severity major] supabase/migrations/0085_class_practice_trouble.sql:117 - `LIMIT 8` selects arbitrary question groups before the outer aggregate sorts them; the class’s most-missed questions can be omitted entirely. - Apply `ORDER BY learners_missed DESC, wrong DESC, question_id` inside the subquery before `LIMIT 5`, matching the specified top-five report.

2. [severity minor] src/components/ClassTroubleCard.tsx:65 - Loading, failure, and report completion update without a live region, leaving screen-reader users unaware of the result after selecting a class. - Add a persistent `role="status"` region announcing loading and completion, and expose failures with `role="alert"`.


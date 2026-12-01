# External Review - Round 269 (codex)

Reviewer: codex (real external run). Scope: commit c24384e, HEAD=c24384e.

1. [severity minor] src/components/ListeningImageChoiceQuestion.tsx:98 - Fixed `text-8xl` art plus exhibit padding needs 120px before rotation; at 320px, the real practice shell leaves approximately 120px per button, so art spills over borders and enlarged text can overlap adjacent choices. The debug screen omits the board padding and masks this constraint. - Size art to the available tile width, reduce narrow-screen padding, and verify the actual practice flow at 320px and 200% text size.


# CR-158: process-praise verdict copy sweep

Research: `docs/research/edu-apps/2026-W51.md` G1 - Mueller & Dweck
1998 (6 studies, N>400 fifth graders): children praised for
intelligence showed less persistence, less enjoyment and worse
performance after failure than children praised for effort. Kamins &
Dweck 1999 (ages 5-6): even POSITIVE person praise produced helpless
responses on later setbacks; ordering is process > outcome > person.
Khan Academy Kids scripts this deliberately - characters praise what
the child DID ("You traced the letter D"), not a trait.

## Problem

The default correct verdict is "Chính xác! Giỏi quá!" - "Giỏi quá!"
is generic ability-flavored praise on the person end of the scale.
The same phrase repeats in the pronunciation verdict
("Phát âm khá chuẩn rồi, giỏi quá!") and PetCard's evolution line.
At K-5 the verdict copy runs dozens of times per session, so a small
framing error compounds - and the fix is strings, not mechanics.

## Scope (this cycle)

- `FeedbackPanel` default correct headline: 'Chính xác! Giỏi quá!'
  -> process/action praise ('Chính xác! Em làm được rồi!').
- `PronunciationFeedbackPanel`: 'Phát âm khá chuẩn rồi, giỏi quá!'
  -> keep the descriptive clause, drop the trait ('Phát âm khá chuẩn
  rồi!').
- `PetCard` evolution line: 'Giỏi quá!' credits nothing specific ->
  credit the child's care ('Em chăm bé tốt lắm!').
- Audit remaining verdict strings: exam/duel verdicts
  ('Chính xác!', 'Bạn thắng!') and the tracing kind headline
  ('Em tô đẹp quá!' - already names the action) are outcome-neutral
  or process-shaped; leave them.
- Sweep all of src/ for residual 'giỏi'/'thông minh' person-praise
  (global rule: Vietnamese copy audit covers the whole tree).
- Update the tests that pin the old strings.

## Acceptance

- No rendered verdict string praises the child's trait/ability;
  every positive verdict is action- or outcome-shaped.
- `npm test` green including updated assertion strings.

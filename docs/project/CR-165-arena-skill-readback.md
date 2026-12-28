# CR-165: post-arena skill readback ("Kỹ năng của em")

Research: `docs/research/edu-apps/2026-W53.md` G4 - VioEdu returns a
skill strength/weakness breakdown after every đấu trường match.
Self-monitoring at primary level has positive evidence (MyReadscape
grades 2-3 dashboard -> more reading, identified regulation up;
goal-prompt studies W52). We already compute per-skill accuracy for
teachers (CR-152) and record per-answer skill stats
(recordSkillAnswer) - the child's own match data exists, it is just
never shown back to them.

## Problem

The arena result surface shows standings only. The one moment a
child is most motivated to look at their performance (right after
a race) tells them where they ranked but nothing about what they
are strong or weak at - the learning payload of the match is
dropped.

## Scope (proposal)

- Arena result screen: a "Kỹ năng của em" card listing the match's
  skills with per-skill correct/total for the caller only - own
  data, no classmate comparison (aggregate-only rule extended: a
  child sees their own readback, never another student's).
- Skill labels reuse the existing bank skill naming (`bankSkillOf`
  / `skillKeyFor` path); "Dạy tôi" lesson links (CR-106) where a
  disclosed lesson exists for a weak skill.
- Copy: process-oriented per CR-158 (effort/next-step framing -
  "Em làm tốt phần X - luyện thêm phần Y nhé"), no ability labels.
- Small deterministic surface - no celebration RNG, reuses card
  tokens.

## Acceptance

- After an arena match (any program), the caller sees per-skill
  correct/total readback for that match.
- No other participant's skill data is exposed anywhere.
- Weak skill links to its "Dạy tôi" lesson when one exists.
- Unit tests for the readback card; full SDLC + external review.

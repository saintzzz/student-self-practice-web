# CR-160: ClassTroubleCard daily-check - remember the class

Research: `docs/research/edu-apps/2026-W51.md` G3 - the CR-152 audit.
The card was designed as a teacher daily-check surface (Zearn-style:
open, glance, decide) but the class picker resets to the placeholder
on every visit; a teacher re-selects the same class every day.

## Problem

`ClassTroubleCard` mounts with `classId = ''`, renders nothing until
the teacher picks from the dropdown, and forgets the pick on
unmount. For the daily-check pattern the report should already be
loading when the card is seen.

## Scope (this cycle)

- On mount: if the teacher has exactly one class, select it (load
  fires immediately). If several, restore the last selection from
  `localStorage` (`ea_trouble_class`); ignore a stored id that is no
  longer in the list (class deleted/scope changed).
- On change: persist the picked id.
- No new UI; the select still allows switching any time.
- Regression tests: single-class auto-load, stored-id restore,
  stale-id ignored, switching persists.

## Acceptance

- Single-class teachers see the report load without touching the
  select.
- Multi-class teachers reopen to their last class.
- A stale stored id falls back to the placeholder state.
- `npm test` green.

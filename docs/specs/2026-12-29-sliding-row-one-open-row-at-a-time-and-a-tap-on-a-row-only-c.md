---
status: draft
---
## Goal

Extend the shared `SlidingRow` component so that only one sliding row is left open on the whole page, and so that a tap meant to close a row never opens or runs anything on a row. It is for the seller who works through a list on the phone: after sliding a row open and moving on, they keep going without landing on a screen they didn't ask for. No screen mounts the component yet, so nothing a seller sees changes. This is part 2 of 3 of GH-2343.

## Acceptance criteria

- Sliding a row left leaves it open, and sliding a second row closes the first, with intermediate `scrollLeft` values in both directions.
- A closing row never marks itself open again through its own scroll events, and one caught halfway can be opened again.
- The open row closes when another row is slid, on a tap elsewhere, on a scroll of the page, pane or Sheet that holds it, when slid back, and when one of its actions is tapped; a scroll of another row's own content does not count as a page scroll.
- A row closed while already at 0 can be slid open again.
- With a row open, a tap on another sliding row, on the open row's own content or on a marked row only closes the open row: its click is swallowed.
- With a row open, a tap on a control outside the rows works on that same tap and closes the row.
- A tap on an action of the open row runs it and closes the row, even when the action calls `stopPropagation`; a disabled action leaves the row open.
- After a `pointerup` with no `click`, the row is closed and the next normal tap works, and so does a keyboard click.
- `pointercancel` neither closes the row nor swallows anything.
- A click with `detail === 0` is never swallowed and never closes the row by itself.
- A click in a child rendered through a portal does not count as a click on an action of the row.
- After `scrollLeft = 0` with no `scroll` event, a tap on another row opens its link.
- Unmounting the open row removes the `document` listeners and clears the open row.
- `docs/product/sliding-row.md`, in Rioplatense Spanish, has the one-open-row rule, each way of closing and the table of what a tap does while a row is open, and still says that no screen mounts the row.
- No screen imports `SlidingRow`, and its entry in `web/scripts/docs/front-exclude.json` stays.

## Out of scope

- Focus and keyboard rules, which belong to part 3.
- Mounting the row on any screen, and checking real touch on a phone, which the mounting part does.
- Changes to `DebtorRow.tsx`, `ReminderControl.tsx`, `app.css` or any screen.

## Decisions

- A press on the open row's actions never closes the row on `pointerup`; only the action's click does.
  - Reason: a disabled action sends no click and must leave the row open, so closing on `pointerup` would contradict the request.
- While one row opens, the previous one may still be visibly closing.
  - Reason: closing is an animated scroll, so the rule is that only one row is left open, not that two never overlap for a moment.
- A keyboard or screen reader click on an action of the open row runs it and leaves the row open.
  - Reason: the request says such a click never closes the row by itself, and any further keyboard rule belongs to part 3.
- The change does not count as touching the UI or the copy.
  - Reason: no screen mounts the component and it has no text of its own.

## Risks

- jsdom cannot prove a real touch, so a difference in how iOS Safari or Android send events would only appear when a screen mounts the row and it is checked on a phone.
- A swallow that stayed armed would eat a legitimate tap; it is one-shot, and the next `pointerdown`, `keydown` or `click` disarms it.

## Screens

none

## Slices

### one-open-sliding-row

#### Acceptance criteria

- `SlidingRow` keeps a single row open on the page and closes it in each of the five ways listed in this Spec, following the design decided in the request.
- A closing tap on any sliding or marked row opens and runs nothing, while the open row's actions and outside controls work on the first tap.
- `SlidingRow.test.tsx` covers every behaviour criterion of this Spec through Testing Library.
- `docs/product/sliding-row.md` describes the delivered behaviour and still says that no screen mounts the row.
- No screen imports `SlidingRow`, and its `front-exclude.json` entry stays.

#### Risks

- none
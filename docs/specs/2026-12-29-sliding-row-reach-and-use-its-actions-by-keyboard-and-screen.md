---
status: draft
---
## Goal

A seller who goes through a phone list with a keyboard or a screen reader can reach and use every action of a Sliding row without sliding, always knowing which action they are on. This extends the shared `SlidingRow` component and its stylesheet, and closes the row's documents. No screen mounts the row yet, so nothing a seller sees changes. It is part 3 of 3 of GH-2343 and is blocked by #2352.

## Acceptance criteria

- Focusing an action reveals its row and closes any other open row.
- Moving focus between two actions of one row keeps it open; when focus leaves the actions, even to the same row's own link, the row closes.
- Activating a focused action by keyboard gives a click with `detail === 0`, runs the action exactly once and keeps the row open.
- A page scroll does not close the row whose action holds the focus; after a tap has cleared that hold, a page scroll closes it.
- A mouse press on another row that moves the focus between `pointerdown` and `pointerup` only closes the open row and triggers nothing in the pressed row.
- With a row opened by focus and `scrollLeft` still 0, a tap on another row only closes the open one.
- Replacing the focused action does not close the row by itself; the next page scroll, or focus on a control outside its actions, closes it.
- A portalled child that takes the focus closes the row, and a click on that child works; if focus returns to the action, the row opens again.
- A window blur and the refocus that follows it do not close the row.
- There is at most one set of document listeners for all rows, none when no row is open and no press or swallow is pending, and unmounting a row that holds the focus removes them.
- `SlidingRow.css` holds both focus rules: the content's `:focus-visible` with `outline: 2px solid var(--acento)` and `outline-offset: -2px`, and the action's own `:focus-visible` in `--boton-texto` with a negative offset, under the existing action prefix and with no `!important`.
- The existing sliding and tapping tests of the component still pass.
- `docs/product/sliding-row.md` has the section "Uso sin el gesto" and its completed measures in "Cómo se mide", says that the row closes when focus leaves its actions even to the same row's link, and still says that no screen mounts the row.
- `docs/product/reminder.md` says in job 2, the `DebtorRow` section and metrics 5, 6 and 9 that #1374 wraps `DebtorRow` in the Sliding row, with one slide and one tap, and does not present it as shipped.
- `CONTEXT.md`, `DebtorRow.tsx`, `ReminderControl.tsx`, `app.css`, every screen and the component's entry in `web/scripts/docs/front-exclude.json` are unchanged.

## Out of scope

- Mounting the row in any screen, or removing its entry in `web/scripts/docs/front-exclude.json`.
- Changes to `DebtorRow.tsx`, `ReminderControl.tsx`, `app.css` or any screen.
- New user-facing text.
- Detecting a screen reader: one that activates by touch closes the row like any tap.
- Closing a row held by keyboard focus with the mouse wheel.
- Checking the outlines in a real browser and the behaviour of a phone screen reader, which belongs to the part that mounts the row.

## Decisions

- The additions to "Métricas" go in the existing section "Cómo se mide" of `sliding-row.md`, which keeps its name.
  - Reason: the file has no section called "Métricas", and "Cómo se mide" already holds the test coverage and the success criteria.
- The existing sentence that a screen reader click never closes the row now speaks only of a click that does not come from a tap.
  - Reason: it contradicted the accepted limit that a phone screen reader activating by touch closes the row.
- `reminder.md` describes the row as built today and, separately, what #1374 brings.
  - Reason: no screen mounts the row, so the slide must not read as already shipped.
- The change is treated as not touching the UI or the copy.
  - Reason: no screen imports the component, so nothing a seller sees or uses changes.

## Risks

- The tests cannot show that the outlines are seen whole or what a phone screen reader does; the part that mounts the row checks both.
- An action marked `aria-disabled` can take the focus and has a different background, so an outline in `--boton-texto` may not be visible on it; this is checked during the build.
- The order of focus and pointer events is delicate: a mistake could make a tap on another row open something, which the listed tests guard against.

## Screens

none

## Slices

### sliding-row-focus

#### Acceptance criteria

- Every action of a Sliding row is reached and run by focus and keyboard, and the row opens, stays open and closes as the acceptance criteria above say.
- Taps and slides behave as before, with at most one open row and at most one set of document listeners.
- `SlidingRow.css` holds both inside focus outlines.
- `docs/product/sliding-row.md` and `docs/product/reminder.md` describe the behaviour, with #1374 named as the part that brings it to `DebtorRow`.

#### Risks

- none
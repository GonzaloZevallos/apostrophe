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
- After a tap or mouse press on a row's own action, the focus that press causes never leaves the row held by focus: the next page scroll closes it. This holds when the focus arrives before or after `pointerup`, and when the pressed row was still closing.
- A press on an unavailable action leaves the row open even if the press takes the focus from another action of that row.
- When focus leaves the actions for nowhere (a `focusout` with no `relatedTarget`), the row closes, unless the action was replaced or became `disabled`. In those two cases the next page scroll, or focus on a control outside its actions, closes it.
- A row's own `scroll` at 0 does not release a row held by focus.
- Coming back from another window to the element that had the focus closes no row, that row or any other, and opens none.
- There is at most one set of document listeners for all rows, none when no row is open and no press or swallow is pending, and unmounting a row that holds the focus removes them. A pending press includes one on the actions of a row that is not held, and the set also hears `focusin` and `focusout`.
- `SlidingRow.css` holds three focus rules, with no `!important`: the content's `:focus-visible` with `outline: 2px solid var(--acento)` and `outline-offset: -2px`; the action's own `:focus-visible`, under the existing action prefix, with `outline: 2px solid var(--boton-texto)` and `outline-offset: -4px`; and the `aria-disabled` action's `:focus-visible` with `outline-color: var(--acento)`.
- The existing sliding and tapping tests of the component still pass.
- `docs/product/sliding-row.md` has the section "Uso sin el gesto" and its completed measures in "Cómo se mide", says that the row closes when focus leaves its actions even to the same row's link, and still says that no screen mounts the row.
- `docs/product/reminder.md` says in job 2, the `DebtorRow` section and metrics 5, 6 and 9 that #1374 wraps `DebtorRow` in the Sliding row, with one slide and one tap, and does not present it as shipped.
- `CONTEXT.md`, `DebtorRow.tsx`, `ReminderControl.tsx`, `app.css`, every screen and the component's entry `web/scripts/docs/front-exclude/components-SlidingRow-tsx.json` are unchanged.

## Out of scope

- Mounting the row in any screen, or removing its entry `web/scripts/docs/front-exclude/components-SlidingRow-tsx.json`.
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
- A third outline rule gives an `aria-disabled` action's focus outline `--acento`.
  - Reason: `--boton-texto` on `--acento-suave` is about 1.2:1 in light and 1.5:1 in dark; `--acento` is about 5.5:1 and 5.8:1.
- A `focusout` with no `relatedTarget` is decided in a `queueMicrotask`.
  - Reason: after React's commit a replaced or disabled action can be told from one the focus left. A microtask has no delay and runs before paint, so it is not a timer.

## Risks

- The tests cannot show that the outlines are seen whole or what a phone screen reader does; the part that mounts the row checks both.
- Whether browsers send `focusout` when a focused action is removed or disabled is unverified; the code holds either way, and the part that mounts the row tries both in a real browser.
- The order of focus and pointer events is delicate: a mistake could make a tap on another row open something, which the listed tests guard against.

## Screens

none

## Slices

### sliding-row-focus

#### Acceptance criteria

- Every action of a Sliding row is reached and run by focus and keyboard, and the row opens, stays open and closes as the acceptance criteria above say.
- Taps and slides behave as before, with at most one open row and at most one set of document listeners.
- `SlidingRow.css` holds the three focus rules.
- A press on a row's own actions, coming back from another window and focus leaving for nowhere behave as the acceptance criteria above say.
- `docs/product/sliding-row.md` and `docs/product/reminder.md` describe the behaviour, with #1374 named as the part that brings it to `DebtorRow`.

#### Risks

- none
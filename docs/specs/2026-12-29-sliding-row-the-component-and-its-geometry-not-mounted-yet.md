---
status: draft
---
## Goal

Build the shared phone list row that slides left to reveal its actions, as the chat lists of WhatsApp and Telegram do. It is for sellers who go down a list on the phone and need to act on one row while the other rows stay easy to read.

This is part 1 of 2 of GH-2356. It delivers the component, its geometry, its tests and its documents. No screen mounts the row, so nothing a seller sees changes.

## Acceptance criteria

- `web/src/components/SlidingRow.tsx` takes `children` and one or more `actions` as rendered nodes, and renders the actions in the order given, the last at the right end.
- It exports `SLIDING_ROW_ACTION_CLASS = 'sliding-row__action'` and `LIST_ROW_ATTRIBUTE = 'data-list-row'`, and the row always carries that attribute.
- Inside `.sliding-row`, the DOM order is strip, `sliding-row__content`, `sliding-row__actions`.
- Both of two actions are in the accessibility tree while the row is closed.
- Setting `scrollLeft` and dispatching `scroll` activates neither the row link nor an action.
- A real `BotonLink` with a word and a disabled icon `Boton` keep the action class next to their own classes.
- The component has no `touchmove` or `pointermove` handler, calls no `preventDefault` on touch, pointer or scroll events, holds no text, imports nothing from `screens/`, `api/` or `copy/`, and imports its own stylesheet.
- In `web/src/components/SlidingRow.css`, the row declares `display: flex`, `overflow-x: auto`, `overflow-y: hidden`, `scroll-snap-type: x mandatory`, `overscroll-behavior-x: contain` and `isolation: isolate`, stretches its children, hides its scroll bar and cancels `--margen-pantalla` with a negative inline margin.
- The row has no inline padding, `gap` or `scroll-padding`, and `scroll-behavior: smooth` appears only inside `@media (prefers-reduced-motion: no-preference)`.
- The strip is transparent and declares `flex: none`, `width: var(--margen-pantalla)`, `margin-inline-end: calc(-1 * var(--margen-pantalla))`, `position: sticky`, `left: 0`, `touch-action: pan-y` and `z-index: 1`.
- The content declares `flex: 0 0 100%`, `box-sizing: border-box`, `min-width: 0`, `scroll-snap-align: start` and `isolation: isolate`, with `--margen-pantalla` as inline padding.
- The actions group declares `display: flex`, `flex: none` and `scroll-snap-align: end`, and stretches its children.
- The stylesheet has no `!important`, takes colours only from tokens and has no action rule.
- `SlidingRow.css.test.ts` has one table of `[condition, selector, declaration]` and one `problems(source)` function, and the shipped stylesheet gives no problems.
- Removing any declaration listed in that table gives exactly that problem.
- Each injected fault gives exactly its own problem: `gap` on the row, inline padding on the row, `scroll-padding` on the row, smooth scrolling outside its media query, `!important`, and a hex colour. Every ban the checker has gets such a faulty input.
- `docs/product/sliding-row.md` has exactly the requested Rioplatense Spanish text, with its section headings at `##`.
- `CONTEXT.md` gains only the term **Sliding row**, with the requested text.
- `docs/README.md` links `product/sliding-row.md` right after `Shipping charged`.
- `web/scripts/docs/front-exclude.json` has the entry `"^src/components/SlidingRow\\.tsx$"`.
- No file outside the component's own tests imports `SlidingRow`.
- The product diff touches only `SlidingRow.tsx`, `SlidingRow.css`, `SlidingRow.test.tsx`, `SlidingRow.css.test.ts`, `docs/product/sliding-row.md`, `CONTEXT.md`, `docs/README.md` and `web/scripts/docs/front-exclude.json`.
- `ci-ok` is green on the pull request.

## Out of scope

- The look of a revealed action, including its size, its pressed state and any action rule: part 2 delivers it.
- Mounting the row on any screen, and checking the slide, the resting position and the Back gesture in a browser: the part that mounts the row does both.
- One open row at a time and its taps, keyboard use and focus outlines.
- Anything for the computer, a neutral action, or a separator between actions.
- Changes to `DebtorRow.tsx`, `ReminderControl.tsx`, `Boton.tsx`, `BotonLink.tsx`, `app.css`, `tokens.css`, any screen or the generated docs.

## Decisions

- The product page's section headings go at `##` instead of the `###` in the request, with every word unchanged.
  - Reason: a capability file must open with a literal `## Jobs` section.
- `CONTEXT.md` is part of the diff although the request's "Done when" list omits it.
  - Reason: the request's "Documents" section requires the term, and it is not there yet.
- `Boton.tsx` and `BotonLink.tsx` are not touched, not even in comments.
  - Reason: the request's "Limits" forbid it, and they are stricter than invariant 5.
- Invariants 2, 3 and 6 require nothing in this part.
  - Reason: they concern action rules, which part 2 adds.
- The absence of an action rule is checked by reading the diff, not by the stylesheet checker.
  - Reason: part 2 adds those rules and extends the same checker, so a ban would have to be undone.

## Risks

- jsdom cannot prove touch, snap, the resting position or which style rule wins, so a geometry fault can stay hidden until a screen mounts the row and it is checked in a browser.

## Screens

none

## Slices

### sliding-row

#### Acceptance criteria

- The component, its two exports, its DOM order and its accessible actions behave as the acceptance criteria above say, and `SlidingRow.test.tsx` passes.
- The stylesheet declares the row, strip, content and actions-group geometry with no action rule, and `SlidingRow.css.test.ts` passes with its removals and injected faults.
- The product page, the glossary term, the `docs/README.md` link and the `front-exclude.json` entry are in place.
- No file outside the component's own tests imports `SlidingRow`, and `ci-ok` is green.

#### Risks

- none
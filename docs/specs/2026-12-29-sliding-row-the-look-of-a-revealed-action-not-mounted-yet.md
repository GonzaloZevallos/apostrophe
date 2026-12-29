---
status: draft
---
## Goal

Give the revealed actions of the shared Sliding row the look the owner chose (Design 1: A): a flat green block with the icon over the whole word, so a seller who swipes a row on the phone can tap the right action without guessing. No screen mounts the row yet, so nothing a seller sees changes. This part styles the class `sliding-row__action`, covers it with stylesheet tests and records the look on the product page.

## Acceptance criteria

- `web/src/components/SlidingRow.css` declares the resting, inner content (`.boton__contenido` and `svg`), pressed and disabled rules with exactly the values in the "Look" section of the request.
- Every rule that styles an action starts with `.sliding-row .sliding-row__actions > .sliding-row__action`, and the file has no `!important` and no hex colour.
- The resting rule declares `width: 80px` with `min-width` and `min-height` of `var(--alto-tocable)`, and no other action rule overrides them.
- No rule sets `white-space: nowrap`, `text-overflow` or a line clamp on an action or its word.
- The pressed rule declares `background-color: var(--boton)`, `color: var(--boton-texto)`, the inner ring in `--papel`, `transform: none` and `transition: none`.
- Every colour, padding and gap of an action uses a token; the only literals are 80px, 20px, 13px, weight 600 and the 3px ring, and the pull request reports them as a finding.
- The table in `SlidingRow.css.test.ts` holds every new declaration, and removing any one of them gives exactly its own problem.
- Each of these injected faults gives exactly its own problem: `white-space: nowrap` on the word, `text-overflow` on the word, a line clamp on the word, an action selector without the full prefix, and a pixel size or font weight outside the five literals.
- The row's geometry is unchanged: no inline padding, `gap` or `scroll-padding` on the row, and the strip's negative end margin equals its width.
- The comments in `Boton.tsx` and `BotonLink.tsx` name `sliding-row__action` as the second exception to "a passed class gives no look of its own", and neither file changes in code or types.
- `docs/product/sliding-row.md` has the approved Spanish text in "La pieza", "El aspecto de una acción" and "Cómo se mide", and lists this task's job under `## Jobs`.
- No file outside the component's own tests imports `SlidingRow`.
- The diff touches only `SlidingRow.css`, `SlidingRow.css.test.ts`, `Boton.tsx`, `BotonLink.tsx` and `docs/product/sliding-row.md`, and `ci-ok` is green on the pull request.

## Out of scope

- Mounting the row in any screen, or removing its entry in `web/scripts/docs/front-exclude.json`.
- Changes to `SlidingRow.tsx`, `DebtorRow.tsx`, `ReminderControl.tsx`, `app.css`, `tokens.css`, any screen or the generated docs.
- One open row at a time, keyboard use and its focus outlines, anything for the computer, a neutral action, and a separator between actions.
- New design tokens or any change to the decided sizes.
- Checking the look on screen: the part that mounts the row does it in a browser.
- Deciding how two green blocks side by side are told apart, or recording the owner's exception to Visual bar rule 1.

## Decisions

- The product page also gains this task's job story under `## Jobs`, next to the existing one.
  - Reason: The interview settled that the job adds to the page's job, and the request's page text did not include it.
- The 80px width and the 44 px minimums are declared once, in the resting rule, and hold for the pressed and disabled states.
  - Reason: Invariant 3 speaks of every action rule set, but the pressed and disabled rules in the request do not repeat those values, and the resting rule already applies to them.
- The ban on other pixel sizes and font weights applies to action rules only.
  - Reason: Existing test faults put 8px on the row and expect exactly one problem, so a ban over the whole file would break them.
- The inputs of the existing test "leaves an action rule alone" change to ones the new bans allow.
  - Reason: They use literal pixel sizes and a selector without the full prefix, which this part now refuses.

## Risks

- The tests prove what the stylesheet declares, not which rule wins on screen, so a clash with `app.css` would show only when a screen mounts the row.
- Two green blocks side by side may read as one; the owner decides before "Remind" ships.

## Screens

none

## Slices

### sliding-row-action-look

#### Acceptance criteria

- `SlidingRow.css` declares the resting, inner content, pressed and disabled looks of `sliding-row__action` with the values in the request, under the full selector prefix and without `!important`.
- `SlidingRow.css.test.ts` covers every new declaration and refuses each listed injected fault with exactly its own problem.
- `Boton.tsx` and `BotonLink.tsx` name the second exception in comments only.
- `docs/product/sliding-row.md` describes the look, how it is measured and the job it serves, in Rioplatense Spanish.
- No file outside the component's own tests imports `SlidingRow`, and the diff touches only the five named files.

#### Risks

- none
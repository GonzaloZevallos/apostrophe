---
status: draft
---
## Goal

Give every unavailable main button one readable look, set once in the shared button style. A main button is the green button that finishes a screen or form, such as Collect, Save or Sign in. Today it is only faded to 60% while it can't be used, and its words are hard to read.

It is for every seller, on phone and computer, in light and dark. They should notice at a glance that the button can't be used yet and still read what it says, so they know whether to wait or fix something. This is part 1 of 2 of GH-2226.

## Acceptance criteria

- In light and dark, the submit button of the incomplete withdrawal form has an effective contrast, opacity included, of at least 4.5:1.
- In light and dark, the fill of that button differs from its fill once the form is complete.
- The shared main-button rule in `web/src/styles/app.css` sets `background: var(--acento-suave)`, `color: var(--acento)` and `opacity: 1` for both `:disabled` and `[aria-disabled='true']`, and nothing else.
- The rule does not exclude `[aria-busy]`, so a main button that is both busy and unavailable takes the look.
- A main button that saves without being disabled, such as "Saving…" in Collect, stays solid green.
- The secondary, destructive and critical variants keep the 0.6 opacity, icon and text buttons look as they do today, and every unavailable button keeps the default cursor.
- No screen or component selector sets the opacity, background or text colour of an unavailable main button.
- The comments in `app.css` that call the 0.6 fade the app's disabled look, and the `ariaDisabled` doc comment in `web/src/components/Boton.tsx`, describe the new behaviour.
- `docs/product/unavailable-button.md` holds the definition in Spanish, with the sections Jobs, Qué es, Reglas and Métricas.
- `docs/product/shared-controls.md` has one line under "Reglas" pointing to `unavailable-button.md`.
- A Vitest check covers the three values for both attributes and the 0.6 opacity of the variants.
- `Ink`, `ink` and `effectiveRatio` live in a helper in `web/e2e/helpers/`, and `web/e2e/pressed.spec.ts` imports them from there with no copy left behind.
- The new e2e spec is listed under `withdrawals` in `scripts/e2e_screen_specs.json`, in sorted order.
- The CSS test, type check and lint pass with nothing silenced, and `ci-ok` is green on the pull request.
- The diff touches no file under `web/src/screens`.

## Out of scope

- Collect's words and states when there is no total.
- Explaining why a button is unavailable.
- Changing when a button is unavailable, what it says or what it does.
- The look of secondary, destructive, critical, icon and text buttons.

## Decisions

- The definition adds a third metric: the button never has the same fill when available and unavailable.
  - Reason: the two metrics in the request don't measure whether the button is noticeable, which is one of the job's success criteria.
- Guessing or tapping to find out whether the button works is recorded as an inferred harm.
  - Reason: it follows from the job, but nobody has observed it; the evidence is that the words are hard to read.
- `shared-controls.md` receives only the pointer line, and none of its rules change.
  - Reason: the look is defined in one place, so a second copy could drift from it.

## Risks

- Contrast and visible difference might not both be met. The estimate from the palette is about 5.5:1 in light and 5.8:1 in dark, not measured on screen. If they conflict, the work stops and the owner decides.
- A main button might sit on an `--acento-suave` surface and blend in. None was found while planning. If one turns up, it is reported and no border is added.

## Screens

The screens come from the design stage.

## Slices

### unavailable-main-button

#### Acceptance criteria

- Every unavailable main button, `disabled` or `aria-disabled`, shows the pale green look with words at 4.5:1 or better, in light and dark, and its fill differs from the available button's.
- The other button variants look exactly as they do today, and no file under `web/src/screens` changes.
- The definition, the pointer line, the corrected comments, the CSS test, the shared contrast helper and the e2e spec with its registry entry are delivered together.
- The CSS test, type check and lint pass with nothing silenced, and `ci-ok` is green on the pull request.

#### Risks

- contrast-and-difference-conflict
- main-button-on-pale-green-surface
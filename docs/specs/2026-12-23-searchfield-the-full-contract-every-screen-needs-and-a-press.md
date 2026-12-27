---
status: draft
---
## Goal

Give sellers who narrow a list with little time, usually on the phone, one search field they recognise at a glance and can clear with one tap without losing the keyboard. This part (1 of 6 of GH-1827) completes the contract of `SearchField` for the screens that will move to it, and keeps the pressed cue of its clear button (×) inside the field. Sellers see the change on Products search on the phone.

## Acceptance criteria

- Tapping × on Products search empties the field, focus never leaves the input, and the full list of the current view (Catalog or Stock) comes back.
- Enter on × clears the text and does not reach a parent's `onKeyDown`; other keys, Escape included, still bubble.
- Clearing closes nothing, picks nothing and submits nothing.
- While × is held on the phone, a `--linea` disc shows behind the fully visible × in light and dark, and what is seen of the button stays 8 px or more from the field's border.
- The clear button is 44 x 44 px, paints no background of its own at rest or pressed, and keeps the existing press scale.
- At rest, Products search keeps its look, placeholder, accessible names, matching, and rules for keeping or clearing the text.
- `SearchField` works without `placeholder` and accepts `inputRef`, `describedBy`, `activeDescendant`, `onKeyDown`, `onFocus`, `onBlur` and `onClickCapture`, all applied to the input, with one test per new prop.
- `SearchField` accepts no `className`, `style`, spread props or `onClear`, and its header comment describes the shared field.
- `assignRef` lives in a small shared module imported by `Selector` and `SearchField`, and nothing else in `Selector` changes.
- `SearchField.css.test.ts` checks the transparent pressed button, a disc inset of at least 9 px, `isolation` and `z-index`, and a bad sample fails; its header is up to date.
- `.search-field__clear` has its own pressed rules after the `--superficie` group, stays in the `user-select` list, and the comments in `app.css` describe the new arrangement.
- `web/e2e/pressed.spec.ts` types in Products search on the phone and holds × down with `whilePressed`, in light and dark.
- `docs/product/shared-controls.md` keeps "Encabezado de una Sheet" and its jobs untouched, and gains two jobs and the section `## Campo de búsqueda`, in Rioplatense Spanish.
- `docs/product/products-search.md` has the new prop list and clear button description.
- The web `typecheck`, `lint` and `test` pass locally, and `ci-ok` is green.

## Out of scope

- Moving any other screen to `SearchField`.
- Any change to `Selector` beyond sharing the ref-merging helper.
- Any change to user-facing text.
- Committing `docs/architecture/generated/**`, `docs/api/**` or `docs/architecture/decisiones.md`.

## Decisions

- The field's contract applies to every screen, and the phone decides any trade-off.
  - Reason: the request defines one field for the whole app, and Phone first is the owner's rule.
- The props only later screens use are a delivery condition proven by tests, not a user success criterion.
  - Reason: no seller can notice them until a later part uses them.
- `products-search.md` is updated wherever it describes Clear, its success criterion and metrics included.
  - Reason: updating only the prop list and the button's description would leave the file contradicting itself.
- The metrics of the search field live inside its own section of `shared-controls.md`.
  - Reason: the existing section must stay untouched, and the file has no metrics section.

## Risks

- Clearing moves focus to the input, so a held Enter on × could repeat there and reach a host; no host listens today, and later parts that pass `onKeyDown` must check it.
- The pressed case runs in a browser only in CI, so a visual failure can show up late.

## Screens

The screens come from the design stage.

## Slices

### search-field-contract

#### Acceptance criteria

- `SearchField` has the full contract, with one test per new prop and one without a placeholder.
- Clearing by tap or by Enter on × keeps focus in the input and does nothing else.
- The pressed cue stays inside the field in light and dark, covered by the style test and `pressed.spec.ts`.
- Products search does not change at rest, and `Selector` behaves as before.
- `shared-controls.md` and `products-search.md` describe the field as built.

#### Risks

- held-enter-repeat
- pressed-e2e-only-in-ci
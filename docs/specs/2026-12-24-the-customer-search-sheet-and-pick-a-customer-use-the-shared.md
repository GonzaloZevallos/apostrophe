---
status: draft
---
## Goal

A seller choosing the Customer a Sale belongs to can empty the search in one tap and keep typing, without deleting letter by letter or losing what they were doing. Both Sheets where that choice is made, the Customer search ("Choose a customer") in New sale and "Pick a customer" on a recorded Sale without a customer, use the app's shared `SearchField` instead of drawing their own input. It is judged on the phone.

## Acceptance criteria

- In both Sheets the search input is the shared `SearchField`, and neither Sheet has its own clear handler or CSS that selects the field.
- In both Sheets a clear button with the accessible name "Clear", taken from the Copy module, appears only when the field has text.
- In both Sheets, clearing by tap or by Enter on the button empties the field, leaves focus in it, keeps the Sheet open, picks nobody and submits nothing.
- An emptied field shows what an empty field shows today: the Recent customers in the Customer search, and the empty-search list in "Pick a customer".
- The Customer search field keeps the name "Search customers", no placeholder, its focus on opening, its return of focus and its description.
- Enter in the Customer search field never submits the Sale or picks a Customer.
- "Pick a customer" exposes a `searchbox` with its current name and keeps the placeholder "Phone or name".
- Typed text never goes to the console, storage or a URL.
- The space around each field is kept, on a wrapper the Sheet owns if the old label gave it.
- The `.campo--buscar`, `.campo--buscar__icono` and `.campo--buscar__input` rules are gone from `web/src/styles/app.css`, and nothing uses those classes.
- The two `VentaAsignarCliente` entries with target `textbox:Search` are gone from `autocomplete.json` and that field's two entries are gone from `contrast.json`. The screen's `touch-target` and `touch-action` entries stay, no list keeps a stale entry and no list grows.
- Each Sheet's existing test file covers clearing, and every unit test and e2e landmark that looked for the old `textbox` is migrated, including `customerSearchField` in `web/e2e/helpers/sale.ts` and the label "Search" in `web/e2e/sales.spec.ts`.
- `docs/product/customer-search.md` and `docs/product/shared-controls.md` describe the shared field in both Sheets, in Rioplatense Spanish.
- The web typecheck, lint and tests pass locally and `ci-ok` is green.

## Out of scope

- Matching, ordering, rows, "Create «query»", "No customer", loading states and the failure notice.
- Any change to `SearchField.tsx` or to a `.search-field*` rule. If something is missing there, work stops and it is reported.
- The Customer typeahead and every other search field.
- Dedicated polish for the computer.

## Decisions

- An emptied field shows exactly what an empty field shows today.
  - Reason: The job is to start the search again, and the lists themselves do not change.
- The look of the field follows `docs/product/shared-controls.md`, even where a drawing shows something else.
  - Reason: That definition already says it wins over a drawing, so no new owner decision is needed.
- The `textbox:Search customers` entry in `raw-control.json` is removed only if this change makes it stale.
  - Reason: The request does not name it, but offender lists fail on stale entries.
- `docs/product/shared-controls.md` is updated along with `docs/product/customer-search.md`.
  - Reason: It lists the screens that use the field, and that list would become wrong.
- The status paragraphs of `docs/product/customer-search.md` now say that New sale mounts the Sheet and the typeahead.
  - Reason: The router already mounts them, and the file said the opposite.

## Risks

- Other code may still use the `campo--buscar*` classes, so their use must be checked before the rules are deleted.
- The spacing around the field can shift if it came from the old label.
- Playwright runs only in CI, so a missed e2e landmark shows up only there.

## Screens

The screens come from the design stage.

## Slices

### shared-search-field-in-customer-sheets

#### Acceptance criteria

- Both Sheets use the shared `SearchField`, and clearing empties the field, keeps focus in it, keeps the Sheet open, picks nobody and submits nothing.
- Labels, placeholder, description, focus and matches stay as they are, Enter in the Customer search never submits the Sale, and "Pick a customer" exposes a `searchbox`.
- The old search styles and the stale offender entries are removed, and no offender list grows.
- Unit tests and e2e landmarks are migrated, both capability files are updated, and `ci-ok` is green.

#### Risks

- leftover-use-of-old-search-classes
- spacing-shift-around-the-field
- e2e-landmark-missed-until-ci
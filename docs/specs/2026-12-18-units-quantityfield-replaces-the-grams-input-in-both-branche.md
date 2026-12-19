---
status: draft
---
## Goal

The seller, working from the phone, records a Stock entry (Purchase, Harvest, Initial stock or Adjustment) by typing or stepping the quantity in the Product's own Unit. The figure is checked on the spot against that Unit, so the entry is right the first time and the Stock figure can be trusted. The shared Quantity field replaces both "Grams" inputs of the Stock entry form, which the Stock entry Sheet and the Onboarding opening-stock step both use. The form never assumes gram.

## Acceptance criteria

- Both branches of `StockEntryForm.tsx` show one quantity row: a `div.campo` whose caption sits in a separate `span.campo__rotulo`, around a `QuantityField` with `enterKeyHint="next"`. No `<label>` wraps the row.
- The caption is the Unit's plural ("Grams", "Kilograms", "Units"), or "Quantity" with no Unit. Clicking the caption leaves the typed figure unchanged.
- While the Product is pending or none is chosen, the field's accessible name is exactly "Quantity".
- `quantityUnitOf(...)` and `floorFor(origin)` are each computed once per render and passed to `useStockEntryQuantity`. The Unit never defaults to gram.
- Unit checks:
  - 2,5 is refused for `unit`;
  - 1,25 for `kilogram` is sent as "1.25";
  - a gram Product records the same quantity, figures and cost result as before.
- One Save after 2,5 shows exactly one refusal node, sends nothing and keeps the form. In edit mode, no confirmation opens.
- A quantity refusal never goes to `formError`. With no Product, a bad cost and 2,5 typed, Save shows one refusal in the slot, no `formError`, and sends nothing.
- No ready Unit:
  - while loading, the slot is empty and nothing is sent;
  - with no Unit or the Product not found, Save shows the generic refusal;
  - no request body is built without a ready Unit.
- Offline with Products held: nothing is sent, no refusal shows, and the form is busy. `aria-busy` is on `main` and on the form while loading, and on neither after.
- Floors and re-checks:
  - under Adjustment, − from empty gives -1;
  - a negative is refused outside Adjustment, and zero always;
  - an origin switch with -3 typed follows the new floor and clears `formError`;
  - a Product change re-checks the kept text, and typed text is never rewritten.
- Server refusals:
  - `quantity.too_many_decimals` and `stock.grams_invalid` show as the single slot refusal;
  - `quantity.too_many_decimals` invalidates the varieties, archived varieties and stock queries, and a refetch with a new Unit shows one refusal;
  - other codes keep `formError`.
- Enter in the quantity input never submits: after 50 in a Purchase it sends nothing and focuses Origin, or Total cost in the locked branch. Enter on a focused − or + steps.
- The cost line:
  - reads exactly "It comes to $ 8.500 per gram" for gram and "… per kilogram" for kilogram, and respects a 2-decimal Money format;
  - is absent for a tiny cost, a refused quantity, no Unit, no cost, or a quantity not above 0.
- The help line reads "It has {quantity} today" in the row's Unit. It is absent when the Units differ, for an unknown row Unit, or while stock is held after a Unit change, and it shows after.
- A 1,25 kg edit left unchanged and blurred is not dirty.
- Every 'Grams' locator in the unit, onboarding and e2e tests moves to the field's accessible name. e2e reaches the quantity only through `stockEntryQuantity(page, product)`, after the Product is chosen. 'Grams' never comes back, and the withdrawal form's 'Grams N' labels are untouched.
- `stockFormQuantity.test.ts` scans `StockEntryForm.tsx` and `onboarding/StockStep.tsx` with `ALLOWED_UNTIL` exactly `{ formatGrams }`. It refuses a `<label` around the row, `getByLabel('Grams')` in `web/e2e`, and 'Quantity of' outside `web/e2e/helpers`.
- `front-exclude.json` no longer lists any module this part wires.
- Copy is added only to the en sources.
- The PR shows the mobile e2e offender counts for the stock Sheet, before and after.
- web, vitest, docs, e2e-shard and e2e are green.

## Out of scope

- The delete confirmation of a Stock entry, which stays in grams until #1376.
- The order of the form's fields (a later part of GH-1649).
- Choosing a Unit on any screen (GH-390); Onboarding never asks for a Unit.
- The withdrawal form's "Grams N" labels.
- Rewriting the Stock entry text in `stock.md`; `quantity-field.md` records that its own text wins.
- Deleting `costPerGram`, `perGramPreview` or `GRAMS_INVALID`; the form only stops using them.

## Decisions

- Enter in the quantity figure moves focus (to Origin, or to Total cost in the locked branch) and never saves; Enter on − or + still presses them.
  - Reason: a save on a half-typed figure misstates Stock and the cost per unit, which is what the job prevents; the Sheet already has a fixed Save.
- For a gram Product the caption reads "Grams". "Quantity" shows only while there is no Unit yet.
  - Reason: the caption is the Unit's own plural, and gram is one Unit among seven (Assume nothing).
- No time target for recording a Stock entry is added in this part.
  - Reason: the BRIEF's under-a-minute target is for a sale, and a stock target would add scope nobody asked for.
- A visible difference from the approved drawing of the Stock entry Sheet or the Onboarding step goes to the owner. Until then the written Quantity field definition wins.
  - Reason: the drawing could not be checked, and a departure from an approved drawing is the owner's decision (Drawing as guide).
- `front-exclude.json` entries that earlier parts already removed are not added back. Only the entries still present for the modules this part wires are removed.
  - Reason: `quantity-field.md` records `QuantityField.tsx`, `stepQuantity.ts`, `useDeferredBlur.ts` and `quantityRefusal.ts` as already removed (D-62e6dc23).

## Risks

The approved drawing of the Stock entry Sheet and of the Onboarding step was not checked. The − / + row and Unit suffix may differ from it and need the owner's call.
A seller used to pressing Enter to save now needs one tap on Save.
Missing any 'Grams' locator in the unit or e2e suites turns the Gate red. Every locator must move in this same part (D-69509906).
`stock.md` still describes the Stock entry form in grams until a later docs task.

## Screens

The screens come from the design stage.

## Slices

### stock-entry-quantity-field

#### Acceptance criteria

- Both branches of the Stock entry form show the shared Quantity field in the Product's own Unit. Its caption is the Unit plural, or "Quantity" with no Unit, and it is never inside a label.
- One Save shows at most one message: a quantity refusal in the slot first, a cost error in `formError` only when the quantity passed. Nothing is sent without a ready Unit or with a refused quantity.
- Server quantity refusals go to the slot, and `quantity.too_many_decimals` refetches Products and Stock.
- Enter in the figure moves focus and never submits.
- The cost line and the help line are worded in the Product's Unit, and are identical for gram.
- Every 'Grams' locator is migrated, the architecture test is extended with `ALLOWED_UNTIL` exactly `{ formatGrams }`, and the wired modules leave `front-exclude.json`.
- The tests in `StockEntryForm.quantity.test.tsx` pass, and web, vitest, docs, e2e-shard and e2e are green.

#### Risks

- drawing-departure-unverified
- grams-locator-migration
- enter-no-longer-saves
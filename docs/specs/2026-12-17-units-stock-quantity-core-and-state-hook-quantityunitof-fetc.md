---
status: draft
---
## Goal

Part A of the Quantity field on the Stock entry form (GH-1647, part 1 of 3), for a seller recording stock coming in or a count for any Product, in that Product's own Unit. It delivers the logic, with its tests, that part B wires into the Stock entry form and the onboarding stock step. That logic is:

- a pure quantity core;
- a state hook;
- the fetch-status rules of `quantityUnitOf`;
- the Quantity field's accessible name when the Product name is empty;
- an architecture test that keeps gram-only helpers out.

No screen changes in this part.

## Acceptance criteria

- `web/src/screens/stockEntryQuantity.ts` is pure and has no React. It exports `seedText`, `refusalBeforeSave`, `wireQuantity`, `costHundredths`, `isQuantityDirty` and `quantityServerRefusal`. Each function takes the Unit (or null) and the floor as arguments and derives neither.
- Seeding 1.25 gives "1,25", and its wire value is "1.25". Seeding 1e21 or 1.234 gives ''.
- 2,5 is refused for `unit`. 1,25 is accepted for `kilogram`. For `gram`, 12,5 is accepted with wire value "12.5", and too many decimals are refused in `gram`'s own words.
- Zero is refused under every floor. A negative is accepted only under floor `none`.
- `wireQuantity` returns null when there is no Unit or when the text is refused.
- `quantityServerRefusal` maps `quantity.too_many_decimals` and `stock.grams_invalid` to the field's words for the Unit and floor, or to `GENERIC_REFUSAL` without a Unit. It returns null for other codes and never an API detail.
- `useStockEntryQuantity` shows `GENERIC_REFUSAL` only after `markChecked` with no Unit.
- The hook clears its server refusal on a text change and on a change of Unit.
- Dirty is false right after the seed.
- The hook computes neither the Unit nor the floor.
- `quantityUnitOf` gives:
  - notFound for a Product absent from a loaded list while the archived query is idle;
  - loading for a Product absent while the list is fetching;
  - ready once a refetch has the Product.
- `entryVarietyChoice` is unchanged.
- With an empty `productName`, `QuantityField` gives its input the accessible name "Quantity" whatever the Unit. Otherwise the accessible name is unchanged.
- `products:quantityField.nameWithoutProduct` = "Quantity" is added only to `en/products.json`. en-XA and the baseline come from their scripts.
- `web/src/architecture/stockFormQuantity.test.ts` refuses the listed gram-only helpers, `quantityUnitOf`, `useQuery` and `stockEntryChoice` in `onboarding/StockStep.tsx`.
- That test's `ALLOWED_UNTIL` is exactly `{ formatGrams: '#1376, delete confirmation' }`, guarded so it can only shrink.
- That test proves itself on one inline fixture it must refuse and one it must accept.
- `web/scripts/docs/front-exclude.json` lists `stockEntryQuantity.ts` and `useStockEntryQuantity.ts`.
- `docs/product/quantity-field.md` records the empty-name rule in Spanish.
- No `ts-ignore`, `any` or lint-disable is added. The web, vitest and docs CI jobs are green.

## Out of scope

- Wiring the field into `StockEntryForm.tsx` or `onboarding/StockStep.tsx` (part B).
- Scanning `StockEntryForm.tsx` in the architecture test (part B).
- The delete confirmation in grams (#1376).
- Any new glossary term or ADR.
- Any visible text change.
- Hand edits to en-XA or the baseline.

## Decisions

- The job applies to every Product, and a Product sold in grams gets no special case.
  - Reason: Criterion 4 (assume nothing) and the `Unit` rule say nothing defaults to gram.
- A fourth success criterion is added: a Product in grams is recorded exactly as well as before, and a `gram` test case proves it in this part.
  - Reason: The most common case must not get worse with Unit-aware logic, and no other test proved it before part B.
- The accessible name with an empty Product name is "Quantity", with no Unit word.
  - Reason: Before a Product is chosen there is no Unit to name, and inventing one would assume a Unit.
- `touches_ui` is false for this part.
  - Reason: No routed screen reaches the empty-name case until part B.

## Risks

- `quantityUnitOf` is shared, so changing its fetch-status contract could change what current callers see. Caller types change only as needed, and the existing tests must stay green.
- The unwired modules sit in `front-exclude.json` until part B removes them. If part B does not ship, they stay unused.

## Screens

none

## Slices

### stock-entry-quantity-core

#### Acceptance criteria

- `stockEntryQuantity.ts` and `useStockEntryQuantity.ts` exist with the functions and rules above, tested first. This includes the `gram` case, the unit/kilogram cases and the cases for each floor.
- `quantityUnitOf` honours `fetchStatus`: notFound when the Product is absent from settled lists with the archived query idle, loading while the list is fetching, and ready after a refetch.
- `QuantityField` names its input "Quantity" when `productName` is empty, from the new en key.
- `stockFormQuantity.test.ts` scans `onboarding/StockStep.tsx`. Its `ALLOWED_UNTIL` can only shrink, and it is self-proven on fixtures.
- `front-exclude.json` lists the two new modules, and `quantity-field.md` records the empty-name rule.
- Nothing is silenced, and the web, vitest and docs CI jobs are green.

#### Risks

- shared-quantity-unit-of-contract

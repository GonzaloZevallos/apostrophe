---
status: draft
---
## Goal

Add Unit-aware line-edit and step functions to `web/src/sales/saleLines.ts`, the one module that reads a New sale line's quantity. The quantity of a line is then read, refused and stepped in the Product's own Unit. It serves the seller who records a sale from the phone while handing over an order: a quantity the Unit doesn't allow is never saved. This part lays the foundation only. Nothing calls the functions in production yet, and the switch part of GH-1545 wires them in.

## Acceptance criteria

- `saleLines.ts` exports a branded `LineEdit` (`{ quantityText, gift, specialPrice }`) that only `lineEditOf` builds.
- `lineEditOf(buffer, unit | null, format)` returns `{ ok: true, edit }` or one refusal: `quantity` with the text from `lineQuantityOf`, `giftWithSpecial` or `specialZero`. The checks run in the order of today's `saleDraft.lineEditOf`, and `isSpecialPrice` is reused from `saleDraft`.
- `lineEditOf` refuses 2,5 for `unit` and accepts 1,25 for `kilogram`.
- A null Unit is refused with the `sales:newSale.lineProductGone` text, "This product is no longer available. Remove the line.", read with `instanceText`. It is never given a default Unit.
- `10000000000000` on `unit` is refused with `quantityRefusal({kind:'too_large'}, 'unit', 'positive')`. `lineQuantityOf` no longer has its own `MAX_QUANTITY_HUNDREDTHS` check, the set of accepted values is unchanged, and the constant's export stays.
- `lineEditChanged` counts a refused buffer as changed. It treats 1,5 to 1,50 on `kilogram` as unchanged, and any different text with a null Unit as changed.
- `lineStepOf('1', 'unit')` gives `{ up: '2', down: null }`. It gives both null for an empty text and for a null Unit, and it uses `stepQuantity(parse, 'positive')` with `formatQuantityFigure`.
- Two lines at `9999999999999,99` give an exact `bulkBasisOf` of 1999999999999998.
- The key `lineProductGone` is in the `en` and `en-XA` catalogs and in the baseline the Copy module requires for `sales` keys. It is not in `copy/refusalKeys.json` or in the `refusals` baselines.
- `copyLimits.test.ts` passes. If the sentence is over `REFUSAL_AIM`, it is listed in `LONG_REFUSALS` unshortened.
- Guard rule 6 allows `formatQuantityFigure` in `sales/saleLines.ts` and `sales/useNewSalePricing.ts`.
- Guard rule 7 fails any non-test file under `src/sales/` or `src/screens/ventas/` other than `sales/saleLines.ts` that names `parseQuantityInput` or `stepQuantity`. `src/test/` is exempt. A test proves that `screens/ventas/NuevaVentaProductos.tsx` calling `stepQuantity(` fails and that the same call in `sales/saleLines.ts` is clean.
- The doc comments call these the live versions and say the switch part deletes the two-argument `saleDraft.lineEditOf` and `saleDraft.lineEditChanged`.
- `NuevaVenta.tsx`, `pricing.ts` and every file under `web/src/mobile-standard/offenders` are unchanged, and New sale behaves as today.
- CI jobs `web` and `vitest` are green.

## Out of scope

- Wiring the functions into any screen or hook in production (the switch part).
- Deleting `saleDraft.lineEditOf`, `saleDraft.lineEditChanged`, `saleDraft.isQuantityHundredths` or the `MAX_QUANTITY_HUNDREDTHS` export.
- Any other unknown-Unit case or any other new text.
- Editing the live New sale rules in `sale-in-progress.md`.

## Decisions

- A null Unit on a line means its Product is no longer offered (archived or deleted), never a Product without a Unit.
  - Reason: every Product has a required Unit, and Assume nothing forbids guessing one.
- The `lineProductGone` sentence is kept as written. If it is over the aim, it goes to `LONG_REFUSALS`.
  - Reason: the owner chose the wording in the interview and asked that it not be shortened.
- Removing the `MAX_QUANTITY_HUNDREDTHS` check keeps the same accepted values. Only the size refusal's text changes, to "Enter a smaller quantity.".
  - Reason: the parse's 13-digit `too_large` covers the same limit, and one refusal source per line is invariant 7.
- `lineProductGone` is a `sales` copy key, never a backend refusal code.
  - Reason: `copy/refusalKeys.json` maps only backend codes and stops the app at load on any other entry.
- The definition goes in a new `docs/product/sale-lines.md`, and `sale-in-progress.md` is left for the switch part.
  - Reason: the live New sale still follows the old rules until the switch part replaces them.

## Risks

Removing the size check could change accepted values if the parse's `too_large` limit differed from `MAX_QUANTITY_HUNDREDTHS`. The `too_large` test and the exact `bulkBasisOf` test pin this.
Guard rule 7 could flag an existing file under `src/sales/` or `src/screens/ventas/` that already names `parseQuantityInput` or `stepQuantity`. Such a file must be moved behind `saleLines.ts`, never added to an exemption.

## Screens

none

## Slices

### sale-lines-unit-aware

#### Acceptance criteria

- `LineEdit`, `lineEditOf`, `lineEditChanged` and `lineStepOf` exist in `web/src/sales/saleLines.ts` with the behaviour and tests listed in the Spec's acceptance criteria.
- `lineQuantityOf` refuses a null Unit with `sales:newSale.lineProductGone` and no longer has its own `MAX_QUANTITY_HUNDREDTHS` check.
- Guard rules 6 and 7 and their test cases are in place, and `copyLimits.test.ts` passes.
- `NuevaVenta.tsx`, `pricing.ts` and the offender files are unchanged, and CI `web` and `vitest` are green.

#### Risks

- size-limit-parity
- guard-rule-7-existing-offender

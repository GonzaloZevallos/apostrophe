---
status: draft
---
## Goal

The Sale in progress in New sale keeps each line's quantity as the text the seller typed or stepped, in that Product's own Unit, instead of hundredths. The temporary conversion is deleted. The row's −/+ and the line detail read through `saleLines`. This is the first half of GH-1545 part 4 (GH-1549 part 1). It serves sellers recording an order in a few taps, so the figure they check is the figure that gets priced and saved. The New sale Sheet stays unmounted until GH-496.

## Acceptance criteria

- `DraftLine` is `{ productId, quantityText, quantityChecked, gift, specialPrice }`, and `draftLineOf(productId)` is its only builder. It seeds `'1'`, unchecked, with no Gift and no Special price.
- `productAdded` adds the seed line and does nothing when the Product is already on the sale. Adding it twice leaves `'1'` and one line.
- `quantityWritten` stores the text exactly (`'1,50'`, `'0,'`, empty) and clears checked. `saveAttempted` checks every line.
- `lineEdited` applies a `LineEdit` from `saleLines.lineEditOf`, sets checked, and keeps the Gift-with-Special-price and `isSpecialPrice` checks.
- These are gone from `saleDraft.ts`:
  - `stepUp`, `stepDown`, `raised`, `typedQuantity`, `isQuantityHundredths`, `MAX_WHOLE_DIGITS`;
  - the old `LineEdit`, `LineEditRefusal`, `lineEditOf` and `lineEditChanged`;
  - the `MAX_QUANTITY_HUNDREDTHS` re-export.
- `saleDraft.ts` imports exactly what the request lists, and nothing from format/quantity, copy/readers or domain/units.
- `useSaleDraft` exposes `writeQuantity`, `attemptSave` and `editLine`, and has no step or typed-quantity action. A test named 'the hook offers no step or typed-quantity action: the row steps through writeQuantity' checks this with `not.toHaveProperty`.
- `useNewSalePricing` has no `formatQuantityFigure`/`safeHundredths` conversion, and `readLinesOf` reads the DraftLines directly.
- In `saleLines.ts`:
  - `MAX_QUANTITY_HUNDREDTHS` and its import are deleted;
  - the unreachable narrow throws `quantityRefusal accepted a parse that is not a value`.
- In the phone row:
  - − is always rendered, disabled exactly when `lineStepOf` gives no `down`, and never removes a line;
  - + is hidden behind `nv-productos__paso-vacio` on an unpriced or refused line, and otherwise disabled exactly when there is no `up`;
  - the span prints `quantityText` as stored.
- `LineDetailSheet`:
  - takes `unit: Unit | null` with `inputModeFor(unit)`;
  - uses `saleLines.lineEditOf` and `saleLines.lineEditChanged`;
  - shows the refusal text `lineEditOf` gives;
  - keeps the live refusal and the disabled Done.
- `NewSaleSheetHost` passes the line's Unit from the products answer, or null, never a default.
- The row tests cover:
  - − disabled at 1;
  - + raises '1' to '2';
  - an unpriced line has no + and an enabled −;
  - a refused line has a disabled −, no + and its refusal line;
  - after + and a date change that drops the Product, the row has a disabled −, an empty + slot and prints '2'.
- The line detail tests cover:
  - 2,5 refused for `unit` and 1,25 accepted for `kilogram`;
  - 1,5 to 1,50 on `kilogram` brings no discard prompt;
  - Unit null shows `lineProductGone` and offers Remove line.
- `pricing.test.ts`, `saleLines.test.ts` and `productRows.test.ts` use `QUANTITY_CEILING_HUNDREDTHS - 1`. `productRows.test.ts` writes `'9999999999999,99'` through `quantityWritten`. `saleBody.test.ts` no longer uses stepUp or stepDown.
- Tests that raised a quantity with a repeated add use the row's + instead. Test support builds a `LineEdit` only through `lineEditOf`.
- `as PricedLine` and any `LineEdit` cast appear only in `saleLines.ts`.
- `readLinesOf(` is called outside tests only in `useNewSalePricing.ts` and `saleLines.ts`.
- `NuevaVenta.tsx`, `pricing.ts`, `Boton.tsx` and the mobile-standard offenders are unchanged.
- The web and vitest CI jobs are green.

## Out of scope

- Refusal timing and the Done button in the line detail, which belong to the second half of part 4.
- The line detail title's `noLongerAvailable` fallback in `NewSaleSheetHost.tsx`.
- Bringing `docs/product/sale-in-progress.md` into line with the text draft.
- The first reader of `quantityChecked`, and calling `attemptSave` from a screen (GH-496).
- Mounting the New sale Sheet on a route, or any Navigation change (GH-496).
- Any new copy, control or Unit case.

## Decisions

- In the success criteria, "a control that cannot step is shown disabled" yields to the existing noPlus rule, which keeps hiding + on an unpriced or refused line.
  - Reason: The request keeps the noPlus rule, and the owner accepted the empty + slot as a drawing departure (GH-1549, Decision 1).
- `touches_copy` is set, although no new sentence is added.
  - Reason: The line detail now shows the refusal from `lineQuantityOf` instead of the generic `lineQuantityInvalid`, so the text a seller reads changes.
- The Sale in progress glossary entry is updated to say a line keeps its quantity text as typed, and that adding a Product already on the sale does nothing.
  - Reason: The meaning of a line's quantity in the draft changed from a figure in hundredths to the seller's text.

## Risks

- Tests that raised a quantity by adding the same Product twice now fail silently if they are not rewritten to use the row's +.
- An e2e spec or helper that relied on a repeated add or on the old stepper would break. Under D-69509906 this task migrates it.
- Guard rule 6 still allows `formatQuantityFigure` in `useNewSalePricing.ts` after the conversion is gone, which leaves a looser guard than the definition intends.

## Screens

The New sale product row and line detail are touched. Their screens come from the design stage. The two drawing departures were accepted by the owner.

## Slices

### draft-holds-quantity-text

#### Acceptance criteria

- The Sale in progress stores `quantityText` exactly as typed or stepped, and the hundredths conversion and the old step and line-edit helpers in `saleDraft.ts` are deleted.
- The phone row steps through `writeQuantity` with `lineStepOf` in the Product's Unit. − is always shown, disabled when it cannot step, and never removes a line. + keeps the noPlus rule and is disabled when it cannot step.
- `LineDetailSheet` reads and compares through `saleLines` with the line's Unit or null, and shows the `lineQuantityOf` refusal.
- Every test the request lists is updated or added, and web and vitest are green.

#### Risks

- repeated-add-tests
- e2e-landmarks
- guard-rule-6-loose

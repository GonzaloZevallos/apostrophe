---
status: draft
---
## Goal

Products (the list) and a Product's page show the sold-out line in words that fit how the Product is measured. A gram Product keeps "No grams" / "No grams since dd/mm". Any other Unit reads "Out" / "Out since dd/mm". Thousands in a quantity are grouped by one rule for every Unit. This is groundwork for #1377 and for the Unit choice. Every existing Product is measured in grams, so today no seller sees a difference. Home keeps the gram wording until #1377.

## Acceptance criteria

- `web/src/format/quantity.parity.test.ts` proves that `formatQuantity(hundredthsOfWire(x)!, 'gram')` equals `formatGrams(x)`, with the non-breaking space normalized to a space, for 0, 0.5, 2.5, 3.5, 12, 999, 1000, 1200, 1250, 9999, 10000, 12000, 1234567, -0.5 and -1200.
- `withThousands` in `web/src/format/quantity.ts` writes the whole part with `Intl.NumberFormat('es-AR', {maximumFractionDigits: 0})`, and `format/quantity.test.ts` writes no figure with a thousands dot by hand.
- `quantityText(quantity, unit)` applies `hundredthsOfWire` and then `formatQuantity`, and throws `Error('quantity.unchecked')` on null.
- `soldOutWordingFor(unit)` gives "No grams" / "No grams since dd/mm" for gram and "Out" / "Out since dd/mm" for every other Unit, tested for gram, kilogram and unit, with and without a date (`stock/detail.switch.test.tsx`).
- `detailFor` takes the sold-out wording as its third parameter. The low-stock branch and `warningFor` are unchanged.
- `VarietyRows` and `ProductStateBlock` pass `soldOutWordingFor(row.unit)`. `ProductState.unit` is filled from the `/stock` row, or from the archived row on an Archived product's page.
- `InicioPanel` passes `HOME_SOLD_OUT_WORDING`, and `InicioPanel.test.tsx` still reads "No grams since dd/mm".
- "Out" and "Out since {date}" live in `web/src/copy/stock.ts`, with their SAMPLES entries and `en.baseline.json` lines.
- No code reads a missing Unit as gram: no `?? 'gram'`, and no fallback to `formatGrams` for a Product whose Unit the API sent.
- No render path under `web/src/screens` throws on a figure from the API. An unreadable quantity is refused in `web/src/api/stock.ts` as `UnreadableAnswer`.
- No file in `QUANTITY_FILES` imports `formatGrams` or `formatQuantity` from `format/money.ts`.
- A gram Business reads the same text and figures as before on Products, on a Product's page and on Home. No e2e locator is satisfied by putting an old text back.

## Out of scope

- Choosing a Unit from a screen (GH-390).
- A Unit per row on Home, and Home's own Unit-aware sold-out line (#1377).
- Changes to the low-stock line or the threshold warning.
- Any wording for other Units beyond "Out" / "Out since {date}".
- Quantity text for entries, withdrawals, the threshold or the summary line (#1376, #1377).

## Decisions

- An Archived product's read-only page also chooses the sold-out line by its Unit, read from the archived row.
  - Reason: The job covers "the page of a Product", and an Archived product's page shows the same state block.
- Home stays on the fixed gram pair (`HOME_SOLD_OUT_WORDING`) and calls this a known limit, not a fallback.
  - Reason: Home's stock line has no Unit per row until #1377, and settled the scope that way in the interview.
- "Out" / "Out since {date}" counts as the neutral copy for the sold-out line. It does not go back to the owner before building.
  - Reason: The human already chose this wording (decision B).

## Risks

A hidden e2e or unit test may still expect a figure with a thousands dot written by hand. The fix is to migrate it to the shared rule, never to put the old text back (D-69509906).
`Intl.NumberFormat('es-AR')` may differ across runtimes in the separator it uses. The parity test normalizes the non-breaking space and runs in the Gate's runtime.

## Screens

The screens come from the design stage. Gram screens do not change, and the non-gram wording is the human's decision B.

## Slices

### sold-out-line-by-unit

#### Acceptance criteria

- The parity test passes for every listed value, and thousands grouping is decided only in `withThousands`.
- `soldOutWordingFor` and `detailFor` give the gram pair for gram and "Out" / "Out since dd/mm" for kilogram and unit, with and without a date.
- Products and a Product's page (an Archived product's included) pass `soldOutWordingFor(unit)`. Home passes `HOME_SOLD_OUT_WORDING` and still reads "No grams since dd/mm".
- `copy/stock.ts` has `out` and `outSince`, with SAMPLES entries and baseline lines.
- There is no `?? 'gram'` and no render path that throws on an API figure, and gram screens are unchanged.

#### Risks

- hand-written-dotted-figures
- intl-separator-runtime

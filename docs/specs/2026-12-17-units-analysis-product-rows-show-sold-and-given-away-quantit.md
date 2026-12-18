---
status: draft
---
## Goal

Each Product row and card in Analysis shows its Sold and Given away quantities in that Product's own Unit, for example "1,25 kg", "5 u" or "300 g". This is for the small-business owner who reviews a week or a month from the phone. The card is the primary surface and the computer table only has to be correct. Analysis then agrees with Stock, Sales and the Catalog, and the seller never converts grams in their head. This finishes Assume nothing for Analysis (GH-1590 / #390).

## Acceptance criteria

- `web/src/api/soldReaders.ts` exports `readRowQuantity(wire): Hundredths`. It throws a plain `Error` with no data on anything that is not a number, is unreadable or is negative.
- The Product row view in `web/src/api/analysis.ts` is `{ quantity_sold: Hundredths, quantity_gifted: Hundredths, unit: Unit }`.
  - It is read through `readRowQuantity` and `readRowUnit`.
  - The type and every call site change in one commit.
- A Product row with an unknown Unit, or with a quantity that is unreadable or negative, makes the whole Analysis read fail. Analysis shows its generic error and never "You're offline". No screen catches that Error.
- The Product card (`analisisCards.ts`) and the Product row (`AnalisisTablas.tsx`) write Sold and Given away with the row's own Unit. With `analysisMixed`, the kilogram Product reads "1,25 kg" on the card and in the table.
- A Product with nothing sold or nothing given away shows zero in its own Unit ("0 kg", "0 u", "0 g"). It is never blank, never a bare "0", and never "0 g" for a Product in another Unit.
- For an all-gram Business, the rendered `textContent` of every Product card and row is byte-identical to today's (for example "1.250 g", with a plain space and no hard space).
- Each figure element keeps its existing figure class plus `nowrap`, and the separator is plain text.
- `analisisCards.ts` and `AnalisisTablas.tsx` import no `formatGrams` and hold no Unit abbreviation literal.
- `screens/analisisCards.ts` and `screens/AnalisisTablas.tsx` are in the `SOLD_SCREENS` list of `soldScreens.real.test.ts`, and that test passes. `soldScreens.ts` is not edited.
- `pendingReaders.ts` and `soldReaders.ts` import neither `./analysis` nor `./panel`, and no screen module imports either of them.
- Test data for a Sold list or `product_units` comes from `web/src/api/fixtures`, checked by `fixtureUnits.test.ts`. A refusal test mutates only one named field of a checked variant.
- `analysis.test.ts` covers the row refusals: unknown Unit, negative quantity and unreadable quantity.
- `analisisCards.test.ts` and `Analisis.test.tsx` cover:
  - the kilogram row;
  - the byte-identical gram rows;
  - the generic error for a bad row.
- Every per-Product Analysis assertion in `web/e2e` that expected grams is migrated, and no element is put back to satisfy a locator (D-69509906). The New sale hits are untouched.
- `docs/product/analysis.md` points its "Sold: formatGrams(quantity_sold)…", "Ceros… ('0 g')" and "Supuesto conocido" passages at `docs/product/sold-quantity.md`. It no longer says that the Product rows or their given-away quantity stay in grams.
- CI passes: ci-ok, vitest, e2e.

## Out of scope

- Period totals, the period-level Sold figure and its zero, which keep following `product_units` through `SoldQuantity`.
- The Margin, the Margin percentage, the cost and the "and … without cost" mark of a Product, and the Gift cost in money.
- Any use of `formatGrams` outside Analysis (#330, #318).
- Any server or API change, and any new Copy module key.
- Polish for the computer table.

## Decisions

- A Product row or card with nothing sold or given away shows zero in the row's own Unit ("0 kg", "0 u", "0 g"), never a bare "0".
  - Reason: the row always carries its own `unit`, so the zero follows the same rule as any other figure and nothing is inferred. That keeps the Unit glossary rule and invariant 6.
- The pending-cost mark on a Product's Margin is out of this part.
  - Reason: the glossary (Margin, Profit) and analysis.md already say it reads in the Product's Unit. A mark still in grams would be a separate defect with its own issue, not scope for this part.
- Gram-only text must stay byte-identical, with no hard space, even though the figures now come from `formatQuantity`.
  - Reason: success criterion 2 says character for character, and the existing `nowrap` already keeps a figure next to its Unit.
- analysis.md only gets pointer changes. The per-row definition lives in sold-quantity.md.
  - Reason: one place defines how a sold quantity is written, so the two docs cannot drift apart.

## Risks

`formatQuantity` writes a hard space between the figure and the Unit, but `formatGrams` writes a plain one. A direct call would silently change the gram text and break the byte-identical criterion.
The e2e suite may locate Product rows by gram text. Missing a migration would turn the Gate red, or tempt someone to put a hidden element back, which D-69509906 forbids.
This part is blocked by #1659, which provides `readRowUnit`. Starting before #1659 lands would leave the reader missing.

## Screens

The screens come from the design stage.

## Slices

### analysis-product-rows-in-own-unit

#### Acceptance criteria

- `readRowQuantity` exists in `soldReaders.ts`. The Product row view is `{quantity_sold, quantity_gifted, unit}`, read through `readRowQuantity` and `readRowUnit`, with every call site changed in one commit.
- An unknown Unit, a negative quantity or an unreadable quantity in a Product row fails the whole Analysis read with the generic error, never "You're offline".
- The kilogram row of `analysisMixed` reads "1,25 kg" on the card and in the table. Zero reads "0 kg" / "0 u" / "0 g" in the row's Unit.
- For all-gram Businesses, the Product card and row text is byte-identical to today's, with no hard space.
- `analisisCards.ts` and `AnalisisTablas.tsx` are on the `SOLD_SCREENS` list with no `formatGrams` import, and `soldScreens.real.test.ts` passes.
- Every per-Product Analysis e2e assertion that expected grams is migrated (D-69509906), and the analysis.md pointers are updated.
- ci-ok, vitest and e2e are green.

#### Risks

- hard-space-breaks-gram-bytes
- e2e-gram-locators
- blocked-by-1659
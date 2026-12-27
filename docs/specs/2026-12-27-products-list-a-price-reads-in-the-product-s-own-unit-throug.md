---
status: draft
---
## Goal

In the Products list, each price says which Unit it is for, in that Product's own Unit. A Product sold by unit reads "$ 1.000 x u" instead of "$ 1.000 x g". It is for the owner of a small business who checks or quotes a price from the phone, so they can quote it correctly without opening the Product or remembering how they sell it. The text comes from one shared writer that later work can reuse for other screens.

## Acceptance criteria

- In the Products list, a Product sold by unit with a price of 1.000 reads "$ 1.000 x u".
- A Product sold by gram reads "$ 1.000 x g", the same as before character for character.
- Products sold by kilogram, liter, milliliter, meter and centimeter read the amount followed by "x kg", "x l", "x ml", "x m" and "x cm".
- When the Product's Unit is missing or is not one of the seven, only the amount shows ("$ 1.000"), and `gram` is never assumed.
- The row's accessible name carries the same price text that is on screen.
- A Product with no price today still reads "No price: cannot be sold", and the row shows no Bulk price.
- `web/src/copy/readers/priceWithUnit.ts` exports `priceWithUnit(amount: string, unit: unknown, t: TFunction): string` and imports nothing from `api/*` or `screens/*`; its test covers the seven Units, `undefined`, `null` and an unknown string.
- The key `products:priceWithUnit` is the `amount` placeholder, then " x ", then the `unitAbbr` placeholder; `unitAbbr` is registered as `'name'` in `web/src/i18n/placeholders.ts` in alphabetical order, and the en-XA file and generated types come from the repo's scripts.
- `VarietyRows.tsx` no longer reads `COMMON_TEXT` and is removed from `web/src/copy/commonTextReaders/varieties.json`.
- `web/e2e/productUnitPrice.spec.ts`, at 390x844, creates a Product sold by unit with a price, opens Products and sees the exact text with "x u".
- Existing assertions on Products in `gram` pass unchanged; an assertion that expected "x g" from a Product not in `gram`, or a negative one on an old " x g" text that no longer means anything, is rewritten to the exact new text.
- `docs/product/product-unit.md` has the section "Cómo se escribe un precio con su Unit" once, with the requested table and a note that only the Products list follows it so far.
- `docs/product/varieties.md` describes the new price line of the Products row and does not suggest that the list row follows `common:pricePerGram`.
- `ci-ok` is green.

## Out of scope

- Every other place that shows a price or cost: the Product page's state block, Onboarding's saved price line, Today's prices, the notice before deleting a price and Stock entry costs.
- Adding a Unit to New sale or to the price history rows.
- Changing "See all", "All entries" or `STOCK_TEXT.costPerUnit`.
- Deleting `COMMON_TEXT.pricePerGram`, `COMMON_TEXT.perGram` or `common:pricePerGram`, or editing `web/src/copy/en.baseline.json`.
- Moving `catalogRow` to the shared writer: GH-846 part 2 does it before putting that row on screen.
- Separate work for the computer layout.

## Decisions

- The price uses the Product's own Unit, while the stock figure on the same row keeps the Unit of its Stock row.
  - Reason: the price belongs to the Product, and the stock figure already has its own rule, including the list's generic error for an unknown Unit in the Stock answer.
- The new documentation section says that only the Products list follows its table so far.
  - Reason: the table also covers screens that still write prices per gram, and without the note the page would claim behaviour the app lacks.
- The documentation says New sale shows the amount alone, and the older line saying it speaks of grams is removed.
  - Reason: the live New sale lines show only the amount; the per-gram line belongs to a screen that can no longer be reached.
- A test that creates a Product with the form's starting Unit and expects "x g" in the list moves to "x u".
  - Reason: the form starts on "Unit", so that test was asserting the error this task removes, not a gram Product.
- `catalogRow` is recorded as a follow-up for GH-846 and not changed here.
  - Reason: no screen uses it yet, so changing it would give the seller nothing now.

## Risks

- Until later work changes them, the Product page and Today's prices still say "x g" or "per gram" for a Product whose list row says "x u", so the two screens disagree.
- If GH-846 part 2 puts `catalogRow` on screen as it is, "x g" comes back for every Product in the phone's Catalog view.
- Existing end-to-end tests that create Products through the form may expect "x g" in the list and need the exact new text.

## Screens

The screens come from the design stage.

## Slices

### products-list-price-unit

#### Acceptance criteria

- The Products list shows "x u" for a unit Product, "x g" for a gram Product and the amount alone for an unknown Unit.
- The `priceWithUnit` test covers the seven Units, `undefined`, `null` and an unknown string.
- The phone end-to-end check creates a Product sold by unit with a price and reads the exact "x u" text in Products.
- `docs/product/product-unit.md` and `docs/product/varieties.md` describe the new price line in Spanish.
- `ci-ok` is green.

#### Risks

- none

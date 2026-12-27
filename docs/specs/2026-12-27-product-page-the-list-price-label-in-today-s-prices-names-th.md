---
status: draft
---
## Goal

On a Product's page, the List price label in the Today's prices card names the Unit that Product is sold by, instead of "Price per gram" for every Product. It is for the seller who opens the page on the phone to check today's price, so they can quote or confirm it without working out the Unit or being told the wrong one.

## Acceptance criteria

- The List price label reads "Price per unit", "Price per gram", "Price per kilo", "Price per liter", "Price per milliliter", "Price per meter" or "Price per centimeter" according to the Product's own Unit, on active and Archived product pages.
- With a missing or unknown Unit the label reads exactly "Price", with no fallback to gram.
- With the Product in `unit` and its stock row in `gram`, the rendered page reads "Price per unit", both active and archived.
- With an active Product in the unknown Unit `furlong` and its stock row in `gram`, the rendered page reads exactly "Price".
- For a Product sold by gram, the card reads exactly as before, and no expected text of an existing assertion about such a Product changes.
- For every Product, the List price value stays the amount alone, and the Bulk row, the price history rows and "No price for today." are unchanged.
- Only `web/src/copy/readers/priceWithUnit.ts` reads `products:todayPrices.listLabel` and `products:todayPrices.listLabelNoUnit`, or joins "per " to a Unit for a price; cost text is outside this rule.
- `priceWithUnit.test.ts` covers `listPriceLabel` for the seven Units and for `undefined`, `null` and an unknown Unit, and `todayPriceRows.test.ts` covers `unit`, `gram` and an unknown Unit with the Bulk row unchanged.
- `web/src/copy/en.baseline.json` is not edited and nothing is deleted from `web/src/copy/common.ts`.
- In `CONTEXT.md`, the List price entry has the new definition, its `_Avoid_` line and `_In the app_` exactly once, with "Price per gram" no longer its only on-screen text.
- `docs/product/product-unit.md` states the label rule and its only writer and no longer lists the label among the places still per gram; `docs/product/varieties.md` points to it without copying its table.
- `ci-ok` is green.

## Out of scope

- Setting a price, how prices are calculated, and changing a Product's Unit.
- The price in the state block, the delete-price notice and the Stock entry cost, which stay per gram until their own parts ship.
- Adding a Unit to the Bulk row or to the price history rows.
- `catalogRow`, which still writes "x g" and is not on any screen.

## Decisions

- `docs/product/product-unit.md` is part of this task, although the request's list of files in the diff leaves it out.
  - Reason: the request's own documentation section requires changing it, and it is the file that holds the rule for writing a price with its Unit.
- `docs/product/varieties.md` only points to `product-unit.md` for the label rule.
  - Reason: a second copy of the table could drift from the first.

## Risks

Until the state block's own part ships, the page of a Product not sold by gram can show "Price per unit" next to "x g". The request accepts this limit.

The page has both the Product's Unit and the stock row's Unit at hand. Passing the wrong one would go unnoticed whenever they match, so the rendered-page test uses different Units.

## Screens

The screens come from the design stage.

## Slices

### list-price-label-unit

#### Acceptance criteria

- The List price label in Today's prices names the Product's own Unit for each of the seven Units, on active and Archived product pages.
- A missing or unknown Unit gives exactly "Price", never gram.
- The label follows the Product's Unit even when its stock row carries a different one.
- A Product sold by gram, the List price value, the Bulk row and "No price for today." read as before.
- `CONTEXT.md`, `docs/product/product-unit.md` and `docs/product/varieties.md` describe the new label.
- `ci-ok` is green.

#### Risks

- none
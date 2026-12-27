---
status: draft
---
## Goal

A seller who checks what a Stock entry cost, or is about to delete a price, reads the amount in the Unit they sell that Product in. Today both texts say grams for every Product, although the amount is already per the Product's own Unit. This task changes only the wording of the notice before deleting a price and of the Stock entry cost in "Stock and entries" on the Product page.

## Acceptance criteria

- For a Product sold by `unit`, the notice before deleting a price reads "Back to $ 1.000 x u from 12/09", on the Product page and in its full price history.
- For a Stock entry of a Product sold by `unit`, the cost in "Stock and entries" reads "$ 5.000 per unit", on the active and the archived Product page.
- For each of the seven Units, the notice names the Unit by its abbreviation (u, g, kg, l, ml, m, cm) and the cost names it by its existing lowercase word, so `kilogram` reads "x kg" and "per kilo".
- For a `gram` Product both texts read as before, character for character: "Back to $ 1.000 x g from 12/09" and "$ 5.000 per gram". Existing gram assertions pass unchanged.
- With a missing or unknown Unit the texts are "Back to $ 1.000 from 12/09" and "$ 5.000", and gram is never assumed.
- The notice's "no price before" and "no price" answers do not change, and a Stock entry without a cost still shows no cost line.
- `returnNotice` and `savedCost` live in `web/src/copy/readers/priceWithUnit.ts`, with tests that cover all seven Units.
- Tests of `deleteNotice` and of the rendered `VarietyStockSection` cover `unit`, `gram` and an unknown Unit.
- `web/src/copy/locales/en/products.json` has the keys `returnsTo`, `returnsToNoUnit` and `costPerUnit`, and the `en-XA` file and the generated types are regenerated with the repo's scripts.
- `web/src/screens/varieties/holdersSwitch.test.tsx` asserts `products:returnsTo`.
- `docs/product/varieties.md` and `docs/product/product-unit.md` describe both texts in the Product's own Unit, in Spanish.
- `ci-ok` is green.

## Out of scope

- Any change to an amount, date, rounding or calculation, or to what deleting a price does.
- "See all" and "All entries" of Stock entries, which keep the slash form ("$ 5.000/u").
- A Unit on the price history rows.
- Other places that still write a price per gram: the state block, the Onboarding saved price and "Price per gram" in Today's prices.
- Deleting `COMMON_TEXT.returnsTo`, `common:returnsTo` or `VARIETIES_TEXT.elGramo`, which a later part removes.
- Editing `web/src/copy/en.baseline.json`.

## Decisions

- The notice uses the Product's Unit, and each Stock entry cost uses that movement's own Unit.
  - Reason: each text takes the Unit from the same source as the other figures in its row or list.
- `kilogram` reads "per kilo" in the Stock entry cost.
  - Reason: "kilo" is the word the app already uses for that Unit in its other texts.
- `docs/product/product-unit.md` is updated too, although the request's build list does not name it.
  - Reason: it says these two texts are still written per gram, and the request asks to update any page that describes the current behaviour.
- No drawing difference is raised to the owner.
  - Reason: no known drawing shows these texts for a non-gram Product, and gram Products do not change.

## Risks

The task is blocked by #2232, so building before it is merged could conflict in `priceWithUnit.ts`.
Other parts of GH-2209 may edit the same passages of `product-unit.md`, so a later merge must keep both edits.

## Screens

The screens come from the design stage.

## Slices

### delete-notice-and-saved-cost-unit

#### Acceptance criteria

- The notice before deleting a price and the Stock entry cost in "Stock and entries" name the Product's own Unit, for all seven Units.
- Gram Products read exactly as before, and a missing or unknown Unit shows the amount with no Unit.
- The tests named in the request pass, both product pages are updated in Spanish, and `ci-ok` is green.

#### Risks

- none
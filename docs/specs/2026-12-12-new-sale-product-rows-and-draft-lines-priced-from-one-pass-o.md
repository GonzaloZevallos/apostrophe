---
status: draft
---
## Goal

The New sale Product list, its line detail and the computer Product results table price every row and every draft line with one Bulk basis computed from the whole Sale, once per pricing pass (ADR 20261208). This is for the small-business owner building a Sale on the phone. Every Product row and line then shows the price per unit the Sale will be saved at, so the seller never adds a Product just to check whether the Bulk price applies, and never does the sum in their head. The change is front-only and adds no control, text or Unit label. None of these screens is mounted on a route yet.

## Acceptance criteria

- `web/src/sales/pricing.ts` has one private candidate filter, used by both `priceLines` and `rowPrices`. The filter gives null for a line with:
  - no product;
  - a quantity not above 0;
  - an invalid special;
  - a gift with an amount;
  - no quote and no gift or special.
- `priceLines` and `rowPrices` each build one `Map<productId, Variety>` per call, and `pricing.ts` contains no `products.find`.
- `rowPrices` takes `{ lines, productIds, products, customerTypeId, pricingSettings }`, returns `Map<number, LinePricing | null>` and computes `bulkBasis(candidates)` once, outside any loop.
- `rowPrices` treats each `productId` by case:
  - **Not in the draft:** priced by exactly one `priceLine` call, with gift false, special null and quantity `LINE_STEP_HUNDREDTHS`. Its `bulkBasisHundredths` is basis + `LINE_STEP_HUNDREDTHS` when its quote has a bulk price, and basis otherwise.
  - **In the draft:** absent from the map.
  - **Unknown product:** null.
- No row triggers its own `priceSale` or `priceLines` pass.
- `pricedLineOf` in `newSalePricing.ts` takes `{ lines, lineId, products, customerTypeId, pricingSettings }`. It returns that line's pricing from one `priceLines` pass over the whole draft, and throws when the answer is missing.
- `pricedRows` in `productRows.ts`:
  - makes one `priceLines` pass over the draft and builds a `Map<lineId, pricing>`, where a line id is its product id as text;
  - makes one `rowPrices` call for the remaining Products;
  - no longer calls the `productAdded` reducer per row.

  A row in the Sale shows its line's price, and a half-typed line gives No price.
- In `NuevaVentaProductos.tsx`:
  - both `rowPrices` calls pass the draft lines;
  - the caller-side `inSale` filter is gone;
  - the memos depend on the lines.
- `web/src/sales/pricing-matrix.json` has a top-level `rows` key with four cases:
  - a row that reaches the minimum only through the draft;
  - a Product with no bulk price;
  - the bulk switch off;
  - a type price.

  Each case has `frontOnly: true`, a non-empty reason, draft lines, quotes, settings, `customerIsVip`, product, and `expect` (`{rule, pricePerGram}` or null).
- `pricing.test.ts` checks each `rows` case through `rowPrices`. It also checks that a full `priceLines` pass over the draft plus one step of that Product gives the same price.
- One test prices 50 rows over one draft and checks them against that same equivalence.
- In `tests/sales/test_pricing_matrix.py`, `KNOWN_KEYS` includes `rows`, and a check asserts that every `rows` case is `frontOnly` with a reason. No runner reads `rows`.
- `productRows.test.ts` checks that a row in the Sale equals its line, and that a half-typed line gives No price.
- `newSalePricing.test.ts` checks that two lines reaching the minimum together are both bulk.
- The `NuevaVentaProductos` component test for the 'bulk a 10' row is kept and made draft-aware.
- The existing `ProductResultsTable` tests pass, and the table calls no pricing function outside `pricedRows`.
- No Copy module key is added or changed, and no Unit label is added.
- `docs/product/sale-in-progress.md` is updated in place:
  - Estados de la lista;
  - the Filas bullets (a row not in the Sale uses the Sale's basis plus one step; a row in the Sale shows its line's price; they differ only by a Customer-type price or the extra step; no Unit label);
  - Detalle de línea (priced with the whole Sale);
  - the computer table's pricing line.
- The Gate passes for vitest and pytest, with tsc strict and oxlint clean.

## Out of scope

- Any route, navigation entry or screen that mounts the New sale list, the line detail or the computer table (the GH-496 flip).
- Any new control, text, notice or Unit label, including a message when a row gains or loses the Bulk price.
- A per-Unit step in `rowPrices`. The fixed step is the ADR's Unit limit, which #390 takes up.
- Any change to server-side pricing, and re-pricing Sales already saved.
- Parts 2 and 3 of GH-1330.

## Decisions

- A row for a Product already in the Sale shows its line's own price: a Gift line shows $0 with the gift rule, and a Special price line shows the price from the typed total. Each keeps the label it already has.
  - Reason: the job is to show the price the Sale will be saved at, and each Sale line has exactly one Pricing rule. This keeps the row, the line and the line detail from ever disagreeing.
- A line with an empty or 0 quantity, or an invalid Special price, shows No price on its own row and adds nothing to the Bulk basis, with no message.
  - Reason: this is the same rule the Sale is saved by (the Bulk basis definition and ADR 20261208). The draft reducer already rejects such input, so the rule is defensive and never promises a Bulk price the saved Sale would not give.
- The documentation says "precio por unidad" and never "por gramo". The code field `pricePerGram` stays.
  - Reason: Assume nothing (criterion 4) forbids hard-coding one business's unit.
- The computer Product results table is part of this change.
  - Reason: its only price source is `pricedRows`, so it gets the Sale-wide basis automatically, and its definition has to stop describing per-row reducer calls.
- `touches_ui` and `touches_copy` are both false.
  - Reason: no route mounts these screens, and only which existing price a row shows changes, with no layout, control or text change.

## Risks

- Money rounding: the basis is exact, in hundredths and never rounded. If row price and saved price diverged, the seller would be shown one price and charged another. The matrix and the 50-row equivalence tests guard this.
- The 'bulk a 10' component test and the `ProductResultsTable` tests may need draft-aware fixtures. An edited assertion must keep its intent.
- The check against the approved drawing was not run. It stays unverified until the flip, not recorded as a match.

## Screens

none

## Slices

### draft-aware-row-pricing

#### Acceptance criteria

- `priceLines` and `rowPrices` share one private candidate filter, build one Product map per call, and `pricing.ts` has no `products.find`.
- `rowPrices` computes the Bulk basis once and prices each Product not in the draft as one extra step on that basis. The step is added only when the Product has a bulk price. Draft Products are absent from the map, and an unknown Product gives null.
- `pricedLineOf` prices a line from one `priceLines` pass over the whole draft and throws on a missing answer.
- `pricedRows` makes one `priceLines` pass and one `rowPrices` call, with no per-row reducer call. A row in the Sale equals its line, and a half-typed line gives No price.
- Both `rowPrices` calls in `NuevaVentaProductos.tsx` pass the draft lines, without the caller-side `inSale` filter, and the memos depend on the lines.
- `pricing-matrix.json` has the `rows` key with the four `frontOnly` cases. `pricing.test.ts` checks each case and the 50-row equivalence against a full `priceLines` pass plus one step, and `test_pricing_matrix.py` knows `rows` and checks `frontOnly` with a reason.
- The `newSalePricing`, `productRows` and draft-aware 'bulk a 10' tests pass. The `ProductResultsTable` tests pass, and no Copy module key changes.
- `docs/product/sale-in-progress.md` reflects the Sale-wide basis in Estados de la lista, Filas, Detalle de línea and the computer table's pricing line.

#### Risks

- money-rounding-divergence
- fixture-rewrite-loses-intent

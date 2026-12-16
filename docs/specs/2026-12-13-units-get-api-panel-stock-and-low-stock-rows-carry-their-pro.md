---
status: draft
---
## Goal

`GET /api/panel` gains the field `unit` on each `stock[]` row and each `today.low_stock.rows[]` row. It is the current Unit of that row's Product. The change only adds fields: nothing on screen changes, and `GET /api/analysis` keeps exactly its current response. The Panel becomes the last stock read to carry the Unit, so the Home screen that will show "1,25 kg" or "3 u" instead of assumed grams (#1377) can be built. This is part 2 of 2 of GH-1470, after #1481.

## Acceptance criteria

- Take a business with Products in gram, kilogram and unit, one of them low. `GET /api/panel` returns the correct `unit` on each stock row and each low-stock row.
- An Archived product listed in the Panel stock rows carries its own current Unit.
- For a gram business, the Panel body equals the previous body plus the `unit` keys, and nothing else.
- `GET /api/analysis` stock rows have exactly {product_id, quantity, status, sold_out_since, threshold, days_left, name}.
- `read_panel` calls `units_for` exactly once per request, with the deduplicated union of the stock-row ids and `buckets.gifted_product_ids()`. Use-case tests with a fake `ProductUnits` cover a stock-only, a gifted-only, and a both-stocked-and-gifted Product.
- The same `units` mapping is passed to `totals_between` and stored in a new `units` field of the frozen `Panel`.
- If the fake `ProductUnits` omits a stock-row id that has no Gift, the read raises `UnitMissing`. Nothing defaults to gram.
- `PanelOut.of` is the only place that indexes `panel.units[...]`, with plain indexing and never with `.get` and a default.
- The previous row class is renamed `AnalysisProductOut`, with its fields and `of_row(row)` unchanged, and `AnalysisOut.stock` is `list[AnalysisProductOut]`.
- `PanelProductOut(AnalysisProductOut)` adds `unit`, with `of_row(row, unit)`.
- `LowStockRowOut` gains `unit`, with `of(row, unit)`.
- `LowStockOut.of(low, units)` and `TodayOut.of(figures, units)` pass the Unit down.
- The `/analysis` statement-count test keeps `one_gift == without_gifts + 1` and `many_gifts == one_gift`.
- The `/panel` statement-count test asserts `one_gift == without_gifts` and `many_gifts == one_gift`, with a comment saying why the Panel's count moved.
- A `/panel` business with no Products makes no units query.
- The regenerated `tests/fixtures/openapi_snapshot.json` and `web/src/api/contract.json` differ only by `unit` on the Panel row schemas, the new `AnalysisProductOut` component, and `AnalysisOut.stock` referring to it.
- `web/src/api/fixtures/panel.json` has `"unit": "gram"` on each stock row and each low-stock row.
- `web/src/api/panel.ts` has `unit?: Unit` on both row types, and nothing reads it.
- Existing Panel tests that compare whole rows are updated.
- `docs/product/quantity.md` describes the Panel's single Unit read in Spanish: the Products of the stock and low-stock rows plus the Products with Gifts, with `/analysis` staying gifted-only.
- No copy key is added, and `VarietyRows.tsx` is not edited.
- Nothing under `docs/api/**` or `docs/architecture/generated/**` is committed.
- `ci-ok` is green, the whole e2e suite included.

## Out of scope

- Showing the Unit on any screen, including Home's stock and low-stock lines (#1377).
- Any new or changed copy key.
- Any change to `GET /api/analysis` or to `analyse`.
- Letting a business choose or change a Product's Unit.
- The gifted quantity per Unit in the API (#1438).

## Decisions

- `unit` on Panel rows is the Product's current Unit, not a Unit stored with any record.
  - Reason: this matches the stock contract (GH-390 part 9) and Sale lines (part 10), so every read shows a Product's quantities in the same Unit.
- Archived products listed in Panel stock rows get their Unit from the same single read.
  - Reason: `units_of` already includes Archived products, and a listed row without a Unit would end in a 500.
- `unit` stays optional in `web/src/api/panel.ts` until #1377 uses it.
  - Reason: this follows the pattern of part 9, where each screen part removes the `?` from the field it starts using.

## Risks

A listed Product whose Unit cannot be read makes `GET /api/panel` answer 500 through `UnitMissing`. The rows and the Unit read come from the same table for the same business, so this should not happen, and the 500 is the accepted, documented behaviour.
`/panel` now always runs one Unit query when the business has listed Products, even without Gifts. Its bound list grows with the number of listed and gifted Products, far under SQLite's cap of 32,766 bound variables.
The `web/src/api` change selects the whole e2e suite, so a flaky e2e can delay the merge.

## Screens

none

## Slices

### panel-rows-carry-unit

#### Acceptance criteria

- Every `stock[]` row and every `today.low_stock.rows[]` row of `GET /api/panel` carries the correct current `unit` of its Product, for gram, kilogram and unit Products, Archived ones included.
- A gram business's Panel equals the previous one plus the `unit` keys.
- `GET /api/analysis` is unchanged.
- `read_panel` makes exactly one `units_for` call with the deduplicated union of stock-row and gifted ids.
- A missing Unit raises `UnitMissing` and is never defaulted.
- The `/analysis` statement-count test keeps `one_gift == without_gifts + 1` and `many_gifts == one_gift`.
- The `/panel` statement-count test asserts `one_gift == without_gifts` and `many_gifts == one_gift`, and a business with no Products makes no units query.
- The OpenAPI snapshot and `contract.json` diff is limited to `unit` on the Panel row schemas, the `AnalysisProductOut` component, and `AnalysisOut.stock` referring to it.
- `panel.json` rows carry `"unit": "gram"`, and `panel.ts` row types have `unit?: Unit`.
- `docs/product/quantity.md` is updated in Spanish.
- `ci-ok` is green, the whole e2e suite included.

#### Risks

- panel-500-on-missing-unit
- extra-units-query-per-panel-request
- full-e2e-selection
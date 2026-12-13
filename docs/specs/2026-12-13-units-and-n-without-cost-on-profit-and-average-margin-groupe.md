---
status: draft
---
## Goal

Every "and N … without cost" mark that sums pending quantities across Products becomes a list with one quantity per Unit and never adds two Units. These are the marks on Profit, Average margin, Cost of goods sold, Stock shortfall and each Withdrawal reason line in Analysis, and the Panel's `month_profit`. A Product's own pending quantity stays a scalar and carries its `unit`. This is groundwork for sellers who will sell in more than one Unit (Assume nothing). A gram-only business sees exactly what it sees today.

## Acceptance criteria

- In `GET /analysis`, the Profit, the Average margin, the Cost of goods sold, the Stock shortfall and each Withdrawal reason line carry `pending_quantity_by_unit: [{unit, quantity}]` built with `QuantityByUnit` through the results unit port, and none of them carries `pending_quantity`.
- `/panel` `month_profit` is `{amount, pending_quantity_by_unit}`. It has 0 differences with the Month row of `/analysis`, and with nothing recorded it is `{amount: 0, pending_quantity_by_unit: []}`. Any other quantity in `/panel` that sums pending quantities across Products follows the same rule.
- In a mixed business, each list has one entry per Unit with a quantity above 0. No entry adds two Units, and no Unit at 0 is listed. With nothing pending the list is empty and no mark is shown.
- A Product's own pending quantity (its Margin and its Cost of goods sold in the month table) is a single number with its `unit`. It renders with `formatQuantity(h, unit)`, using that Unit's abbreviation and decimals.
- Marks that sum across Products render with `formatQuantityByUnit`. An all-pending cost figure shows only its quantities per Unit, never "$ 0". The abbreviation comes from the Copy module key for each Unit, never from a literal.
- A gram-only business reads exactly as today: the 4 g / 2 g / 1 g example week, the Margin matrix and Home's fixed note "includes pending cost" pass with unchanged text assertions.
- On the phone the mark stays on the line below its figure, never cut or shortened, with every Unit's quantity whole and no More info.
- Results domain and TestClient tests cover a mixed business. Testing Library covers the marks. The OpenAPI snapshot, pins and fixtures are regenerated, the PR carries a `Breaking-API:` line, and no assertion reads the old field (D-69509906).
- The glossary (Profit, Margin, Average margin), analysis.md and results.md describe the mark grouped by Unit.

## Out of scope

- Letting a seller choose a Unit.
- New wording for the marks.
- Quantity sold, quantity given away (You gave away), What you have left, `low_stock`, Days left and money figures by Unit.
- Home's fixed note "includes pending cost", which stays without quantities.
- Showing `month_profit` on a screen.

## Decisions

- The Cost of goods sold, Stock shortfall and Withdrawal reason line marks are converted in this part, although the request did not name them.
  - Reason: the GH-390 plan assigns them to no other part. Invariant 3 covers every sum across Products, and leaving them scalar would contradict the Profit mark next to them.
- `month_profit` changes together with the Month row of Analysis.
  - Reason: the two must never disagree, and both are sums across Products.
- Only Units with a pending quantity above 0 appear, and an empty list means no mark.
  - Reason: a pending cost is never shown as $0 or as zero of a Unit.
- `pending_quantity` is replaced outright, with no period where both fields exist.
  - Reason: the app's own front, changed in the same part, is the only client, and a stale scalar could disagree with the list.
- On the phone the mark wraps below its figure and is never shortened.
  - Reason: analysis.md already puts the mark on the line below its figure and never cuts it. The written definition wins over the drawing, and every Unit has to stay readable.

## Risks

Removing `pending_quantity` breaks every test, fixture and pin that reads it; they have to be migrated in the same change.
A test that compares text could pass with a different order of Units if `QuantityByUnit` does not guarantee a stable order.

## Screens

The screens come from the design stage.

## Slices

### pending-by-unit

#### Acceptance criteria

- `/analysis` and `/panel` carry `pending_quantity_by_unit` on every figure that sums across Products, with no `pending_quantity` next to it. A Product's own mark is a scalar with `unit`.
- In a mixed business, no list adds two Units or lists a Unit at 0. `month_profit` has 0 differences with the Month row.
- The marks render with `formatQuantityByUnit` and `formatQuantity(h, unit)`. A gram-only business reads exactly as today.
- The OpenAPI snapshot, pins and fixtures are regenerated, the PR carries a `Breaking-API:` line, and the glossary, analysis.md and results.md are updated.

#### Risks

- wire-field-removal
- unit-order-stability
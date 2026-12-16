---
status: draft
---
## Goal

Profit, Average margin and every cost line that adds up many Products will send their pending amount as a list with one entry per Unit (`pending_quantity_by_unit: [{unit, quantity}]`) instead of a single `pending_quantity`, which today adds quantities from different Units. A Product's own Margin and Cost keep one pending number and gain the Product's `unit` beside it. Both bridges that hid the sum are deleted: `app/results/adapters/legacy_total.py` and the front's `legacyPendingByUnit`. This serves the owner of a business that sells by more than one Unit: they need to know how far to trust a figure and which purchase is still missing, and the data will now say it directly. Nothing on screen changes.

## Acceptance criteria

- On a purpose-built business with Products in grams and in units, `/api/analysis` returns one pending entry per Unit, and never the sum of two Units, for Profit (rows and since the First record), Average margin, the Cost of goods sold and Stock shortfall row cost lines, and each Withdrawal reason line.
- On the same business, `/api/panel` returns one pending entry per Unit for each Withdrawal reason line (Today, Week, Month) and for `today.month_profit`, which has the shape `{amount, pending_quantity_by_unit}`.
- A Product row's own `cost` and `margin` in `/api/analysis` carry a single `pending_quantity` and the Product's `unit`.
- With nothing pending, each list is `[]`: never missing and never an entry with quantity 0. A month with nothing recorded gives `month_profit` as `{amount: 0, pending_quantity_by_unit: []}`.
- A gram-only business reads the same figures as before, with one `{unit: "gram", quantity}` entry wherever something is pending. Home and Analysis show the same "and N g without cost" marks and no mark when nothing is pending.
- Entries follow the order `QuantityByUnit` gives, and two consecutive reads return the same order.
- On the front, a pending entry that is unreadable, below 0, or in a Unit outside the seven fails the whole read of Analysis or Home with the existing generic error, never the Offline notice, "$ 0" or a half mark. A bad `unit` beside a Product's Margin or Cost does the same.
- A repository search finds neither `legacy_total` nor `legacyPendingByUnit`, and the OpenAPI snapshot declares `pending_quantity` on no figure that adds up Products.
- `LineCostOut`, `GiftCostOut`, `AnalysisGiftCostOut` and the Panel's `shortfall` and `cost_of_goods` keep their current shape.
- The pins, the OpenAPI snapshot, `web/src/api/fixtures/*.json` (still gram-only) and `scripts/design/capture_muestra.py` carry the new shape. The sample business and the Screen images don't change, and `web/e2e/analysis.spec.ts` passes unedited.
- The PR carries a `Breaking-API:` line and the `docs` API-change check passes.
- `docs/product/analysis.md` and `docs/product/results.md` describe the new wire shape, and neither mentions `legacyPendingByUnit` or `month_profit.pending_quantity` as current.

## Out of scope

- Adding `unit` to a Sale line's cost (`LineCostOut`).
- Changing the Gift cost's shape, or giving a pending quantity to any figure that doesn't send one today.
- Any text change on Home or Analysis. Moving Home off grams in what it shows is #1377.
- A Product in another Unit in the sample business, and any change to Screen images or Design captures.
- Sold and gifted quantities by Unit.
- A period where the old and new shapes both exist, or a deprecation notice.

## Decisions

- `RowCostOut` (the Cost of goods sold and Stock shortfall lines of an Analysis row) moves to the list. It does not keep a scalar with `unit`.
  - Reason: that line adds up many Products. The interview decided that Cost of goods sold and Stock shortfall move to the list, and invariant 3 forbids a cross-Unit sum on the wire.
- `today.month_profit` on `/panel` switches to `{amount, pending_quantity_by_unit}`.
  - Reason: it is the Profit of the month and goes through `legacy_total`, so the rule "everything through the bridge moves" covers it.
- Gift cost keeps its current shape on both routes.
  - Reason: it never went through `legacy_total`. On `/analysis` it already carries a list by Unit, and on `/panel` it carries no quantity, so nothing has to move.
- Average margin and a Product's Margin stop sharing one wire shape. The Tech Lead chooses how.
  - Reason: Average margin spans Units and needs a list, while a Product's Margin sits in one Unit and keeps a scalar with `unit`.
- Fixtures change only their shape and stay gram-only. The mixed case is proven by TestClient.
  - Reason: the sample business and Screen images must not move, and the interview settled that only a purpose-built mixed business proves the mixed case.

## Risks

Front lock tests (`pendingMarkBuilder.test.ts`) match on field names, so renaming the wire field could let a screen read the raw list unless the lock's rule follows it.
`docs/product/results.md` describes `month_profit.pending_quantity` and the Panel's `legacyPendingByUnit`, so it goes stale unless the same diff updates it.

## Screens

none

## Slices

### pending-by-unit-wire

#### Acceptance criteria

- Every figure that went through `legacy_total` sends `pending_quantity_by_unit`. A Product's own Margin and Cost send a scalar plus `unit`. A mixed business reads one entry per Unit, and a gram business reads as today.
- Nothing pending is `[]`, entries follow the `QuantityByUnit` order, and one bad entry or bad `unit` fails the whole front read with the generic error.
- `legacy_total.py` and `legacyPendingByUnit` are gone. The pins, the OpenAPI snapshot, the fixtures and `capture_muestra.py` follow, the e2e passes unedited, and the PR declares `Breaking-API:`.

#### Risks

- lock-test-follows-field-rename
- results-doc-goes-stale
---
status: draft
---
## Goal
This task adds Units to the quantities in the `/panel` (Home) and `/analysis` API responses. It is for the later parts of GH-1590, and through them for any seller whose Products are measured in different Units. A period's quantity sold arrives as one entry per Unit (`quantity_sold_by_unit`), and both responses list the Units of the Business's Products (`product_units`). Every Product row carries its own `unit`. The change only adds fields: no screen changes, and a Business that sells only in grams sees exactly what it sees today.

## Acceptance criteria
- `/panel` `periods.today`, `periods.week` and `periods.month` each carry `quantity_sold_by_unit`, a list of `{unit, quantity}`.
- `/analysis` carries `quantity_sold_by_unit` on every week row, every month row and the month header.
- `quantity_sold_by_unit` is mapped from the domain `QuantityByUnit` built only from `Buckets.sold_by_day`. It is in enum order, never sums two Units, is never built from per-Product rows, and is `[]` when nothing sold.
- A mixed-Unit Business gets one entry per Unit, in enum order, never summed.
- An all-gram Business gets a single `gram` entry whose quantity equals the period's `quantity_sold`.
- The panel and analysis outputs carry a top-level `product_units`. It is a straight copy of the tuple the use cases return, Archived products included, neither sorted nor de-duplicated by the adapter.
- Empty periods:
  - with every Product in kilograms, `quantity_sold_by_unit` is `[]` and `product_units` is `["kilogram"]`;
  - with grams plus an Archived Product that is the only one in kilograms, `product_units` is `["gram","kilogram"]`;
  - with no Products, `product_units` is `[]`.
- `ProductRowOut` carries `unit`, read from `VarietyRow.cost.unit`. A per-Product row in kilograms carries `unit: "kilogram"`.
- An archived, gifted-only Product in kilograms has its `/analysis` row with `unit: "kilogram"`, and the period's `quantity_sold_by_unit` has no kilogram entry.
- `quantity_sold`, `quantity_gifted` and the row `quantity` are still present with unchanged values.
- `units_for` and the ids it is called with are unchanged, and `PANEL_STATEMENTS` does not change. A missing Unit still fails the whole read with `UnitMissing` (500).
- No Unit of another Business appears in either response.
- Updated files:
  - `tests/fixtures/openapi_snapshot.json`, regenerated with its tooling;
  - `tests/results/pins/panel.json` and `analysis.json`;
  - `tests/test_business_isolation.py`, if it pins response keys;
  - `web/src/api/fixtures/panel.json`, `analysis.json` and `analysis-empty.json`, which carry the new keys so `fixtureContract.test.ts` passes.
- The new cases are covered by HTTP tests using `TestClient` with the `client` fixture, with each Unit set through the product API while the Product has no history. pytest and vitest pass (`ci-ok`).
- Nothing under `docs/api/**` is committed, and the PR carries no `Breaking-API:` line.

## Out of scope
- Any screen change in Home or Analysis. The later parts of GH-1590 do that, and #1377 does it for Home.
- Removing or renaming any existing field.
- A per-Unit gifted quantity in the API.
- Choosing a Unit in a screen, or changing how a Unit is validated.
- Changing `units_for` or the ids it is called with.
- Committing `docs/api/**`.

## Decisions
- `quantity_sold_by_unit` covers sold quantities only, never Gifts.
  - Reason: the owner decided on 2026-12-13 that "You gave away" is the Gift cost in money, never a quantity per Unit. A gifted-only Product shows its Unit only on its own row and in `product_units`.
- The all-gram case is pinned as a single `gram` entry equal to the period's `quantity_sold`.
  - Reason: it turns "a gram Business sees the same figures as today" into a check on the response alone.
- The PR declares no `Breaking-API:` line.
  - Reason: the change only adds fields and removes or renames none, so no existing client breaks (ADR-0066 covers breaking changes).
- The capability definition lives in `results.md`.
  - Reason: `/panel` and `/analysis` read the same period calculation (ADR-0020), and that file owns it.

## Risks
- If the fixture keys drift from the regenerated OpenAPI snapshot, `fixtureContract.test.ts` fails. The three front fixtures must be edited in the same change.
- Assembling the new fields must not add a second Units read. If it did, `PANEL_STATEMENTS` would grow against the panel's speed criterion.

## Screens
none

## Slices
### panel-analysis-quantity-sold-by-unit
#### Acceptance criteria
- `/panel` (today, week, month) and `/analysis` (week rows, month rows, month header) carry `quantity_sold_by_unit`. It is built only from `Buckets.sold_by_day`, in enum order, never summed across Units, and `[]` when nothing sold.
- Both outputs carry `product_units`, copied unchanged from the use cases with Archived products included.
- `ProductRowOut` carries `unit` from `VarietyRow.cost.unit`.
- Every existing field stays with the same values, and `units_for` and `PANEL_STATEMENTS` are unchanged. A missing Unit is still `UnitMissing` (500).
- The new TestClient cases pass: mixed Units, all gram, the three empty periods, a kilogram row, and an archived gifted-only kilogram Product.
- The OpenAPI snapshot, the pins, the isolation test where needed, and the three front fixtures are updated. pytest and vitest pass, and nothing under `docs/api/**` is committed.
#### Risks
- fixture-contract-drift
- panel-statement-count
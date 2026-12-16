---
status: draft
---
## Goal

This API change, for the businesses using the app, closes the gap left by #1338. A Product's Unit can change only when every quantity already stored for the Product fits the new Unit: the Bulk minimum of each of its Price entries and its Low-stock threshold. A new Price entry's Bulk minimum is also checked against the Product's Unit. The rule is in place before the Unit field ships on screen (#1347), so every quantity shown for a Product stays exact in its own Unit. The rule is the same for all seven Units and only `Unit.check` decides it.

## Acceptance criteria

- On the Product edit route, a change to `unit` for a Product with a Bulk minimum of 2,5 in any Price entry, past ones included, answers 422 `quantity.too_many_decimals` with `field` = `bulk_minimum`, and the detail contains neither "2,5" nor "2.5".
- A change to `unit` for a Product with a Low-stock threshold of 2,5 answers 422 `quantity.too_many_decimals` with `field` = `low_stock_threshold`.
- When both the Bulk minimum and the threshold fail to fit, the refusal reports `bulk_minimum`.
- A Product with Product history, or an archived one, sent a Unit that would also fail the fit answers 409 `product.unit_locked`, not 422.
- A PATCH carrying a new name and a Unit that doesn't fit leaves the Product's old name and Unit unchanged.
- Sending the Unit the Product already has runs neither the lock check nor the fit check.
- Recording a Price entry with a Bulk minimum of 2,5 on a `unit` Product answers 422 `quantity.too_many_decimals` with no `field`. The same entry on a `kilogram` Product is accepted.
- A Price entry without a Bulk minimum is never refused by this check.
- `QuantityTooManyDecimals(field=...)` carries `refusal_fields == {"field": ...}`. Without a field it carries none. Its message is the same constant in both cases (`tests/shared/test_quantity.py`).
- `app/shared/quantity.py` imports nothing from `app/shared/unit.py`.
- The Low-stock threshold is read through the products port `ProductThresholds.threshold_of(product_id) -> Quantity | None`, built for one Business. The port is implemented in `app/stock/adapters/product_thresholds.py` over `SqlThresholds` and wired in `app/main.py` on `app.state`. The products-stock architecture tests and `KNOWN_EDGE` are unchanged.
- No screen, copy key or e2e locator changes.

## Out of scope

- Any screen or copy change. How the Unit field shows this refusal is #1347's decision.
- Choosing a Unit on screen (#1347).
- Checking quantities other than the Bulk minimum and the Low-stock threshold against a new Unit.
- Re-checking stored Price entries or thresholds when no Unit change is requested.
- Closing the race between the fit check and the guarded UPDATE.

## Decisions

- One job, not two: the Price entry check is the same promise as the Unit-change check, kept from the other side.
  - Reason: the owner settled in the interview that both serve "accept only quantities the Unit can hold".
- Every Price entry counts in the fit check, past ones included.
  - Reason: Price entries are never edited, so a stored misfit could only be fixed by deleting and recording again.
- The lock answer (409) always comes before the fit answer (422).
  - Reason: the fit check never replaces the lock decided in #1338.
- The Price entry refusal names no field.
  - Reason: the Bulk minimum is the only quantity in that request.
- When both quantities fail, the refusal reports `bulk_minimum`.
  - Reason: the check runs on the Bulk minimums first, then on the threshold, and stops at the first misfit.

## Risks

- A Price entry or threshold written between the fit check and the guarded UPDATE can leave a valid quantity shown with more decimals than its Unit shows. #1338 accepted the same race. No data is lost and no figure changes.

## Screens

none

## Slices

### unit-fit-check

#### Acceptance criteria

- A Unit change answers 422 `quantity.too_many_decimals` when a Bulk minimum (any Price entry) or the Low-stock threshold does not fit the new Unit. `field` is `bulk_minimum` or `low_stock_threshold`, `bulk_minimum` wins when both fail, and the detail never contains the value.
- A locked Product answers 409 before any fit check. Sending the current Unit triggers neither check.
- A refused Unit change saves nothing, the name included.
- A new Price entry's non-null Bulk minimum is checked with `product.unit.check`: 2,5 is refused on `unit` (no field) and accepted on `kilogram`. A null Bulk minimum is never refused.
- `QuantityTooManyDecimals` carries `refusal_fields` only when given a field, and its message stays constant. `quantity.py` does not import `unit.py`.
- The threshold is read through `ProductThresholds.threshold_of`, implemented by the stock adapter and wired in `app/main.py`. The architecture direction and `KNOWN_EDGE` are unchanged.

#### Risks

- accepted-fit-check-race
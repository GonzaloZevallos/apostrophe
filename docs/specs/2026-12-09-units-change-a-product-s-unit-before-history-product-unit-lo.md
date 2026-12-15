---
status: draft
---
## Goal

Let a Product's unit be changed through the existing Product edit route while the Product has no Product history, so a business that doesn't sell by the gram can record every later quantity in the right unit (criterion 4, Assume nothing). The change refuses a unit that can't hold the Product's Bulk minimums or Low-stock threshold, it locks once history exists, and Product responses say whether the unit is locked. A new Price entry's Bulk minimum is checked against the Product's unit. API only: no screen sends or shows `unit` yet.

## Acceptance criteria

- The Product edit route accepts `unit` for the session's own business. Another business gets the same 404 as for an unknown Product, and the isolation sweep's BODIES include `unit`.
- Sending the Product's current unit is accepted, with no lock refusal and no fit check, with or without Product history.
- A Product with a Sale line, a Stock entry or a Stock withdrawal line that is sent a different unit gets 409 `product.unit_locked`. Each of the three kinds of record locks it on its own.
- A Product with history sent a different unit that would also fail the fit check gets 409, not 422.
- A Product without history changes from `gram` to `unit` and then to `kilogram`, in one commit through Transaction.
- On a Product without history, a Price entry with a Bulk minimum of 2,5 blocks a change to `unit`: 422 `quantity.too_many_decimals` with `field` = `bulk_minimum`, and no value in the detail.
- On a Product without history, a Low-stock threshold the new unit doesn't admit blocks the change: 422 `quantity.too_many_decimals` with `field` = `low_stock_threshold`. The threshold is read through a products port implemented by the stock adapter, and the products-stock architecture test passes.
- The unit update is guarded with `NOT EXISTS` (sale line, stock entry, withdrawal line) and `business_id`. Zero rows changed on an existing Product gives 409 `product.unit_locked`.
- `GET /api/products`, `GET /api/products/{id}` and the edit response carry a boolean saying whether the unit is locked, and the OpenAPI snapshot includes it.
- `manage_prices` runs `Unit.check` on a new Price entry's Bulk minimum: 2,5 is refused with `quantity.too_many_decimals` on a `unit` Product and accepted on a `kilogram` Product.
- The binding invariants hold: the refusal is only `QuantityTooManyDecimals`, the check goes only through `Unit.check` / `Unit.admits` in the use case after reading the unit through a port built for one business, and nothing on screen changes.

## Out of scope

- Any screen: the Unit field, showing a locked unit, and showing quantities in a unit other than gram.
- Changing a unit after Product history exists.
- Rewriting stored quantities (ADR-0056).
- Checking Sale line, Stock entry or Stock withdrawal quantities against the Product's unit.

## Decisions

- Sending the unit a Product already has is not a change: it is accepted with no lock refusal and no fit check.
  - Reason: a later Unit field will send the current unit with every edit, and the lock must not block ordinary edits of a Product with history.
- On a Product with history, the lock refusal (409) wins over the fit refusal (422).
  - Reason: sending the seller to fix a Bulk minimum for a change that can never happen is wasted work.
- Archived products need no new rule: they always have history, so their unit is locked and comes back unchanged on restore.
  - Reason: only a Product with history can be archived (Product history, Archived product).
- The race between a unit change and a first sale's insert is accepted as a known limit.
  - Reason: the worst case only shows valid hundredths with more decimals than the new unit, with no lost data or figure, and preventing it costs more.
- The lock boolean is exposed on the products list, the product detail and the edit response. The Tech Lead names it.
  - Reason: success criterion 2 needs the client to know whether the unit is locked before trying.

## Risks

A unit change can commit between a first sale's read of the unit and its insert, so a quantity may show more decimals than its new unit shows (accepted).
Reading the Low-stock threshold from products must not invert the products-stock import direction.

## Screens

none

## Slices

### product-unit-change-api

#### Acceptance criteria

- The Product edit route changes `unit` on a Product without history after the fit check, and refuses with 409 `product.unit_locked` (lock first, then the guarded update) on a Product with history. Sending the same unit is always accepted.
- A fit refusal is 422 `quantity.too_many_decimals` with `field` = `bulk_minimum` or `low_stock_threshold` and no value in the detail.
- Product responses carry the lock boolean, and OpenAPI includes it.
- `manage_prices` checks a new Bulk minimum with `Unit.check` against the Product's unit.
- Another business gets 404, and the isolation sweep covers `unit`.

#### Risks

- unit-change-sale-race
- products-stock-port-direction
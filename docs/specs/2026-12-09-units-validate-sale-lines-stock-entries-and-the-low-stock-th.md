---
status: draft
---
## Goal

Sale lines, Stock entries (create and edit, any origin) and the Low-stock threshold are checked against the Unit of their Product. A seller of any kind of business then never records a quantity their Unit can't hold, such as half of something sold by whole units. No screen changes.

## Acceptance criteria

- "2,5" for a `unit` Product is refused with 422 `quantity.too_many_decimals` at the sale line, at creating and editing a Stock entry, and at the Low-stock threshold.
- The same "2,5" is accepted at each of those for a `kilogram` Product.
- A negative Adjustment of −2,5 for a `unit` Product is refused, so the check uses its size.
- Every Sale line is checked before pricing, Gifts and Special price lines included.
- A Sale with one bad line is refused whole: no Sale, no Sale line, no Payment, no stock taken out and no Sale number used up. The next Sale saved gets the next number.
- After any refusal, nothing is persisted.
- When a Stock entry is edited, it is checked against the Unit of the Product it ends up on.
- `{"quantity": null}` on the threshold still turns it off and is not checked.
- A new business's Opening stock of 2,5 for a `unit` Product (after accepting a new-business Invitation) is refused. 3 is accepted and locks the unit.
- A missing Product, or one from another Business, gets the existing not-found.
- Gram Products get the same responses as before, with up to two decimals accepted. Nothing already recorded is checked again.
- The Unit is read in the use case through a port built for one business, and the check is only `Unit.check`:
  - in sales, `VarietyPricing.unit`;
  - in stock, `VarietyCatalog.units(variety_ids)`, in one query.

## Out of scope

- Stock withdrawal lines. That is #1340; until it ships, a fractional withdrawal of a `unit` Product is accepted.
- Any screen change, copy key or wording for each Unit.
- The Bulk minimum comparison.
- Sums by Unit in any read.
- The response to a value that is not a number.

## Decisions

- One bad line refuses the whole Sale, and no Sale number is used up.
  - Reason: a Sale is everything a Customer takes in one go. Saving only some of its lines would leave a total and a Balance the seller never agreed to.
- Gifts and Special price lines are checked too.
  - Reason: a Gift still hands over its quantity and takes it out of Stock, and a Special price only replaces the total, never the quantity.
- A negative Adjustment is judged by its size.
  - Reason: −2,5 of a `unit` Product leaves Stock as impossible as +2,5 does.
- Turning the threshold off with null is not checked.
  - Reason: null has no decimals, and it is the documented way to turn the threshold off.
- No copy key is added.
  - Reason: the front already shows `quantity.too_many_decimals`. The wording for each Unit comes with the part that puts the Unit on screen.

## Risks

- A fractional withdrawal of a `unit` Product is still accepted until #1340 ships.
- If the check runs after the Sale number is assigned, a refused Sale uses up a number.

## Screens

none

## Slices

### unit-check-sales-stock-threshold

#### Acceptance criteria

- "2,5" for a `unit` Product is refused with 422 `quantity.too_many_decimals` at the sale line, at creating and editing a Stock entry, and at the threshold, and accepted for a `kilogram` Product.
- −2,5 in a negative Adjustment of a `unit` Product is refused.
- A Sale with one bad line saves nothing and uses up no Sale number.
- A new business's Opening stock of 2,5 for a `unit` Product is refused, and 3 is accepted and locks the unit.
- Gram Products get the same responses as before.

#### Risks

- withdrawal-gap-until-1340
- sale-number-consumed-on-refusal
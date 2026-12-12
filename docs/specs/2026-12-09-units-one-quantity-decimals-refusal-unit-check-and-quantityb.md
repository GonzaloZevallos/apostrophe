---
status: draft
---
## Goal
Get the product ready for Units other than grams without changing anything a seller sees. A quantity with too many decimals is refused with one code that doesn't name grams: `quantity.too_many_decimals`. Every check of a quantity against a Unit is made in one place: `Unit.admits` / `Unit.check`. `QuantityByUnit` lets later parts of GH-390 total by Unit. It is for the later Units parts. The seller keeps seeing exactly what they see today.

## Acceptance criteria
- `app/shared/quantity.py` defines `QuantityTooManyDecimals(InvalidQuantity)` with the code `quantity.too_many_decimals` and a fixed message that never carries the value sent.
- The 2-decimal guard of `Quantity.of` raises `QuantityTooManyDecimals` for `1.234`.
- A non-number such as `x` still raises `grams.invalid`.
- `app/shared/quantity.py` imports nothing from `app/shared/unit.py`, and a test in tests/architecture checks it.
- `app/shared/unit.py` adds `step_hundredths`, `admits(q)` and `check(q) -> Quantity`.
- `check` returns the quantity when the Unit admits it. Otherwise it raises `QuantityTooManyDecimals`.
- Tests cover `admits` and `check` for each of the seven Units.
- `QuantityByUnit` (Unit -> Quantity) returns its items in enum order.
- `QuantityByUnit` drops zero amounts.
- `QuantityByUnit` adds up two amounts of the same Unit and never merges amounts of different Units.
- Over TestClient, `1.234` answers `quantity.too_many_decimals` on a Price entry (Bulk minimum), on a Stock entry (create and edit) and on a Sale line.
- Over TestClient, `x` answers `grams.invalid` on the same three.
- The optional quantity in `stock/adapters/router.py` also answers `quantity.too_many_decimals` for too many decimals.
- Stock withdrawals still answer `stock.withdrawal_grams_too_precise`.
- The code in `sales/domain/pricing.py` is unchanged.
- `contract.json`, `refusalKeys.json`, `api/refusals.ts`, `format/parse.ts` and `priceFieldRules.ts` recognise `quantity.too_many_decimals`.
- Their tests show for it exactly the text that the decimals case of `grams.invalid` showed before. No screen text changes.
- The Spreadsheet import loads the same records and values as before.
- A short ADR records one decimals refusal, the import direction, and a Unit check only through `admits` / `check`.
- The ADR has one line saying `stock.withdrawal_grams_too_precise` is kept here and #1340 retires it.
- The invariants of #1336 hold: every Product in `gram`, and `unit` only on the two product reads.
- The Gate passes (pytest, vitest, e2e).

## Out of scope
- Any change to wording or on-screen text.
- Any screen that shows a Unit or lets anyone choose one.
- Checking a quantity against the Unit of its Product in the routes.
- Totals by Unit in any read.
- The Withdrawals refusal, which #1340 retires.
- The code in `sales/domain/pricing.py`.
- Catalog changes.

## Decisions
- Every quantity read through `Quantity.of` answers `quantity.too_many_decimals`, not only the three named in the request. This includes the Bulk minimum, the Stock entry edit path and the optional quantity in the stock router.
  - Reason: a second code for the same typing mistake would break "one decimals refusal".
- The API switches the code at once, with no period in which it answers both codes.
  - Reason: the only client is our own front, released in the same change, so nothing a seller sees changes.
- `Unit.check` raises the same `QuantityTooManyDecimals` as the guard in `Quantity.of`.
  - Reason: there is one decimals refusal whatever the Unit, so the later parts never need a new code.
- The Spreadsheet import is left as it is, and the Operator report may print the new fixed message.
  - Reason: the new refusal is still an `InvalidQuantity`, and the report is Operator-only and never on screen.
- `QuantityByUnit` adds up amounts of the same Unit and keeps different Units apart.
  - Reason: two quantities of different Units never add up (glossary, Unit).

## Risks
- public-api-break: `grams.invalid` stops answering for too many decimals. A front reader that misses the new code would show a different text, so the five front files must change together.
- An Operator-only report may print a different fixed message for a spreadsheet cell with too many decimals.

## Screens
none

## Slices
### quantity-decimals-refusal-and-unit-check
#### Acceptance criteria
- `1.234` answers `quantity.too_many_decimals` on a Price entry (Bulk minimum), a Stock entry (create and edit) and a Sale line, and `x` still answers `grams.invalid`.
- `quantity.py` imports nothing from `unit.py`, and an architecture test checks it.
- `admits` and `check` work for each Unit, and `check` refuses with `quantity.too_many_decimals`.
- `QuantityByUnit` keeps enum order, drops zero amounts, adds up the same Unit and never merges different Units.
- The five front files recognise the new code and show the same text as before.
- Withdrawals keep `stock.withdrawal_grams_too_precise`.
- The ADR is written.
- The invariants of #1336 hold.
#### Risks
- public-api-break

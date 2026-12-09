---
status: draft
---
## Goal

Stock withdrawal lines are checked against their own Product's Unit, the same way Sale lines, Stock entries and the Low-stock threshold already are. A seller who takes stock out under any Withdrawal reason can't record a quantity their Product can't hold, and isn't refused by a gram rule that doesn't fit the Product. The withdrawal-only refusal `stock.withdrawal_grams_too_precise` is retired in favour of the shared `quantity.too_many_decimals`.

## Acceptance criteria

- `WithdrawalLine.of` keeps its more-than-zero rule and has no decimals rule of its own.
- Withdrawal create and replace run `Unit.check` on every line in the use case, after reading the Units once per request through `VarietyCatalog.units`.
- Creating a withdrawal with 2,5 on a line whose Product is in `unit` answers 422 `quantity.too_many_decimals` and writes no withdrawal or line row.
- Creating a withdrawal with 2,5 on a line whose Product is in `kilogram` is accepted and saved.
- A withdrawal with a `unit` line at 2,5 and a `kilogram` line at 2,5 answers 422 `quantity.too_many_decimals` and writes no row. With the `unit` line at 3, it is accepted.
- Editing a withdrawal with 2,5 on a `unit` line answers 422 `quantity.too_many_decimals`, and the saved withdrawal is unchanged.
- Editing only the note of a withdrawal whose saved line its Unit now refuses answers 422 `quantity.too_many_decimals`.
- A `gram` line still accepts up to two decimals and refuses three with `quantity.too_many_decimals`.
- `WithdrawalQuantityTooPrecise` and `stock.withdrawal_grams_too_precise` no longer exist in `app/stock/domain/errors.py`, the router's 422 codes, `contract.json`, the OpenAPI snapshot or the front.
- `web/src/api/refusals.ts` and the withdrawal form read `quantity.too_many_decimals`. On the form it shows the shared "Check the details and try again." once at form level, marks no line and keeps everything typed.
- The "Grams allow up to two decimals" copy key is removed, and no copy key is added.
- Each withdrawal line's quantity field takes its input mode from `inputModeFor(unit)` of its Product. A line with no Product chosen keeps the current input mode.
- A new architecture test fails if any class under `app/`, other than `QuantityTooManyDecimals` in `app/shared/quantity.py`, declares a code that starts with `quantity.` or contains `too_precise`.
- The Gate (pytest, vitest, e2e) passes.

## Out of scope

- A new screen, setting, Unit picker or Unit display.
- Refusal wording that names a Unit's own limit.
- A mark on the refused withdrawal line.
- Re-checking withdrawals already saved that are not edited.
- Updating the grams wording of `stock.md`, which belongs to the units part.

## Decisions

- The refusal on the withdrawal form is the shared "Check the details and try again." and no copy key is added.
  - Reason: one rule should read the same in Sales, Stock entries and withdrawals. The old text names grams and fails Assume nothing. A hint per Unit comes with the part that shows the Unit.
- One form-level message, no per-line mark, everything typed kept.
  - Reason: Sales and Stock entries behave this way, and a per-line mark is new design that this job doesn't need.
- An edit re-checks every line, so a saved line its Unit now refuses blocks the edit even if only the note changed.
  - Reason: this is the same rule as editing a Stock entry. While every Product is in `gram`, no such withdrawal exists.
- The quantity keyboard follows the line's Product Unit through `inputModeFor(unit)`.
  - Reason: plan invariant 5 requires it. There is no visible change while every Product is in `gram`.

## Risks

The withdrawals 422 code changes on the public API. The only client is the app's own front, which ships in the same change.
The architecture test could match an existing code under `app/`. Any match must be reported, not excluded silently.
The line rules must keep their order: a non-number and a value of zero or less keep their current answers.

## Screens

The withdrawal form's refusal and the line's keyboard change in behaviour only, with no new or moved element. Any screens come from the design stage.

## Slices

### withdrawal-lines-follow-unit

#### Acceptance criteria

- Withdrawal create and replace check every line with `Unit.check` against its own Product's Unit, with the Units read once through `VarietyCatalog.units`. A refused line answers 422 `quantity.too_many_decimals` and writes nothing.
- TestClient: 2,5 on `unit` is refused, 2,5 on `kilogram` is accepted, a mixed withdrawal is judged line by line, the two edit cases are refused, and `gram` behaves as before.
- `WithdrawalQuantityTooPrecise`, `stock.withdrawal_grams_too_precise` and the "Grams allow up to two decimals" copy key are gone from backend, contract and front.
- The front reads `quantity.too_many_decimals` on the withdrawal form as one form-level message with everything typed kept. Line quantity fields use `inputModeFor(unit)`.
- The new architecture test, rejecting other `quantity.*` or `*too_precise*` codes under `app/`, passes.

#### Risks

- public-api-refusal-code-change
- architecture-test-false-match
---
status: draft
---
## Goal

Give the seller one quantity field, `QuantityField`, so they can type a quantity in the Product's own Unit and nudge it by one with −/+. The field shows the Unit's abbreviation and the phone keyboard for that Unit, and it never saves a quantity the Unit can't hold. It is used on New sale lines (the main phone flow), in Stock entry (Onboarding's Opening stock included), on Withdrawal lines and on the Low-stock threshold. That covers part 11 of GH-390.

## Acceptance criteria

- `QuantityField` is a typed field between − and + with the Unit abbreviation as its suffix. It has font-size 16, autocomplete off and 44 px targets, and enterkeyhint everywhere except New sale lines.
- `inputmode` comes only from `inputModeFor(unit)`: numeric for unit, milliliter and centimeter, decimal for the others.
- + and − add or subtract exactly 1 and keep the typed decimals (1,25 → 2,25). An empty field steps as 0. After a step the figure shows with a comma.
- − stops at 0, except a Stock entry with origin Adjustment. At its limit − is disabled and keeps its accessible name.
- A comma or a period is the decimal mark. Thousands separators and letters are not a quantity, and "1.250" is refused as three decimals.
- What was typed is kept and never rounded.
- The decimals refusal from `copy/units.ts` shows under the field with the Attention icon, for every Unit including gram. It shows on blur or save, never while typing. It disappears as soon as the value is acceptable.
- With any field refused, Save stays tappable, nothing is sent, the refusals stay on screen and focus moves to the first refused field. There is no summary message, and a refused line blocks its whole Sale.
- 2,5 is refused for a Product in unit; 1,25 is accepted and sent unchanged for kilogram.
- No quantity field shows before a Product is chosen. Changing to a Product with another Unit keeps the number, changes the suffix and keyboard, and re-checks the decimals.
- A saved quantity opens with only its own decimals (1,25 · 3 · 250), unrounded. An unset threshold opens empty.
- New sale, Stock entry and Withdrawal lines have the accessible name "Quantity of {product} in {unitPluralLower}". The threshold keeps "Warn below" with the Unit suffix and never says "Quantity of".
- Onboarding's Opening stock step uses the label {unitPlural} and the intro "Tell us how many {unitPluralLower} you have right now.".
- These forms no longer use `parseGrams`, `formatGrams` or `formatGramsInput`. `formatGrams` and `formatGramsInput` are deleted once unused.
- The `copy/units.ts` entries are removed from `web/scripts/docs/front-exclude.json`.
- Every e2e locator that relied on the old stepper or on gram text is migrated, and nothing is put back to satisfy it.
- One refusal WalkState is added per form (New sale, Stock entry, Withdrawal) in `web/src/mobile-standard/states*.ts`. The mobile result is attached with no new offenders.
- Testing Library covers the input mode per Unit, 2,5 refused for unit, 1,25 accepted for kilogram, and the stepper moving by 1.

## Out of scope

- Choosing or locking a Product's Unit.
- Backend changes: the server-side Unit check already exists.
- Showing the Unit in read-only stock, sales or results screens (#1378, #1376, #1377, #1394, #1391, #1438).
- Bulk minimum wording and per-Unit price or cost wording.

## Decisions

- The decimals refusal under these fields uses the `copy/units.ts` templates for every Unit, gram included, instead of a neutral key or "Check the grams entered".
  - Reason: the request names copy/units.ts; one message for all Units fulfils success criterion 3.
- − stops at the lowest value the form already accepts, so it can go below 0 only on an Adjustment.
  - Reason: the field doesn't decide validity; each form does (interview round 2).
- A comma or a period is read as the decimal mark, and a figure is never read as thousands.
  - Reason: some phone keyboards only offer the period, and reading "1.250" as decimals means the refusal blocks it, so it is never saved silently.
- The threshold keeps "Warn below" as its name and never says "Quantity of".
  - Reason: it is a warning limit, not a quantity of the Product, so the other name would be false for a screen reader.
- The pre-send cap follows the Unit instead of `parseGrams`' two decimals.
  - Reason: Assume nothing; the field never assumes grams.

## Risks

- The approved drawings were not checked during the interview. The Design capture may show a departure in the refusal or the stepper, and that goes to the owner.
- If the Stock entry form records a negative Adjustment with a separate sign control, − keeps its stop at 0 there.
- Every existing Product is in gram, so the non-gram paths are proven only by tests and fixtures.
- A Business in gram reads a new refusal text ("Grams allow up to 2 decimals."). e2e assertions on the old text must be migrated.

## Screens

The screens (New sale lines, Stock entry and Onboarding's Opening stock step, Withdrawal lines, the Low-stock threshold) come from the design stage.

## Slices

### quantity-field

#### Acceptance criteria

- `QuantityField` is used on New sale lines, Stock entry (Opening stock included), Withdrawal lines and, for the parse and refusal, on the threshold. It behaves as the Spec's acceptance criteria describe.
- 2,5 is refused for unit and 1,25 accepted for kilogram, with nothing sent while a field is refused.
- `inputmode` comes from `inputModeFor(unit)`, and the stepper moves by exactly 1, keeping the typed decimals.
- `formatGrams` and `formatGramsInput` are deleted, the `front-exclude.json` entries for `copy/units.ts` are removed, and the e2e tests are migrated.
- Three refusal WalkStates are added, with no new Mobile check offenders.

#### Risks

- drawings-unverified
- adjustment-sign-control
- gram-refusal-text-change

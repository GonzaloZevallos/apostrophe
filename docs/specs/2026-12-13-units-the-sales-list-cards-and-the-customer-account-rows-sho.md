---
status: draft
---
## Goal

On the phone, the Sales list card shows its first line's quantity in that Product's own Unit ("Product × 1,25 kg"), built only by `formatQuantity` from the `unit` that #1345 added to the Sale views. A seller whose business sells by the kilo, litre or unit can see what was sold without opening the Sale or assuming grams. A long Product name wraps in full under the owner's Design 1: A. A gram business reads exactly as today. The Customer account row keeps its layout: it gains a Unit only where it already shows a quantity.

## Acceptance criteria

- On a Sales list card whose first line is a `kilogram` Product, the line reads "{name} × 1,25 kg"; no line of a non-gram Product shows a bare number or "g".
- The card's accessible name carries the same quantity string as its visible text, Unit included.
- The quantity string on the card is built only by `formatQuantity` (through `formatApiQuantity`) with the line's `unit`; the abbreviation comes from the per-Unit copy key, and the card's copy holds no literal "g".
- "+N more" stays a plain count of the other lines, with no quantities or Units, and the card shows no more lines than before.
- With a 60-character Product name and a kilogram line on a narrow phone row, the full name is present and wraps to a second line, never cut by ellipsis or hidden overflow; the quantity and its abbreviation stay together on one piece; the row is taller only in that case.
- A gram business's Sales list card reads exactly as today, character by character.
- The Customer account row adds no lines or quantities. If it already renders a quantity, that quantity follows the same rules and has the same Testing Library cases; if it renders none, the PR says so.
- No code reads a missing `unit` as gram.
- Every e2e locator that matched the card's old quantity text is migrated, with no element put back to satisfy it (D-69509906).
- Any `web/scripts/docs/front-exclude.json` entry for a format module this task wires is removed (D-62e6dc23).
- Testing Library covers the card with a kilogram line and a 60-character name, and the card for a gram business. The Gate and the Mobile check pass.

## Out of scope

- The Sale detail and the Sale bill text (#1345 and its screen parts #1394, #1395).
- Any total that sums quantities across Products.
- Prices, Pricing rules, money, the Payment state chip, the Sales summary and Balances.
- Adding lines or quantities to the Customer account where it shows none.
- Choosing or changing a Product's Unit, and storing a Unit on each Sale.

## Decisions

- The card keeps its shape: only the first line, with "+N more" as a plain count.
  - Reason: showing every line would make every business's cards taller with no gain to the job, and summarising other lines would sum across Units.
- A line shows its Product's current Unit, as decided in #1345.
  - Reason: no Unit is stored per Sale and no screen can change a Unit yet; it is recorded as a known limit.
- The Customer account row changes only where it already shows a quantity.
  - Reason: the account read returns no lines or quantities, and adding them would be a new layout the job does not need.

## Risks

The card's quantity text may be used as an e2e landmark; every use must migrate in this task.
If #1395's `formatApiQuantity` is not yet merged, there is a risk of a second conversion; coordinate rather than duplicate.
The card was not compared against an approved drawing; a mismatch goes to the owner.

## Screens

The screens come from the design stage.

## Slices

### sales-card-line-unit

#### Acceptance criteria

- The Sales list card's first line and its accessible name show the quantity with its Unit through `formatQuantity`; "+N more" stays a plain count.
- A 60-character name with a kilogram line wraps in full and never cuts, and the quantity and Unit stay on one piece (Design 1: A).
- A gram business reads exactly as today.
- The Customer account row gains a Unit only where it already shows a quantity, and otherwise is unchanged.
- Affected e2e locators are migrated (D-69509906), and wired modules leave `front-exclude.json` (D-62e6dc23).

#### Risks

- e2e-locator-migration
- format-helper-dependency
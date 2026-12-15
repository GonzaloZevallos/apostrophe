---
status: draft
---
## Goal

The seller who reviews a past week or month in Analysis sees, as money, what the Gifts handed out in that period cost. "You gave away" on the week and month rows (phone cards and the computer column) and "given away" in the month header become the period's Gift cost. It is one figure in the Business's Money format, the same figure Home shows. This follows the owner decision of 2026-12-13, which replaces the request's gifted quantity by Unit.

## Acceptance criteria

- `GET /analysis` carries a Gift cost (amount, pending quantity, all-pending) on every week row, every month row and the month header, from the same `totals_between` / `gift_cost` calculation as `/panel`.
- For a business with mixed Units and a Gift of an Archived product, the current week row's Gift cost equals `/panel` `periods.week`, the current month row's equals `periods.month`, and the month header equals the month row.
- A period with no Gifts shows "$ 0" under "You gave away" on the rows, cards and computer column, and under "given away" in the month header.
- A period whose Gifts all came from $0 Lots shows "$ 0" with no marker.
- A partly pending Gift cost shows the costed amount followed by "and {quantity per Unit} without cost", each Unit in its own abbreviation, joined by " · ", never summed.
- A wholly pending Gift cost shows only its pending quantities followed by "without cost" and never "$ 0".
- The figure shows no Unit or quantity outside the "without cost" marker.
- The per-Product cards and rows still show their gifted grams under "given away".
- At 320 px and at 246 px (130 % text) with nine-digit figures, the "You gave away" money never splits and keeps its "$", its marker sits whole on the line below, and nothing scrolls sideways.
- The Gift cost is in the isolation sweep.
- A malformed or negative pending quantity on the Gift cost makes the whole Analysis read fail with the generic error.
- Every e2e and unit assertion that found the row or header gifted figure as grams ("0 g") is migrated (D-69509906), and Sold keeps "0 g".
- No copy key is added or changed, and the Mobile check has no new offender.

## Out of scope

- A gifted quantity by Unit on the week rows, month rows or month header (`quantity_gifted_by_unit`).
- A Gift cost on the per-Product cards or rows.
- Removing `quantity_gifted` or `quantity` from the API.
- Any change to Home, including its Pending cost note.
- Changing how the API sends pending quantities (still one per figure, read through `legacyPendingByUnit`).

## Decisions

- "You gave away" on the rows and "given away" in the month header show the period's Gift cost as one Money figure.
  - Reason: owner decision of 2026-12-13, same rule as Home in GH-1472. It serves the job of seeing what Gifts cost in money.
- Partly pending cost uses Profit's Analysis wording "and {quantity per Unit} without cost". Wholly pending uses the existing no-"and" form, never "$ 0".
  - Reason: the owner decision names Profit's pattern, and every all-pending cost figure in Analysis already reads this way.
- Gifts from $0 Lots read "$ 0" with no marker.
  - Reason: that cost is known to be $0 (Gift cost definition), so it is not pending.
- Gifts of an Archived product count in their period.
  - Reason: Archived products keep their past records and figures, and Home already counts them, so Analysis and Home stay equal.
- The marker on the phone follows the existing Analysis rule: on the line below its figure, never cut off.
  - Reason: one behaviour to learn on the screen. The interview chose to wrap like Profit's marker.
- The per-Product gifted grams stay unchanged.
  - Reason: they describe one Product in its own Unit and serve a different job.
- Leave `quantity_gifted` on the wire.
  - Reason: removing it is not needed for the job. The API change is additive.

## Risks

The approved Analysis drawing was not checked. If it shows something else under "You gave away", the owner decides.
The request body's by-Unit plan, its "Breaking-API" line and its known gaps no longer apply. The PR text must be rewritten, or reviewers may judge against the wrong plan.
Existing e2e specs and fixtures assert "0 g" on this figure. Missing one breaks the Gate.

## Screens

The screens come from the design stage.

## Slices

### analysis-gift-cost-in-money

#### Acceptance criteria

- `GET /analysis` carries the Gift cost on week rows, month rows and the month header, from the same calculation as `/panel` `gift_cost`. The current week and month and the month header equal Home for a mixed-Unit business with an Archived product's Gift.
- "You gave away" (phone cards, computer column) and "given away" (month header) show the Gift cost in money: "$ 0" with no Gifts or only $0 Lots, the amount plus "and … without cost" by Unit when partly pending, and only the quantities plus "without cost" when wholly pending, never "$ 0".
- No Unit or quantity appears outside the marker, and the per-Product "given away" grams are unchanged.
- On the phone at 320 px and 246 px, the money never splits, the marker sits below it and nothing scrolls sideways.
- Every gram assertion on this figure is migrated (D-69509906), no copy key is added and the Mobile check has no new offender.

#### Risks

- unchecked-drawing
- stale-e2e-landmarks
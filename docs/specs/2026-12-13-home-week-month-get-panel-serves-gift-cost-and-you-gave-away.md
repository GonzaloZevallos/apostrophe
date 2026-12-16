---
status: draft
---
## Goal
On Home's Week and Month tabs, "You gave away" changes from grams to one Money figure: the cost of the Gifts dated in the period, from their Lots as they stand today. This serves the small-business owner who wants to know what giving goods away costs them. `GET /panel` gets the breaking change, and its only client, Home, ships in the same diff. When the cost is unknown, the figure is honest about it and never shows $0. Today, Cost of goods sold and Profit do not change.

## Acceptance criteria
- `GET /panel` `periods.week` and `periods.month` carry `gift_cost` and no `quantity_gifted`. `periods.today` carries `quantity_gifted` and no `gift_cost`.
- In week and month, `gift_cost` is exactly one of three shapes:
  - no Gift: `{"amount": 0, "any_pending": false, "all_pending": false}`;
  - some pending: `{"amount": <number>, "any_pending": true, "all_pending": false}`;
  - all pending: `{"amount": null, "any_pending": true, "all_pending": true}`.
- The `gift_cost` amount serialises as `cost_of_goods` does (ADR-0058).
- With two Lots at different costs and the Gift as the last draw on its Product in Lot order, `gift_cost` equals a literal. Deleting the Gift's Sale lowers `cost_of_goods` by exactly that amount.
- When a Gift is dated before a sold line, `gift_cost.amount` equals the Gift's own literal cost. It follows a Stock entry added earlier in Lot order.
- Cost of goods sold and Profit are identical before and after the change, for every period.
- The gift cost is accumulated only in the gifted branch of the one scan pass and read only through `Buckets.gift_cost`. `GiftCost.__post_init__` enforces two rules:
  - the amount is null exactly when `all_pending`;
  - `all_pending` implies `any_pending`.
- `PANEL_STATEMENTS` stays 21, and `/panel` reads no Product Unit.
- On Week and Month, "You gave away" shows `money.money(amount)` via `giftCostValue`, or "without cost" when the amount is null. It shows the "includes pending cost" note when `any_pending` is true, and never shows "$ 0" when everything is pending.
- A Gift costed from a Harvest shows the Money zero with no note. A Money format with 2 decimals formats the amount accordingly.
- The Today tab is unchanged.
- In the web panel fixture and in every Home fetch fake, the week/month `gift_cost` is exactly one of the three shapes.
- e2e: "You gave away" expects the Money zero or the formatted amount. Every other spec's "0 g" for this figure is migrated (D-69509906). Today and Sold keep "0 g".
- The OpenAPI snapshot and `tests/results/pins/panel.json` are regenerated with their generators. `contract.json` has no diff. Nothing is committed under `docs/api`, `docs/architecture/generated` or `decisiones.md`.
- `copy/inicio.ts` has `giftsWithoutCost: 'without cost'`, and `en.baseline.json` is regenerated.
- The PR carries `Breaking-API: GET /panel periods.week and periods.month replace quantity_gifted with gift_cost` and lists the known gaps.
- The code has none of: `type: ignore`, `noqa`, cast, `any`, `@ts-ignore`, `@ts-expect-error`, inline style, `!important`. `format/quantity.ts` and `front-exclude.json` are untouched.

## Out of scope
- Analysis still shows the gifted quantity.
- `periods.today.quantity_gifted` still adds across Units.
- `quantity_sold`, `WithdrawalOut.total_quantity` (#1376), the `GET /stock` total and `app/search` are unchanged.
- A gram count on a pending gift-cost figure.
- Amending ADR-0056 inside this diff: it is recorded as an outside finding.

## Decisions
- "Today is unchanged" means the API keeps `periods.today.quantity_gifted`, and the Today tab still does not show You gave away.
  - Reason: results.md criterion 9 already keeps every result figure, You gave away included, off Today.
- The gift cost is a breakdown of Cost of goods sold, never an extra deduction from Profit.
  - Reason: Cost of goods sold already includes Gifts, and the owner decision changes only how the line is shown.
- When all of the gift cost is pending, the figure reads "without cost" with no grams. This differs from the "N g without cost" of a Withdrawal reason line.
  - Reason: showing grams would add quantities across Units, which this change exists to stop.
- A Gift drawn from a $0 Lot (a Harvest, or an Opening stock with no cost) costs $0 and is not pending.
  - Reason: a $0 Lot has a known cost; only grams beyond every Lot are Pending cost (ADR-0009).

## Risks
- The change to the panel response is breaking. Any fixture or fake left with `quantity_gifted` on week or month would hide a client mismatch, which is why the vitest shape check runs over every fake.
- An e2e spec still expecting "0 g" for this figure would fail the Gate. D-69509906 requires migrating every such spec in this task.
- ADR-0056 keeps a stale example (line 42, "the quantity gifted on Home") until it is amended.

## Screens
The screens come from the design stage. Week and Month are not in the screen registry, so no screen image is expected to change. If one does, it is regenerated with its generator, never edited by hand.

## Slices
### panel-gift-cost-money
#### Acceptance criteria
- `GET /panel` week and month serve `gift_cost` in exactly one of the three shapes, today keeps `quantity_gifted`, and the pin and OpenAPI snapshot are regenerated.
- Cost of goods sold, Profit and `PANEL_STATEMENTS` (21) are unchanged, and `GiftCost` is built only in `Buckets.gift_cost()`.
- Home Week/Month "You gave away" shows the amount via `giftCostValue`, or "without cost" with the pending note, never "$ 0". Today is unchanged.
- The TestClient, Testing Library, vitest-shape and migrated e2e tests listed in the Spec pass.
#### Risks
- breaking-panel-response
- e2e-landmark-migration
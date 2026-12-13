---
status: draft
---
## Goal

Today the gifted quantity on Home Week and Month and in Analysis is one figure summed across Products, so it would add kilos to units. This task shows it as one figure per Unit, such as "1,5 kg · 3 u", built on the server with `QuantityByUnit` and written with `formatQuantityByUnit`. The figure is correct before a seller can choose a Unit. A business that sells by the gram keeps reading "3,5 g", except that a period with no Gifts now reads "0". It serves the job: when I look at a week or a month on Home, or a month in Analysis, I want to see how much product I gave away as Gifts, in each Unit I sell by, so I know how much I am giving away without a figure that adds kilos to units.

## Acceptance criteria

- `periods.week` and `periods.month` of the Panel, and every week row, month row and the month header of `GET /analysis`, carry `quantity_gifted_by_unit: [{unit, quantity}]` and no longer carry `quantity_gifted`.
- The Analysis per-Product rows keep their scalar `quantity_gifted`.
- `quantity_gifted_by_unit` is built with `QuantityByUnit` inside `totals_between`. Items come in enum order, zero amounts are dropped, Archived products count, and quantities of different Units are never added. A results domain test proves this.
- Each Gift counts under the current Unit of its Product.
- In a business with Gifts in `kilogram` and `unit` in the same period, the Panel and `/analysis` each return two items (TestClient).
- Home Week equals the Analysis row for that week, and Home Month equals the Analysis row and month header for that month.
- Units are read through a new results port, built for one business, implemented in the products adapter and wired in `app/main.py` like `LineCosts`. It does one batched read per request.
- A missing Unit ends in a 500 and is never read as `gram`.
- The statement count of `/panel` and `/analysis` does not grow with history, and the isolation sweep still passes.
- Home Week and Month ("You gave away"), the Analysis week and month rows (phone card and desktop column) and the Analysis month header ("given away") render the figure only with `formatQuantityByUnit`. Labels are unchanged (Testing Library).
- A mixed business reads "1,5 kg · 3 u" and a gram business reads "3,5 g".
- A period with no Gifts reads a plain "0" with no Unit: never a dash or blank, and the line never hides. No Unit literal and no copy key naming a Unit is added.
- On the phone, a figure that does not fit beside its label moves whole below it. If it still does not fit, it breaks only at " · ", never inside a quantity. Nothing truncates, shrinks or scrolls sideways at 320 px and 246 px.
- On the desktop, the cell follows the same rule inside the horizontally scrolling table.
- The `formatQuantityByUnit` entry is removed from `web/scripts/docs/front-exclude.json`.
- The OpenAPI snapshot, `contract.json`, fetch fakes and fixtures follow the new contract.
- The PR carries a `Breaking-API:` line.
- E2e assertions that expected "0 g" for these figures are migrated, nothing is put back for a locator, and the gram e2e suite is green.
- The PR lists, as known gaps for later parts of GH-390: `quantity_sold`, the single `quantity` of Analysis, and every cross-Product quantity sum found in `app/stock` (`stock_figures.py`, `draw_rows.py`) and `app/search`.
- The PR attaches a Design capture of Home Week and Month and Analysis, on phone and desktop, for a mixed business and for one with no Gifts.

## Out of scope

- Home Today, which shows no gifted quantity.
- The gifted quantity on the Analysis Product cards.
- `quantity_sold` (Sold), the single `quantity` figure of Analysis, the "and N g without cost" marks and the Margin figures.
- Converting the cross-Product sums found in `app/stock` and `app/search`; this task only lists them.
- The Product page, the Sale bill and Sales screens (#1378, #1394, #1395, #1391).
- Letting a seller choose a Unit.
- Wiring the per-Unit refusal texts.

## Decisions

- `quantity_gifted` is removed in the same change, with no period where both fields exist.
  - Reason: the only client is our own front, which moves in the same change, and keeping the scalar would leave a wire figure that is wrong for a mixed business. This is the precedent in quantity.md.
- The per-Product Analysis rows keep their scalar `quantity_gifted`.
  - Reason: each row belongs to one Product, so its figure is already in one Unit; writing it with that Unit belongs to the later Margin part.
- Only the cross-Product gifted figure is converted; Sold and the other sums are listed as known gaps.
  - Reason: the request names only `quantity_gifted`, quantity.md assigns the other results quantities to later parts, and no business can have mixed Units yet.
- Units appear in the order the server gives (enum order), joined with " · ", with no re-sorting on screen.
  - Reason: `QuantityByUnit` and `formatQuantityByUnit` already fix this, so every screen reads the same way on every visit.
- A past Gift is grouped under the current Unit of its Product.
  - Reason: the Sales reads already do this, and the Unit is not stored on the Sale line.
- A missing Unit fails the request instead of falling back to `gram`.
  - Reason: same rule as `require_units` / `UnitMissing` in stock; a Unit is never assumed (Assume nothing).
- An empty period reads a plain "0" with no Unit, and a long figure may break at " · " on the phone.
  - Reason: the owner decided both (Human, decision 1). These states have no approved drawing.

## Risks

- This is a public API break. If the front, `contract.json`, fetch fakes or the OpenAPI snapshot are not all updated in the same change, Home or Analysis render nothing or fail.
- The new Unit read could add a query per Product or per period. It has to be one batched read per request, or the statement count grows with history.
- E2e tests that use "0 g" as a landmark go red. They must be migrated, not satisfied by putting the old text back (D-69509906).
- A mixed figure that wraps could break inside "1,5 kg" or push the card sideways on narrow phones if the non-breaking unit is lost.

## Screens

The task touches the UI (Home Week and Month, and Analysis). The screens come from the design stage.

## Slices

### gifted-quantity-by-unit

#### Acceptance criteria

- The Panel (Week, Month) and `/analysis` (week rows, month rows, month header) carry `quantity_gifted_by_unit` built with `QuantityByUnit`, and no `quantity_gifted`. The Analysis per-Product rows keep theirs.
- Units are read through a new results port in one batched read per request; a missing Unit never becomes `gram`.
- Home Week and Month and Analysis render the figure with `formatQuantityByUnit`: "1,5 kg · 3 u" for a mixed business, "3,5 g" for a gram business and "0" for a period with no Gifts.
- On the phone, a long figure moves below its label first, then breaks only at " · ". Nothing scrolls sideways at 320 px or 246 px.
- Home Week and Month equal the matching Analysis week row, month row and month header.
- The contract, fakes and OpenAPI follow. The `front-exclude.json` entry is removed. The e2e "0 g" expectations are migrated. The PR lists the known gaps and carries `Breaking-API:`.

#### Risks

- public-api-break
- statement-count-growth
- e2e-landmark-migration
- narrow-phone-wrapping
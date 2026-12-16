---
status: draft
---
## Goal
A seller reads every stock quantity on the Products list, the Product page (active or archived), See all and All entries in that Product's own Unit ("1,25 kg", "5 u"). They can read their stock as they count it, without converting in their head or mistaking a count of units for grams. This is part 3 of 3 of GH-1378, blocked by #1476, and serves the stock job and the Assume nothing criterion.

## Acceptance criteria
- `VarietyRows` (`figuresOf`), `VarietyStockSection` (entry and withdrawal rows), `ProductStateBlock` (active and archived figure) and `EntriesList` `EntryRows` (See all and All entries) write every stock quantity with `quantityText(quantity, unit)`, using the Unit from the Stock response.
- On those screens, a kilogram Product and a unit Product show their own abbreviation on every stock figure, negative and zero Stock included, and never "g".
- Negative and zero Stock sit in the same place and style as any other figure, with U+2212 for the minus and the abbreviation kept.
- A withdrawal row shows its positive magnitude with exactly one U+2212 in front. A negative Adjustment shows its own sign once. Neither gets a second minus.
- On the Products list the sold-out line is chosen only by `soldOutWordingFor(unit)`: a gram Product reads "No grams" and "No grams since dd/mm", every other Unit reads "Out" and "Out since dd/mm". A Product's page, active or archived, shows no sold-out line.
- A gram Product shows no visible difference in text or figures, "No grams since" included. The only change is the invisible non-breaking space before "g".
- A figure's number and abbreviation never split across lines.
- Thousands grouping is decided only in `withThousands`, and no test or screen hand-writes a dotted figure.
- No code reads a missing Unit as gram: no `?? 'gram'`, and no fallback to `formatGrams` for a Product whose Unit the API sent.
- An unreadable quantity in a Stock answer is refused in `web/src/api/stock.ts` as `UnreadableAnswer`, and every listed screen shows the generic error state. No render path under `web/src/screens` throws on an API figure.
- `web/src/architecture/quantityImports.test.ts` exists and enforces these rules:
  - `QUANTITY_FILES` = VarietyRows, VarietyStockSection, ProductStateBlock, and the list can only grow.
  - The sweep of `screens/varieties/` fails on any `formatGrams` or `formatQuantity` import from `format/money` outside `ALLOWED_UNTIL`.
  - `ALLOWED_UNTIL` can only shrink: VarietyThresholdSection and VarietyRemoval until #1377, PriceRows until GH-390.
  - EntriesList is pinned to exactly one `formatGrams` import.
- `^src/format/quantity\.ts$` and `^src/domain/units\.ts$` are removed from `web/scripts/docs/front-exclude.json`.
- `web/e2e/withdrawals.spec.ts:75` expects `/−1\sg/`, no old text is put back for any locator, and the whole e2e suite is green.
- Testing Library tests with fetch faked use a kilogram Product and a unit Product on these screens: the Products list (phone Stock view and computer), the Product page stock section, See all, All entries and the archived page. They cover:
  - the abbreviation;
  - negative and zero Stock;
  - a withdrawal minus;
  - "Out" and "Out since dd/mm";
  - the unchanged gram reading, including "No grams since";
  - the `UnreadableAnswer` generic error state.
- `docs/product/quantity.md` and the CONTEXT.md Unit entry describe what shipped. They also carry the notes for #1376 (`EntriesList.tsx:171` still uses `formatGrams`) and #1377 (`api/panel.ts` needs the same quantity check).

## Out of scope
- Letting a seller choose a Unit.
- The EntriesList delete confirmation at line 171 (#1376).
- VarietyThresholdSection and VarietyRemoval, and Home's panel with its quantity check in `api/panel.ts` (#1377).
- The Bulk minimum on PriceRows (GH-390).
- Any new wording beyond "Out" and "Out since dd/mm".
- Any sold-out line on a Product's page.

## Decisions
- For a gram Product, "reads exactly as today" allows the space between the figure and "g" to become a non-breaking space.
  - Reason: `formatQuantity` writes a hard space so a figure never splits, and the e2e migration to `/−1\sg/` depends on it. Nobody can see the difference.
- When one quantity is unreadable, the whole Stock read fails into the generic error state; no single row fails on its own.
  - Reason: a dropped or blank row would let the seller think a Product has no stock, and nobody has drawn a per-row error state.
- A non-gram Product page may mix units until #1376, #1377 and GH-390 ship.
  - Reason: every Product is in gram today and no screen lets a seller choose a Unit, so nobody sees the mix. Pulling those places in would widen scope.

## Risks
- The non-breaking space may break other e2e locators that use a plain space. The full suite run must find them, and each one must be migrated in this task without putting old text back (D-69509906).
- Withdrawal rows from the movements response must carry `unit`. If a type still marks it optional, the part must not fall back to gram.

## Screens
The screens come from the design stage. The only visible change is the Unit abbreviation on existing figures.

## Slices
### stock-figures-in-unit
#### Acceptance criteria
- Every stock figure on the Products list, the Product page stock section and state block (active and archived), See all and All entries is written with `quantityText` and its Product's Unit. A kilogram Product and a unit Product never show "g".
- A gram Product shows no visible change. The sold-out wording is chosen only by `soldOutWordingFor(unit)` and appears only on the Products list.
- An unreadable quantity shows the generic error state on every listed screen.
- `quantityImports.test.ts` enforces `QUANTITY_FILES`, `ALLOWED_UNTIL` and the single EntriesList `formatGrams` import. Both entries are removed from front-exclude.json. The e2e suite is green with `/−1\sg/`.
- `quantity.md` and the CONTEXT.md Unit entry describe what shipped, with the notes for #1376 and #1377.
#### Risks
- e2e-locators-on-hard-space
- withdrawal-row-unit-optional
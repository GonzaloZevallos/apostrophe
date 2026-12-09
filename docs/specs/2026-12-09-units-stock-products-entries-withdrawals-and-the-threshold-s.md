---
status: draft
---
## Goal

Show each Product's own Unit on every stock screen, so a seller reads every quantity right the first time and a business that sells by the kilo, the litre or the piece is never shown grams. This is part 9 of 12 of GH-390 and is read-only: it shows the Unit each Product already has. A business in grams, which is every business today, reads exactly as before.

## Acceptance criteria

- Stock entry, Stock withdrawal (per line), stock-per-Product and Low-stock threshold responses carry the Product's `unit`.
- Any figure on the wire that sums quantities across Products is a `*_by_unit` list built from `QuantityByUnit`.
- On the Products list, the Product page stock section, "All entries", the withdrawal detail and facts, the threshold section, the stock summary line and Home's low-stock line, every quantity of a kilogram or unit Product shows that Product's unit abbreviation. None shows "g", a gram figure or the word "grams".
- Every quantity string on those screens is built by `formatQuantity(h, unit)`, and each abbreviation comes from one copy key per Unit.
- A line covering Products of different units shows one figure per unit, in the server's order. A single-unit business sees one figure.
- Home's low-stock line names each Product with its own quantity in its own unit.
- Each withdrawal line, and its pending part ("and N … without cost"), uses its own Product's unit. A total that already existed, the delete confirmation included, becomes one figure per unit. No new total is added.
- Lines that name grams in words ("No grams since dd/mm", "You are warned below …", "It has … today", the entry and withdrawal delete confirmations) keep today's text for a gram Product. Every other Unit uses one neutral copy key that names no unit by word.
- Every quantity field on those screens takes its keyboard from `inputModeFor(unit)`.
- A field that already named a unit names the Product's unit instead. A field that named none gets no new label.
- Too many decimals keeps the existing `quantity.too_many_decimals` refusal, with no new copy.
- An Archived product's read-only page, past entries and withdrawal lines show its unit like an active Product's.
- A gram business sees the same text as today, character for character. Existing front tests pass without changing their expected text.
- Every e2e locator that relied on a changed quantity text is migrated, and no element is put back, visible or hidden, to satisfy one (D-69509906).
- Testing Library tests cover each screen with a kilogram and a unit Product, including a summary line that mixes units and a withdrawal with lines of two units.

## Out of scope

- Choosing or editing a Product's unit.
- Checking withdrawal quantities against the Unit (#1340).
- Home's Week and Month panel, Analysis, Profit's "and N g without cost", grams given and Margin figures.
- Sale lines and New sale.
- The Catalog and Pinned catalog.
- Storing quantities in hundredths (ADR-0056).
- A new summary line, or showing the all-Stock total on a screen.

## Decisions

- Lines that name grams in words keep today's text for a gram Product and use one neutral copy key for every other Unit.
  - Reason: changing them for everyone breaks the rule that a gram business reads exactly as today, and leaving them breaks the rule that no non-gram Product shows grams.
- The "stock summary line" means an existing line that combines quantities of several Products. No new summary line is created, and the API's all-Stock total stays off every screen while becoming a `*_by_unit` list.
  - Reason: the interview asked for no new totals, and stock.md says no screen shows the total.
- Withdrawal and entry delete confirmations that name a quantity are in scope.
  - Reason: they belong to the withdrawal detail and entries flows listed in the request, and leaving them would show grams for a kilogram Product.
- The glossary terms Stock, Low-stock threshold and Unit are updated by this part.
  - Reason: this is the part that delivers the display, so their "grams" wording stops being true here.

## Risks

Missing a quantity string on an in-scope screen would leave a gram figure for a non-gram Product. The Testing Library matrix with kilogram and unit Products is the guard.
e2e locators that match quantity text may break. They are migrated in the same task, never satisfied by putting an element back.
A summary line that adds quantities in the front would sum across units. Cross-Product figures must come from `*_by_unit`.

## Screens

The screens come from the design stage.

## Slices

### units-on-stock-screens

#### Acceptance criteria

- Stock responses carry the Product's `unit`, and cross-Product sums are `*_by_unit` lists.
- Every quantity on the in-scope stock screens and Home's low-stock line goes through `formatQuantity(h, unit)` and shows the Product's unit for kilogram and unit Products.
- Lines with different units show one figure per unit, and no quantities of different units are ever added.
- Quantity fields take their keyboard from `inputModeFor(unit)`. Fields that named a unit name the Product's unit.
- Lines that name grams in words keep today's text for gram Products and use one neutral key for other Units.
- A gram business reads exactly as today, and every affected e2e locator is migrated (D-69509906).

#### Risks

- missed-quantity-string
- e2e-locator-migration
- cross-unit-sum

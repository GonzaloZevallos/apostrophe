---
status: draft
---
## Goal

Give every Product a Unit and add one shared refusal for quantity decimals, without changing anything a seller sees or does. This is part 1 of GH-390 and the groundwork for businesses that sell by the piece, the liter or the meter (criterion 4, Assume nothing). Every existing and new Product is gram, and today's books stay exactly as they are.

## Acceptance criteria

- `app/shared/unit.py` defines `Unit` with the keys unit, gram, kilogram, liter, milliliter, meter and centimeter, with decimals 0, 2, 2, 2, 0, 2, 0, plus `step_hundredths`, `admits` and `check`. A pytest test pins this table.
- `app/shared/quantity.py` defines `QuantityTooManyDecimals(InvalidQuantity)` with code `quantity.too_many_decimals` and a fixed message that never carries the value entered. It also defines `QuantityByUnit`: items in enum order, zero amounts dropped.
- `app/shared/quantity.py` imports nothing from `app/shared/unit.py`, and a test in tests/architecture proves it.
- Every route that takes a quantity (Products, Stock, Sales) answers `quantity.too_many_decimals` for too many decimals. A non-number still answers `grams.invalid`, and `money.too_many_decimals` is unchanged.
- The front (`web/src/api/refusals.ts`, `web/src/format/parse.ts`) reads `quantity.too_many_decimals`, and every field shows the same text as before.
- A migration numbered after 0036 adds `variety.unit` and sets every existing row, Archived Products included, to `gram`. It adds no check constraint, and its downgrade is a native drop_column.
- Child tables (price_entry, sale_line, stock_entry, withdrawal line, customer_type_price, threshold and catalog rows) keep their row counts and `variety_id` multisets. Variety's constraint and index names are unchanged.
- An insert without `unit` fails, unless the fallback shipped. In that case the PR says so and drops this test.
- The domain `Product.unit: Unit` is required, with no default. Every creator passes `Unit.GRAM` explicitly: New product, Onboarding, the Spreadsheet import and the test factories.
- `GET /api/products` and `GET /api/products/{id}` return `unit`, and OpenAPI lists the seven keys. Create does not accept `unit`.
- The M3 migration comparator, test_naming and the Gate pass.

## Out of scope

- Choosing a unit when creating or editing a Product.
- Showing a unit on any screen.
- Validating a quantity against the Product's unit in routes.
- Per-unit sums on any read.
- Catalog or Pinned catalog changes.
- Better decimal wording per unit.
- `unit` on Sale lines, Stock entries, withdrawals or the Archived list.

## Decisions

- Only `GET /api/products` and `GET /api/products/{id}` return `unit` in this part.
  - Reason: no other read needs the unit until a later part shows or validates it there, so adding it now would be scope without value.
- A `unit` sent on create gets the same treatment as any unknown field, with no special case, and the new Product is gram.
  - Reason: the part that lets a seller choose a unit defines what create accepts.
- The decimals refusal switches on the Products, Stock and Sales routes at the same time, and each field keeps its current text.
  - Reason: a mixed state would give the same mistake two codes, and the seller must notice nothing.
- If dropping the migration default breaks a foreign key, the default may stay as a last resort. The PR says so and drops the "insert without unit fails" test.
  - Reason: every creator writes gram explicitly, so the default would only be a safety net, not a behaviour.
- Gram is the unit of every new Product until a later part of GH-390.
  - Reason: this is a temporary step that keeps today's behaviour, not a lasting default.

## Risks

- Dropping the default may rebuild `variety` under batch mode and break foreign keys from child tables. The guard is the row-count and multiset tests, plus the fallback.
- A quantity route missed in the refusal switch would leave two codes for the same mistake. The guard is a test on each of the Products, Stock and Sales routes.

## Screens

none

## Slices

### units-kernel-and-product-unit

#### Acceptance criteria

- The Unit enum and its decimals table, `QuantityTooManyDecimals`, `QuantityByUnit` and the import-isolation test are in place.
- The migration sets every Product to gram and keeps child tables, constraint names and index names intact.
- Products list and detail return `unit`, every creator passes `Unit.GRAM`, and create does not accept `unit`.
- The Products, Stock and Sales routes answer `quantity.too_many_decimals` for too many decimals, and the front shows unchanged text.

#### Risks

- variety-rebuild-breaks-foreign-key
- refusal-route-missed
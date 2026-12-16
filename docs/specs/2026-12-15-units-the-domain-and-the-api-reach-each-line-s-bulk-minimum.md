---
status: draft
---
## Goal

Seller groundwork: the server computes the Bulk basis of a Sale per Unit, so lines in different Units never count toward each other's Bulk minimum (owner's decision of 2026-12-08). This must merge before a second Unit can exist (#1347). Every Product is in gram today, so nothing a seller sees changes, and every single-Unit Sale is priced exactly as before.

## Acceptance criteria

- `bulk_basis(lines)` returns a `QuantityByUnit` grouping the counted lines by Unit. Counted lines are unchanged: not a Gift, no Special price, a bulk price on the quote, and a quantity above 0. The sums are exact hundredths, with no rounding and no conversion.
- `QuantityByUnit.of(unit)` returns `Quantity(0)` for an absent Unit and for a Unit whose lines summed to zero.
- Gram and kilogram lines are summed apart.
- `LineRequest` has a required `unit: Unit` with no default. `Sale.record` computes the basis once, and each line is priced with `basis.of(request.unit)`. `price_line` keeps `bulk_basis: Quantity` and stays the only place that refuses.
- `record_sale` takes each line's Unit from the same `VarietyPricing` that gave the quote. `import_port.check_sales` uses `pricing.unit`, falling back to `book.unit`, with no Unit literal in that file. `price_book` defines `SPREADSHEET_UNIT = Unit.GRAM`, and `PlannedPriceBook` exposes `unit`.
- With List 14000, Bulk 13000 and a minimum of 10 (1000 hundredths) on A and B in gram and G in unit, both in the domain and through `POST /api/sales`:
  - 5 g A + 5 u G gives both lines at list price.
  - 5 g A + 5 g B + 5 u G gives A and B at bulk price and G at list price.
  - 10 u G + 5 g A gives G at bulk price and A at list price.
- Every existing pricing-matrix case passes unchanged, and no matrix rows are added.
- `docs/product/sales.md` says "por Unit" in its Bulk basis section and in its "Bulk minimum de la venta entera" criteria, with the three mixed examples. The "Límite conocido (#390)" bullet is replaced.
- No copy, control or route is added, and no generated docs are touched.
- `mypy --strict`, `ruff`, checks and pytest pass, with nothing silenced.

## Out of scope

- Splitting the New sale preview (`bulkBasis` in `web/`) by Unit.
- Checking the Bulk minimum and the Low-stock threshold against a new Unit (#1450).
- Any Unit picker or screen change (#1347).
- Repricing or migrating Sales already recorded.

## Decisions

- The glossary entries Bulk basis, Bulk minimum, Bulk price and Sale line change to say "per Unit".
  - Reason: all four describe the basis as the whole Sale, which stops being true on the server with this part.
- The per-Unit rule is consolidated in its own capability file, `docs/product/bulk-basis.md`, while `sales.md` keeps the pricing reference and is edited by the build.
  - Reason: it is the glossary concept this task changes, and `sales.md` stays where a Sale's pricing is read.
- The ADR of 2026-12-08 is applied as written, without an amendment finding.
  - Reason: it already named the per-Unit split as deferred work, and this part builds it.

## Risks

- Until the front `bulkBasis` is split by Unit, the New sale preview and the saved Sale could diverge on a mixed-Unit Sale. This is harmless while every Product is in gram, but #1347 must not ship before the front split.

## Screens

none

## Slices

### per-unit-bulk-basis

#### Acceptance criteria

- `bulk_basis` returns a `QuantityByUnit`, and each line is priced with `basis.of(its Unit)`, which is 0 for an absent or zero-sum Unit.
- The three mixed examples price as specified in the domain and through `POST /api/sales`.
- Every existing pricing-matrix case passes unchanged.
- `sales.md` states the rule per Unit with the three examples.
- `mypy --strict`, `ruff`, checks and pytest pass, with nothing silenced.

#### Risks

- front-preview-sums-across-units
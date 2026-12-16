---
status: draft
---
## Goal

Pin, in the shared pricing matrix and both test harnesses, the rule that New sale's preview sums the Bulk basis per Unit and that a line with no valid Unit never takes Bulk. Then close the four docs that still describe the old gap. This is for whoever changes Bulk pricing next: the web preview and the server can't drift apart again without a failing test. Nothing a seller sees changes.

## Acceptance criteria

- `web/src/sales/pricing-matrix.json` has a top-level `preview` key with three cases:
  - a no-Unit line at its Bulk minimum stays at list;
  - a no-Unit line adds nothing to a gram line's sum;
  - a Gift and a Special price with no Unit keep their prices.
- Every `preview` case has a reason that is not blank, every line has `unit` null, and each case states its expected Pricing rule and price per line.
- `web/src/sales/pricing.test.ts` prices every `preview` case through `priceLines`, with products built by `aProduct` and `unit` deleted from the built object. The results match each case's expected values.
- `tests/sales/test_pricing_matrix.py`:
  - lists `preview` in `KNOWN_KEYS`;
  - validates it with `_check_preview`, which mirrors `_check_rows`;
  - has parametrized negative tests that reject a line with a Unit, an empty reason, a blank reason and a missing reason;
  - never prices `preview`.
- `docs/product/quantity.md` no longer has an open "Hueco conocido: la Bulk basis suma Units distintas" section or a pending "Bulk basis por Unit" item.
- `docs/product/sale-in-progress.md` describes the Bulk basis per Unit:
  - each line and row reads the sum of its own Product's Unit;
  - a line with no valid Unit never takes Bulk and adds to no sum;
  - the row step adds only to its Product's own Unit, and only with a Bulk price and a valid Unit.
- `docs/product/sales.md`: case 74 no longer says the preview follows in part 2, and the "Límite conocido (parte 2 de GH-1393)" item reads as resolved.
- `docs/adr/20261208-the-bulk-minimum-is-reached-by-the-whole-sale.md`:
  - replaces "Límite conocido" with "Resuelto en GH-1393", describing `bulk_basis` as a `QuantityByUnit`, `bulkBasis` as a per-Unit map read through `basisOf`, and `rowPrices` adding its step only to its Product's Unit;
  - keeps its summary and status unchanged.
- No copy, control, route or server code is added. `docs/product/bulk-basis.md`, `decisiones.md` and generated docs are unchanged by this task.
- vitest, pytest and the docs check pass.

## Out of scope

- Any change to how Bulk is priced, on the server or in the preview.
- Any copy, control, route or server code.
- Editing `docs/product/bulk-basis.md`. The PM updates it with this approval.
- Editing `decisiones.md` or any generated doc.
- A new ADR or a status change to the existing one.

## Decisions

- Each `preview` case declares its expected Pricing rule and price per line, and vitest asserts them.
  - Reason: a case that only proves pricing doesn't throw would not catch the preview drifting from the server, which is the job.
- The PM, not the builder, closes the stale "Límite conocido" line in `bulk-basis.md` and records #1450 as shipped.
  - Reason: the request reserves that file for the PM, and it would otherwise keep saying the preview adds Units together.

## Risks

Deleting `unit` from the object `aProduct` builds must reach the `Object.hasOwn` branch of `productUnitOf`. A harness that instead sets an invalid string or casts would test a different path.
The doc edits must stay in Rioplatense Spanish and must not reword the ADR summary.

## Screens

none

## Slices

### preview-matrix-and-docs

#### Acceptance criteria

- The `preview` matrix key has the three no-Unit cases. Each has a reason that is not blank, `unit` null on every line, and its expected Pricing rule and price per line.
- vitest prices every `preview` case through `priceLines` and matches its expected values.
- pytest accepts `preview` and rejects a line with a Unit, an empty reason, a blank reason and a missing reason. It never prices `preview`.
- `quantity.md`, `sale-in-progress.md`, `sales.md` and the ADR describe the Bulk basis per Unit, and none says the preview is still pending.
- No copy, control, route or server code is added. `bulk-basis.md`, `decisiones.md` and generated docs are untouched.

#### Risks

- none
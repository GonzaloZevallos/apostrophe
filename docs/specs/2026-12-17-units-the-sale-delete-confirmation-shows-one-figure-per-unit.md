---
status: draft
---
## Goal

In the Sale detail, the Void confirmation tells the seller what goes back to Stock in each Product's own Unit, one figure per Unit and never added together. When no figure can be read, it falls back to a true sentence with no number. This lets a seller on the phone check they are voiding the right Sale before an action that can't be undone, in any Business and any Unit. Front-end only, part 2 of GH-1596, part of GH-390.

## Acceptance criteria

- The Void confirmation in `VentaDetalle.tsx` never reads `total_quantity` or `formatGrams`.
- `total_quantity` is removed from `SaleDetail` in `web/src/api/sales.ts`, with its header comment corrected. `total_quantity_by_unit` stays required, and the JSON fixtures are unchanged.
- A module-private `stockBackText(value: unknown): string | null` returns null unless every entry is an object with a numeric `quantity` and a known Unit key. The key check comes from an exported domain guard or from the keys of `UNIT_TEXT`, never from a retyped list.
- With readable quantities, the sentence is `deleteSaleConfirm(money, day, quantity)`, with `quantity` from `formatQuantityByUnit` in server order joined with " · ". `formatQuantityByUnit` is unchanged.
- With null or "", the sentence is `deleteSaleConfirmNoQuantity(money, day)` = "Delete the sale of $X from dd/mm? Its stock goes back."
- "This can't be undone", "Yes, void" and "No, keep it" are unchanged, and "Yes, void" is always enabled. The screen never fails because of the figure.
- In `web/src/copy/sales.ts`, `deleteSaleConfirm`'s third parameter is renamed to `quantity` with the same text. `deleteSaleConfirmNoQuantity` is added. The sample-argument registry has entries for both. `i18n:types`, `i18n:baseline` and `i18n:pseudo` are regenerated in that order.
- `StubSaleDetail` and both stubs in `statesSales.ts` no longer carry `total_quantity`, and the comment at `NuevaVenta.test.tsx:173` is corrected.
- Testing Library tests through the Sale detail, with the API faked at fetch, cover:
  - kg ("1,5 kg go back to stock.");
  - units;
  - grams (exactly "2 g go back to stock.");
  - two Units in server order;
  - the fallback with "Yes, void" enabled for an empty list, an unreadable figure, the field missing, and an unknown Unit.
- e2e: `sales.spec.ts:299` uses `2${NBSP}g` and `payments.spec.ts:177` uses `8${NBSP}g`, with a single `NBSP` constant in `web/e2e/helpers/`. `withdrawals.spec.ts:79` is untouched.
- Criterion 67 of `docs/product/sales.md` reads "fecha, monto y lo que vuelve al Stock, una cifra por Unit" plus the fallback "Its stock goes back.". `docs/product/sale-detail.md` describes the Void confirmation.
- The Gate jobs are green: checks, web (tsc strict, oxlint, nothing silenced), vitest, docs and e2e. `docs/architecture/generated/**` is untouched.

## Out of scope

- The notice after voiding ("Sale deleted · the grams go back to stock"), which belongs to the part that renames the Undo notice.
- Any change to `formatQuantityByUnit` (#1345 depends on it).
- The Stock withdrawal shapes and their confirmation (#1376).
- Any change to what voiding does.

## Decisions

- A Sale with several Units shows one figure per Unit, joined with " · " in server order ("1,5 kg · 3 u go back to stock.").
  - Reason: the glossary forbids adding Units together. " · " is the formatter's own separator and the one the app already uses for figures per Unit, and a comma would clash with the decimal comma. The drawing doesn't cover several Units, so the written rule decides.
- The confirmation and the notice after voiding may briefly disagree about the Unit.
  - Reason: the notice's "grams" already ships today and belongs to another part. Holding back the correct figure before an action that can't be undone would cost more.
- The fallback sentence has no figure, and "Yes, void" stays enabled.
  - Reason: the owner accepted this departure from the `EstadosConfirmar` drawing (Drawing 1: accept, 2026-12-16). It never shows a made-up figure, and Stock comes back either way.

## Risks

Until the part that renames the Undo notice lands, the confirmation can say "kg" while the notice after voiding still says "grams".
Updating e2e locators to the non-breaking space must cover every use (D-69509906), or e2e goes red.

## Screens

The screens come from the design stage. The Void confirmation follows `EstadosConfirmar` ("Antes de borrar"), with the fallback departure the owner accepted.

## Slices

### void-confirmation-per-unit

#### Acceptance criteria

- The Void confirmation shows one figure per Unit in server order, joined with " · ", and never reads `total_quantity`.
- The fallback "Its stock goes back." appears with "Yes, void" enabled for an empty list, an unreadable figure, the field missing, and an unknown Unit.
- `deleteSaleConfirm` (parameter `quantity`) and `deleteSaleConfirmNoQuantity` are in the Copy module, with registry entries and regenerated i18n files.
- `total_quantity` is removed from `SaleDetail` and the stubs. The e2e tests use a shared `NBSP`. The docs for `sales.md` criterion 67 and `sale-detail.md` are updated.
- The Gate jobs checks, web, vitest, docs and e2e are green.

#### Risks

- undo-notice-unit-mismatch
- e2e-nbsp-locators
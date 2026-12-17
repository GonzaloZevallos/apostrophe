---
status: draft
---
## Goal
Deliver a notice that confirms a deleted Sale without naming a measure. It shows when a seller deletes a Sale with Void from its detail or with Undo right after saving it in New sale. Both places read "Sale deleted · its stock goes back" from one Copy module key, so the seller can trust the notice for any Product, whatever its Unit. This is part 1 of GH-1596, inside the Units work (#390). It is front-only.

## Acceptance criteria
- After a Void on the Sale detail, the notice reads exactly "Sale deleted · its stock goes back".
- After an Undo of a Sale saved from New sale, the notice reads exactly "Sale deleted · its stock goes back".
- `common:saleDeletedGramsBack` is renamed to `common:saleDeletedStockBack`, and both notices read that single key. `common:saleDeleted` ("Sale deleted") is unchanged.
- The hand-edited files are `web/src/copy/locales/en/common.json`, `web/src/copy/common.ts`, `web/src/components/feedback.ts`, `web/src/components/AvisoExito.tsx`, `web/src/flash/UndoResultToast.tsx` and only the `UNDO_TOAST` constant of `web/src/screens/ventas/VentaDetalle.tsx`.
- The generated copy outputs are regenerated, in the order `npm run i18n:types`, `npm run i18n:baseline`, `npm run i18n:pseudo`, and never hand-edited.
- These tests are updated to the new key and text: `e2eToastRule.test.ts`, `feedback.test.ts`, `Estados.test.tsx`, `Ventas.test.tsx`, `FlashProvider.test.tsx` and `VentaDetalle.test.tsx`.
- A new Testing Library test, with the API faked at fetch, asserts the notice text after Undo and after a Void for a Sale with lines in `kilogram`, `unit` and `gram`.
- In `web/e2e/pressed.spec.ts:469`, the old notice text becomes "Sale deleted · its stock goes back" and `toHaveCount(0)` stays. Every other e2e use of the old text, in `web/e2e/helpers/` and in the specs, is migrated, and the old text is never put back, visible or hidden.
- A search over `web/src` and `web/e2e` for `saleDeletedGramsBack` and `the grams go back to stock` finds nothing.
- `docs/product/undo.md` reads "Sale deleted · its stock goes back" with `common:saleDeletedStockBack`, and "Sus gramos vuelven al Stock" becomes "Su Stock vuelve".
- Undo still lasts 5 seconds, needs no confirmation and is the same deletion as a Void, and a Home already on screen keeps its figures. The existing tests for this stay green.
- The Gate jobs checks, web, vitest, docs and e2e are green.

## Out of scope
- The Sale delete confirmation, which is the sibling part of GH-1596.
- Other leftover grams wording, which belongs to #1376 and #1377.
- Any Stock figure, Stock rule or other screen.
- Any API, data or backend change.
- `docs/architecture/generated/**`.

## Decisions
- Added metrics M5 to M7 to the Undo capability: the notice text after Undo and after a Void in several Units, zero results for the old key and text, and the existing Undo and Void tests green with only the expected text changed.
  - Reason: the PRD had success criteria but no metrics, and each metric measures one criterion.
- In `docs/product/undo.md`, the existing job says "otra cantidad" instead of "otros gramos", and the out-of-scope line about deleting from the Sale detail now names the shared notice wording as its one exception.
  - Reason: the capability file has to stay true after this task, and criterion 4 applies to its own text too.

## Risks
- An e2e spec or helper might locate the old notice text somewhere the search misses, such as a partial string or a regular expression. Searching for "grams go back" and "saleDeletedGramsBack" across `web/e2e` covers this.
- Running the i18n regeneration out of order could leave the baseline or pseudo-locale stale and turn the checks job red.

## Screens
The screens come from the design stage. The only visible change is the wording of the notice after a Sale is deleted.

## Slices
### sale-deleted-notice-stock-back
#### Acceptance criteria
- Both the Void notice and the Undo notice read "Sale deleted · its stock goes back" from `common:saleDeletedStockBack`, and the generated copy outputs are regenerated in order.
- The unit tests are updated, a new Testing Library test covers Undo and Void across several Units, and every e2e use of the old text is migrated without putting it back.
- A search over `web/src` and `web/e2e` for `saleDeletedGramsBack` and `the grams go back to stock` finds nothing, `docs/product/undo.md` is updated, and the Gate is green.
#### Risks
- e2e-locator-missed
- i18n-regeneration-order
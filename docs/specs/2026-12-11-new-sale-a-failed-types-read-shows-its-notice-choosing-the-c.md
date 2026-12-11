---
status: draft
---
## Goal
Sellers using New sale for a Customer who has a Customer type are protected when that type cannot be read yet or the read failed. A failed read shows one notice under the Customer row. Choosing the same Customer again sends the read again. While the type is unknown, the computer's Products results table shows loading marks instead of prices and refuses to add lines. The sale is never recorded at a price that ignores the Customer's type, and the Sale in progress is not lost.

## Acceptance criteria
- `sales/newSaleView.ts` exports `typesReadNeedsRetry(typeId, read)` as `typeId !== null && typesReadFailure(typeId, read) !== null`. It is built on the same private function as the `failed` view.
- `typesReadNeedsRetry` returns false for no type, for data with the type, and for stale data without the type while fetching. It returns true for settled data without the type, for an error and for a paused read.
- In `NewSaleSheetHost.tsx`, `onChosen` calls `types.refetch()` when `typesReadNeedsRetry` is true, even when the chosen id is already the draft's. No effect keyed on the id refetches.
- While a retry is in flight the view is `typePending`: no notice, loading marks, no Collect.
- Every `failed` view in `NuevaVentaSheet.tsx` draws one notice directly under the Customer row, above search and the Category filter: `SinConexion` for a network cause, `ErrorGenerico` otherwise. Both are used as they exist, with no button and no new copy.
- `SinConexion` is not wrapped in `div.aviso-sin-conexion`, and `offlineBannerSlot.test.tsx` still finds exactly one.
- At most one notice shows at a time. Choosing a Customer without a type, or No customer, clears it.
- `pricedRows` and `ProductResultsTable` take `customerTypeId: number | null | 'pending'`. On `'pending'`, every row's pricing is `'pending'` and `pricedLineOf` is not called.
- With `'pending'`, each row shows `Loading compacto` where its price goes, with no digit, no currency symbol and never "No price".
- With `'pending'`, Enter and Add add nothing. Add carries `aria-disabled` with the existing disabled style.
- At fetch level, a failed types read (network, then server) shows the matching notice under the Customer row and no Collect.
- At fetch level, after a failed read, Change and the same Customer send a second types request, then the type price and Collect appear.
- At fetch level, a settled answer without the type shows the notice. Choosing the same Customer again sends a second request, and an answer holding the type brings the type price and Collect.
- At fetch level, choosing a typed Customer while the first types request is in flight sends exactly one types request.
- A retry leaves the Sale in progress (lines, quantities, Gifts, Special prices, date, shipping, note, how it's paid) unchanged.
- No Copy module key is added. `web/scripts/docs/front-exclude.json` is unchanged. tsc strict, oxlint and vitest pass.

## Out of scope
- New copy, a retry button, and any new look for the price cell.
- Mounting the host, NuevaVentaSheet or ProductResultsTable on a route (the flip of GH-496).
- The rows of New sale's phone view, covered by #1402.
- How lines already in the sale are priced while the type is unknown; part 1 of GH-871 already defines it.

## Decisions
- A failed read shows the same compact loading mark in the table's price cells as a pending read.
  - Reason: the notice under the Customer row is the explanation. A third look would add new copy or a symbol, and the Attention icon belongs only to the notice.
- The notice disappears while a retry is in flight and comes back if the retry fails.
  - Reason: only a `failed` view draws a notice, which keeps "at most one notice" simple. The loading marks show that the tap did something.
- Add looks dimmed with the existing disabled style, and Enter or a tap on Add gives no other feedback.
  - Reason: the loading marks and the notice already explain why, and a message would be new copy.
- A failed view treats lines already in the sale exactly like a pending view.
  - Reason: sale-in-progress.md already defines `typePending` and `failed` together. The job is the same: never show a figure that ignores the type.
- A retry also happens when the read settled without the type, not only when it errored.
  - Reason: `typesReadNeedsRetry` shares its rule with the `failed` view, so every view that shows the notice can be retried by choosing the Customer again.

## Risks
The notice position, the price-cell mark and the dimmed Add are unverified against the drawings until the flip of GH-496.
A refetch tied to an effect on the Customer id would send extra reads and break the "no extra reads" criterion. It must stay in `onChosen`.

## Screens
The screens come from the design stage.

## Slices
### types-read-notice-retry-pending-rows
#### Acceptance criteria
- `typesReadNeedsRetry` is exported, shares the failed view's private function, and passes its six unit cases.
- `onChosen` refetches the types read when `typesReadNeedsRetry` says so, even for the same Customer, never through an effect keyed on the id, and a Customer whose read is still in flight sends exactly one request.
- Every `failed` view shows exactly one `SinConexion` or `ErrorGenerico` under the Customer row, with no button and no new copy. A Customer without a type, or No customer, clears it.
- `pricedRows` and `ProductResultsTable` with `'pending'` show `Loading compacto` with no figure or "No price". Enter and Add add nothing, and Add is `aria-disabled`.
- The fetch-level host tests for network and server failure, retry after failure, retry after a settled answer without the type, and the single in-flight request all pass.
- tsc strict, oxlint and vitest pass. front-exclude.json is unchanged, and no Copy module key is added.
#### Risks
- unverified-against-drawing
- extra-types-reads
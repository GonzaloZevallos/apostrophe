---
status: draft
---
## Goal

In New sale, a seller who picks a Customer with a Customer type must never see or save that Customer's lines at list price while the type is still loading or its read has failed. A Pricing rule is saved with the Sale and never recomputed. This part makes `customerViewOf` work out the Customer type from the Customer types read. A failed read shows a notice under the Customer row. Products results rows show a loading mark while the type is pending. Nothing is routed: the host, `NuevaVentaSheet` and `ProductResultsTable` stay unmounted until the GH-496 flip.

## Acceptance criteria

- `customerViewOf(customerId, chosen, typesRead)` in `web/src/sales/newSaleView.ts` takes `typesRead` as `{ data, status, fetching, cause: 'network'|'server'|null }`.
- For a chosen Customer with a typeId whose type is in the read data, it returns `known` with the type's name, stale data during a refetch included.
- It returns `typePending` when there is no data yet, or when the data lacks the type while fetching.
- It returns `{ kind: 'failed', name, cause }` when the read failed with no data.
- It returns `failed` with cause `'server'` when settled data lacks the type.
- A Customer with no type is `known` and needs no read.
- `customerTypeIdOf` returns `'pending'` for `typePending` and for `failed`.
- `NewSaleSheetHost` builds `typesRead` from its `customerTypesQueryOptions` query. The cause is `'network'` for a `NetworkError` or when `fetchStatus` is `'paused'`, and `'server'` for any other failure.
- `onChosen` calls `types.refetch()` whenever the types query is in error, even when the chosen id is already the draft's. No effect keyed on the id does this.
- A `failed` view draws `SinConexion` under the Customer row for a network cause and `ErrorGenerico` otherwise. There is no retry button and no new copy key.
- While the type is unknown, Collect is not rendered at all, and lines whose price the type could change show the compact loading mark with no digit and no currency symbol.
- While the type is unknown, a Gift line and a Special price line keep showing their price.
- With the Customer types switch off, a typed Customer gets list prices, Collect and no notice, even when the types read is held or failed.
- `pricedRows` in `sales/productRows.ts` and `ProductResultsTable.tsx` accept `customerTypeId: number | null | 'pending'`. On `'pending'` every row shows the compact loading mark where its price goes, with no digit, no currency symbol and no "No price".
- In `ProductResultsTable`, a pending row adds nothing on Enter or Add, and its Add has `aria-disabled`.
- Moving from a pending or failed type to a known type shows no repricing note.
- `newSaleView.test.ts` covers these cases: no type; pending; failed with a network cause; failed with a server cause; found, including stale data while refetching; not found, both settled and fetching.
- `productRows.test.ts` covers the pending case.
- A host test at `fetch` checks three things:
  - with the types read held, there is no Collect and the lines show the loading mark;
  - a failed read shows the notice and no Collect;
  - choosing the same Customer again sends a second types request, after which Collect and the type price appear.
- `web/scripts/docs/front-exclude.json` is unchanged.
- tsc strict, oxlint and vitest pass.

## Out of scope

- A retry button, and any new copy or change to SinConexion or ErrorGenerico.
- Routing New sale or removing any `front-exclude.json` entry. That is the GH-496 flip's job.
- A Design capture or drawing comparison of the loading mark, the notice placement or the switch-off behaviour.
- Server changes.

## Decisions

- A Products results row with a pending Customer type adds nothing on Enter or Add, and its Add has `aria-disabled`.
  - Reason: the table must never add against a price it has not shown, and this matches the existing "No price" row.
- Every `failed` view has a cause by the same network-or-server rule and draws the same notice, a failed Customer read included.
  - Reason: `failed` takes one shape, and the old failed Customer read left a loading mark that never ended.
- The Customer types switch-off rule is applied in one pure place chosen at build time, not inside `customerViewOf`'s requested signature.
  - Reason: the requested signature does not see the switch, and a disabled rule must never hold the Sale.
- Gift and Special price lines keep their price while the type is pending, through `pricing.ts` only.
  - Reason: a Customer type can never change them, and showing the mark there would tell the seller something false.
- Retrying is done only by choosing the Customer again (Change, then the same Customer).
  - Reason: the PM decided there is no retry button, and the Offline notice neither promises nor offers a retry.

## Risks

Keeping Gift and Special price lines priced while the Customer is pending changes the current rule that `priceSale` runs only with the Customer known. A mistake there could show figures that depend on the type.
The loading mark, the notice placement and the switch-off behaviour have not been checked against an approved drawing, and no route mounts them until the flip.

## Screens

The screens come from the design stage. This part changes only screens that are not routed yet (the New sale Sheet and the desktop Products results table), so there is no Screen image or Design capture until the GH-496 flip.

## Slices

### customer-type-read-in-new-sale

#### Acceptance criteria

- `customerViewOf` returns `known`, `typePending` or `failed` (with a cause) from `typesRead` as specified, and `customerTypeIdOf` gives `'pending'` for `typePending` and `failed`.
- The host builds `typesRead` with the network-or-server cause rule and refetches in `onChosen` when the types query is in error.
- A `failed` view shows SinConexion or ErrorGenerico under the Customer row, with no retry button and no new copy.
- While the type is unknown there is no Collect, type-dependent lines show the loading mark, and Gift and Special price lines keep their price.
- With the Customer types switch off, a typed Customer gets list prices, Collect and no notice.
- `pricedRows` and `ProductResultsTable` accept `'pending'`: rows show the loading mark, no "No price", and Enter or Add adds nothing.
- The unit, component and host tests listed in the Spec pass under tsc strict, oxlint and vitest, and `front-exclude.json` is unchanged.

#### Risks

- pending-pricing-exception
- unverified-against-drawing
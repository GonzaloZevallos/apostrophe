---
status: draft
---
## Goal

On Products, the seller sees the Products rows and the "catalog can't be published yet" line arrive together, so the list never shifts under their thumb and they know straight away whether customers can get today's catalog. Every view that draws Publish catalog holds its content area busy until the publish readiness read answers, or until a bounded wait, `READINESS_WAIT_MS`, runs out. Views without the button never wait. This is front-end only. It is part 2 of GH-1285 and delivers criterion 16's read gate in pinned-catalog.md.

## Acceptance criteria

- `usePublishFromProducts.ts` exports `READINESS_WAIT_MS`, and `PublishFromProducts` has `settled: boolean`.
- `settled` becomes true when the readiness query (`keys.pinnedCatalogReadiness()`) succeeds or fails, or when `READINESS_WAIT_MS` has passed since mount. The timer is cleared on unmount.
- Once `settled` is true, it stays true for that Products visit: a refetch (even a failed one) or a Catalog → Stock → Catalog switch never makes the rows busy again.
- `showsData.ts` exports `publishGated(view)`, which returns the view with `ready = view.ready && view.publish.settled`, and has a plain unit test in `ProductsPhoneBodies.test.tsx`.
- On the phone, the Catalog view passes `publishGated(view)` to `ProductsNotices` and `CatalogBody`. Stock gets the ungated view.
- On the computer, the layout is always gated.
- While waiting, the content area is `aria-busy` with the existing Products loading look. The Publish catalog button is drawn and can be tapped from the first paint.
- With readiness held, the Catalog view stays `aria-busy` until the read is released, then the line and the rows appear together (vitest).
- With readiness rejected, the rows are released at once (vitest).
- With a readiness read that never resolves, the rows are released at `READINESS_WAIT_MS` with no line, and resolving it later as not-ready shows the line (vitest, fake timers advanced by `READINESS_WAIT_MS`, never by a number written in the test).
- With readiness held, the Stock view is not `aria-busy` once products and stock answer (vitest).
- A segment switch (replace navigation) within 3 s of a successful publish keeps the 'Catalog published' toast (vitest).
- With not ready, tapping opens Settings → Integrations (vitest).
- With nothing that qualifies, the line 'Add a product with a price and its stock' shows from its single source `products:publish.nothingToOffer`, with unchanged text (vitest).
- A products or stock failure still shows at once. The error state is unchanged.
- web, vitest, e2e and docs are green, including the Mobile check on the existing Productos/ProductosOscuro cells. A red cell is reported (row, theme, check, measurement) in the PR and on GH-1285, and nothing is widened.
- A case-insensitive search for the retired link's text over `web/src` and `web/e2e` returns nothing, and the PR records it.
- The PR names `READINESS_WAIT_MS`. Only pinned-catalog.md states its value, once.

## Out of scope

- Any change to what the Publish catalog button does.
- A new rule about the not-ready line appearing next to a products or stock error.
- Any new drawing, text or loading look.
- New Products WalkStates and the content-shift measurement (later parts of GH-1285).
- Making the Stock view wait on the readiness read.
- Back-end changes.

## Decisions

- During the wait, the content area reuses the existing Products loading look.
  - Reason: nothing new to draw or approve, and the job only needs the rows and the line to arrive together.
- `settled` is a latch: once true, it stays true for the Products visit, through refetches and segment switches.
  - Reason: the job is that the list never moves under the seller's thumb, and blinking back to busy would break it.
- Coming back to Products is a new visit that waits only if the readiness read has no answer yet.
  - Reason: a cached answer, success or failure, already settles the wait, so there is nothing to wait for.
- A failed readiness read shows no line, the same as the hung case.
  - Reason: the readiness shown is the last successful read, and a failure must never block Products.
- In the hung case, a not-ready line arriving after `READINESS_WAIT_MS` may push the rows down.
  - Reason: a bounded wait costs less than an unbounded one, and the PM accepts the shift only for that case.

## Risks

The existing loading look and the error state next to a pending readiness read were not checked against the approved drawing. If they differ, the owner decides.
An existing Mobile check cell on Productos or ProductosOscuro may turn red because of the gate. It must be reported and wait for the owner, never widened.
The zero-hit search for the retired link's text depends on the copy strings `mandarCatalogo` and the Onboarding line having been removed by another part of GH-1285.
A latch built wrongly (deriving `settled` from the current query status) would make the rows busy again on a refetch.

## Screens

The screens come from the design stage.

## Slices

### products-readiness-gate

#### Acceptance criteria

- `READINESS_WAIT_MS` is exported, and `settled` is a latch set by a readiness answer (success or failure) or by `READINESS_WAIT_MS` after mount, with the timer cleared on unmount.
- `publishGated(view)` gates the Catalog view on the phone and the whole computer layout. Stock stays ungated. A unit test covers `publishGated`.
- The listed `PublishCatalog.test.tsx` cases pass: readiness held, rejected, never resolving, Stock not waiting, toast surviving a segment switch, not ready opening Integrations, and the nothing-to-offer line.
- web, vitest, e2e and docs are green, including the Mobile check on the existing Productos/ProductosOscuro cells, with nothing widened.
- The search for the retired link's text over `web/src` and `web/e2e` returns 0 hits, and the PR names `READINESS_WAIT_MS`.

#### Risks

- unverified-loading-look-against-drawing
- mobile-check-cell-turns-red
- send-catalog-search-depends-on-copy-removal
- latch-regresses-on-refetch
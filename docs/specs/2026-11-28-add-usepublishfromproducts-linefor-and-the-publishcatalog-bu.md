---
status: draft
---
## Goal

Build the parts of a "Publish catalog" button for the Products screen, without wiring them in: the hook `usePublishFromProducts`, the pure function `lineFor`, the leaf `PublishCatalog` and its copy in the `products` namespace. These serve the seller who has just changed Products, prices or stock and wants to publish the Catalog in one tap. If it can't go out, the seller sees one plain line saying why and what to do next. No screen shows these parts yet. The wiring part will put them on Products with nothing left to decide.

## Acceptance criteria

- `lineFor` unit tests cover the whole precedence table: not ready, then nothing to offer, then the last tap outcome (refused, offline, failed), then none. This includes a refused outcome followed by readiness flipping to not ready, where not ready wins.
- At the fetch seam, through a harness that renders `PublishCatalog` with the hook, a successful Publish makes exactly one POST and shows the "Catalog published" toast with no line.
- A refused Publish shows the refusal text as the line.
- A NetworkError on the POST shows the "No connection" line.
- With `not_tested` the "No bot is set up for the catalog: add it in Integrations." line shows before any tap. With `channel_missing` the "The catalog channel is not set up: add it in Integrations." line shows before any tap. In both cases a tap navigates to `SETTINGS_INTEGRATIONS` with no POST.
- When the first-run checklist says nothing qualifies, the "Add a product with a price and its stock" line shows and there is no POST.
- A `/first-run` read that fails, is held, or does not return a checklist never stops a tap: the tap still POSTs.
- A tap before the readiness read answers shows "Publishing…" with `aria-busy`, then branches on what the read returned.
- A readiness read that fails after a tap shows the connection line, brings the label back to "Publish catalog", makes no POST and does not navigate.
- A failed readiness read with no tap shows no line.
- Two taps in one act make exactly one POST.
- The button is never disabled in any state, and no state shows a token, chat id or bot name.
- The keys `publish.button`, `publish.pending`, `publish.notReady.noBot`, `publish.notReady.noChannel` and `publish.nothingToOffer` exist in the `products` namespace with en-XA, the generated types and `en.baseline.json`. The copy parity, unused-key and en-XA checks pass without being widened.
- `usePublishFromProducts.ts` and `PublishCatalog.tsx` are imported only by their tests and are listed in `web/scripts/docs/front-exclude.json`.
- tsc, oxlint, all of vitest (architecture and `productsFiles.test.ts` included) and the docs check pass.
- The diff does not touch `SendCatalog.tsx`, `Variedades.tsx` or any e2e test.

## Out of scope

- Wiring the button into Products or any route, and the design check that comes with it.
- Removing the Send catalog link and migrating its uses.
- Any e2e change.
- Any change to Settings rows or front addresses.
- Any change to Publish on the Catalog screen or to Upkeep.

## Decisions

- With nothing to offer, the Products button sends nothing and shows its own line. It does not publish the empty Catalog the way Publish on the Catalog screen does.
  - Reason: sending an empty Catalog does not serve the job; the seller needs to know what to add.
- When it is not ready, the button is never disabled: a tap navigates to Integrations, and the reason shows before the tap.
  - Reason: the seller must never get stuck on a disabled button, and the Test send before Publish is kept by sending the seller to where that Test send happens.
- A failed or pending `/first-run` read counts as "something qualifies" and never stops the POST.
  - Reason: an auxiliary read must not block publishing; only readiness or a real nothing_qualifies answer stops it.
- A line from a tap stays until the next tap, and not ready always wins over an older tap outcome.
  - Reason: the line must describe the current state; an old refusal must not hide that the bot or the channel is now missing.
- This part ships unwired and is listed in `front-exclude.json`.
  - Reason: owner rule D-62e6dc23; the wiring part removes the entries.

## Risks

`PRODUCTS_FILES` may reject a file that nothing imports. If so, that entry waits for the wiring part.
The unused-key check may reject the new keys. If so, add a test that renders them. Never widen the check.
Someone may "align" this button with `PinPublish` and copy its try/catch, which would duplicate the failure mapping outside `usePublishCatalog`.

## Screens

none

## Slices

### publish-catalog-pieces-unwired

#### Acceptance criteria

- `lineFor` is pure and covers the whole precedence table: not ready, then nothing to offer, then refused, offline or failed, then none.
- The harness of the hook with `PublishCatalog` covers the 12 fetch-seam cases: success, refused, NetworkError on the POST, `not_tested` and `channel_missing` (each with navigation and no POST), nothing_qualifies, `/first-run` failing or held, `/first-run` not a checklist, tap before readiness answers, readiness failing after a tap, failed read with no tap, two taps in one act, never disabled.
- The five `products:publish.*` keys exist with en-XA, the generated types and `en.baseline.json`.
- Both modules are in `front-exclude.json`, and tsc, oxlint, vitest and the docs check pass without widening any check.
- `SendCatalog.tsx`, `Variedades.tsx` and the e2e tests are untouched.

#### Risks

- products-files-rejects-unimported
- unused-key-check-rejects-new-keys
- duplicated-publish-failure-mapping

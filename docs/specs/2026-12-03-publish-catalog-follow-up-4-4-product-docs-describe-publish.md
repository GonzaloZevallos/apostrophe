---
status: draft
---
## Goal
Bring the Spanish product docs (`onboarding.md`, `pinned-catalog.md`, `catalog.md`, `navigation.md`, `results.md`) up to the code merged by parts 1 and 2 of GH-1285: the Publish catalog button in Products, the tap reader and the read gate. They are for whoever builds and reviews against the written definition (later parts, reviewers and the owner), so they no longer find the removed link or its disabled rule. Docs only; nothing on screen changes.

## Acceptance criteria
- `docs/product/onboarding.md` closes step 4 with "Whenever you like, publish it from Products → Publish catalog" and names no Catalog view.
- `docs/product/pinned-catalog.md`, in criterion 16, its content-area paragraph and its metric, says that Products stays `aria-busy` until the readiness read answers or `READINESS_WAIT_MS` passes, and states its value (2 s) exactly once.
- `docs/product/pinned-catalog.md` says that only views that draw the button wait, that Stock never waits, and that a hung read releases the rows, with a later shift from a late not-ready line accepted only in that case.
- `docs/product/pinned-catalog.md` words the WalkStates measurement line as coming with part 3, not delivered.
- `docs/product/catalog.md` says the Catalog screen opens from Settings → Integrations, the Home notice and its address, not from Products. It has no disabled-link rule, and its "Sin curl" metric names Publish catalog.
- `docs/product/navigation.md` replaces the disabled-link rule with the tap reader: Products reads `/first-run` only on a tap of Publish catalog, only `nothing_qualifies` matters, and a held or failed read never stops the tap.
- `docs/product/navigation.md` no longer has the two-theme criterion for the disabled link, and names its replacement: the `PublishCatalog.test.tsx` cells and the Products WalkStates.
- `docs/product/results.md` names Publish catalog, with its tap reader, everywhere it named the old link.
- Outside `pinned-catalog.md`, the readiness wait is cited only as `READINESS_WAIT_MS`, with no value.
- A case-insensitive search for "send catalog" over the lines this change writes or changes returns nothing.
- The docs job is green, and the diff includes no file under `docs/architecture/generated` or `docs/api`, nor `decisiones.md`.

## Out of scope
- Dated history, `decisiones-del-dueño.md`, the ADRs and `CONTEXT.md`, even where they contain the old name.
- Any change to code, behaviour or on-screen text, `products:publish.nothingToOffer` included.
- The WalkStates measurement, which comes with part 3.
- Committing generated docs.

## Decisions
- Criterion "the five docs agree" applies to the docs that describe the tap reader or the read gate. `onboarding.md` and `results.md` only name the button and must not contradict it.
  - Reason: repeating the reader rule in docs that only name the button would multiply sources without serving the job.
- The "send catalog" search is limited to the lines this change writes or changes.
  - Reason: dated history, ADRs, owner decisions, the `_Avoid_` lists and the recorded drawing deviation stay as they are.
- The pending step is named "part 3", with no issue number.
  - Reason: decided in the interview. The number changes nothing, and part 3 changes only that line.
- The value of `READINESS_WAIT_MS` is written as "2 s" in `pinned-catalog.md`.
  - Reason: the request asks for that form, and it is the only place that states it.

## Risks
The line numbers given for `navigation.md` may have moved. The places are found by content.
The "Sin curl" metric in `catalog.md` must describe the path the real e2e takes to the Catalog screen. If it differs, the doc points to a step that does not happen.

## Screens
none

## Slices
### publish-catalog-product-docs
#### Acceptance criteria
- The five docs in `docs/product/` describe Publish catalog, the tap reader and the read gate as in the merged code, with no line written or changed containing "send catalog" in any case.
- Only `pinned-catalog.md` states the value of `READINESS_WAIT_MS` (2 s), once, and the rest cite it by name.
- Each removed rule or criterion names its replacement, and the WalkStates measurement line is pending for part 3.
- The docs job is green, and no generated doc is in the diff.
#### Risks
- stale-line-references
- e2e-path-mismatch
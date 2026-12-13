---
status: draft
---
## Goal

The seller on a phone can type a few letters of a Product's name in the Products tab and see only the matching Products in the view they are in, Catalog or Stock. From there one tap opens the Product, with no scrolling. This connects the existing `SearchField`, search store and copy to the phone Products screen (`/varieties`, below 900 px). The computer stays unchanged.

## Acceptance criteria

- On the phone, `/varieties` shows the "Search products" field between the title block and the Catalog · Stock pills in every state: Loading, empty, rows, archived only and failure.
- Rows in both views are filtered with `matchesQuery(variety.name, text)` from `components/selectorSearch.ts`. No second matcher exists, and the list order is kept.
- A Business with no Products shows the existing empty state whatever was typed. Text that matches nothing shows the single line "No Products match your search." from `EMPTY_STATE_KEYS.productsSearchNoMatch`, with en-XA. Loading and failure never show that line.
- The summary, `archivedCount` and `catalogDisabled` read the unfiltered view. Publish catalog, + Stock entry, Take from stock, All entries and Archived (N) stay in place in their views.
- Archived Products never appear in results, and Hidden Products do.
- The text survives a segment switch and a trip to a Product page and back. It is cleared on another tab, on a tap on the Products tab and on a reload, decided only by `clearsSearch`.
- The search text is never written to history state, the path, the query or device storage. The only history value is the `productsTab` nonce.
- `ProductsComputer`, `ProductsBody` and `Variedades` never import `productsSearch` or `SearchField`. At 900 px and wider there is no field.
- A phone-viewport e2e spec goes from `/varieties` to a Product's page by tapping the field, typing 3 letters and tapping the row, with no scrolling.
- `web/e2e/helpers/stockSegment.ts` and every spec that located the segment by position use role and name locators.
- WalkStates on `/varieties` cover a filled prefix and a no-match text in Catalog, and in Stock where the walk reaches it. Matching Design capture rows exist in `scripts/design/screens.json`, light and dark. No offender list grows, and content-shift passes.
- The `productsSearch.ts` and `SearchField.tsx` entries are removed from `web/scripts/docs/front-exclude.json`.
- `docs/product/varieties.md` no longer says the phone Products list has no search, and it points to `products-search.md`.
- Testing Library tests cover matching (case, accents, partial words, inner spaces, spaces at the ends, only spaces), no match in both views, text survival and clearing, archived never shown, Clear keeping focus, the empty state without the no-match line, and Loading and failure.

## Out of scope

- A search field on the computer (#1216).
- Filtering by anything other than the Product name, such as price, Stock status or Unit.
- Changing the contracts of `ProductsSearchProvider`, `useProductsSearch`, `SearchField` or the existing products copy keys.
- Any new token or token value change.

## Decisions

- Success criterion 1 is measured as one tap on the field, 3 letters and one tap on the row, with no scrolling. This replaces the "under 10 seconds" measure left by GH-1219.
  - Reason: this is the measure settled in the interview, and it can be checked in an e2e spec.
- The documentation fix in `varieties.md` targets the sentence saying the phone list has no search, rather than criteria 35 to 39.
  - Reason: criteria 35 to 39 today describe GH-1182 and GH-850 and do not mention search. The sentence about the segment is what the build contradicts.
- Criterion 2 names "Publish catalog", the screen's current wording, rather than "Send catalog".
  - Reason: the glossary and `varieties.md` name the Catalog action "Publish catalog" on the Products tab.

## Risks

Migrating the segment locators may touch many e2e specs. Under D-69509906 they must all move in this task, and the element is never restored to satisfy a locator.
Drawing the field in Loading must not cause a content shift when the data arrives, or the Mobile check fails.

## Screens

The screens come from the design stage.

## Slices

### products-search-phone-wiring

#### Acceptance criteria

- The phone `/varieties` shows the search field in every state, and it filters the Catalog and Stock rows by name with `matchesQuery`, keeping the order.
- The empty state, the no-match line, and Loading and failure behave as specified, and the summary, the Archived count and Publish catalog availability read the unfiltered view.
- The text lasts exactly as long as the visit to Products, held only in memory.
- The e2e spec, the `stockSegment` locator migration, the WalkStates, the Design capture rows, the `front-exclude.json` cleanup and the `varieties.md` correction are delivered, and no offender list grows.

#### Risks

- e2e-locator-migration
- loading-content-shift
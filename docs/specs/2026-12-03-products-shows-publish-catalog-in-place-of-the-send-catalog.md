---
status: draft
---
## Goal

Products gets a "Publish catalog" button in place of the "Send catalog" link. It is for the seller who has just changed products, prices or stock and wants customers to see it now, or who has never published. One tap from Products publishes the Telegram catalog. When publishing is not possible, the seller sees one clear line and, if setup is missing, the tap opens Settings → Integrations. The link and every test use of it are removed in the same change (D-69509906). The owner accepted the departure from the Productos drawing on 2026-12-03.

## Acceptance criteria

- Before any other screen work, WalkStates for the pending tap and the not-ready line exist in `web/src/mobile-standard/states*.ts`. They pass the mobile project of `npm --prefix web run e2e` in every Productos and ProductosOscuro cell, in both themes, 320 px and 130 % / 246 px included where listed, for content-shift (CONTENT_SHIFT_PX 48), contrast, text-size, touch-target, user-select and touch-action.
- On the phone, the Publish catalog button shows only on the Catalog segment of Products and never on Stock. On the computer it is in the old link's place.
- The button is drawn from first paint and is never disabled. While a tap is pending it reads "Publishing…", is `aria-busy`, and keeps its size and position.
- Not ready (from `can_publish` / `publish_blocked_by` of `GET /api/pinned-catalog` only): the line shows before any tap, and a tap opens Settings → Integrations with no POST.
- Nothing to offer: the line "Add a product with a price and its stock" shows, and no POST is sent. A failed or pending `/first-run` never blocks the POST.
- Success shows the "Catalog published" toast once, above the segment bodies. It stays after a segment switch (replace navigation) within 3 s.
- If the readiness read fails before any tap, no line shows, the button stays enabled, and the content area's `aria-busy` ends. After a tap, offline shows a single Offline notice and a server failure shows the generic refusal.
- A tap during a pending read or publish starts no second request.
- `SendCatalog.tsx` is deleted, with its entries in `PRODUCTS_FILES`, `productsFiles.test.ts` and `copyImports.json`.
- `VARIETIES_TEXT.mandarCatalogo` is removed, and `CATALOG_DISABLED_REASON` too if unused, with their baseline, en-XA and types.
- The `front-exclude.json` entries for `usePublishFromProducts.ts` and `PublishCatalog.tsx` are removed.
- `publishItFromVarieties` reads "Whenever you like, publish it from Products → Publish catalog", with its baseline and en-XA.
- The six test files are migrated: `tapBudget.spec.ts`, `openScreens.ts`, `varietiesAutoSelect.spec.ts`, `stockSegment.spec.ts`, `Variedades.test.tsx` and `ProductsPhoneBodies.test.tsx`.
- New tests exist:
  - an e2e that publishes from Products and sees "Catalog published";
  - a vitest for the toast across a segment switch;
  - a fetch-seam vitest for not ready (opens Integrations) and nothing to offer (shows its line).
- No "Send catalog" remains under `web/src` or `web/e2e`, apart from the comments the onboarding change rewrites.
- web, vitest, e2e and docs CI are green. No offender is added, and no list, tolerance or check is widened.
- The product docs (varieties.md, navigation.md, onboarding.md, pinned-catalog.md) no longer describe "Send catalog" as current.
- The PR attaches the mobile project result and the `compare.sh` offender counts, and lists the 900 px capture difference (the button only).

## Out of scope

- Changes to Upkeep, or to Publish on the Catalog screen and in Integrations.
- Updating the Productos / ProductosOscuro drawing.
- Fixing publish blockers from Products (that is Integrations).
- Adding or redirecting any front address.

## Decisions

- The content area's `aria-busy` ends when the readiness read settles, whether it succeeds or fails.
  - Reason: the PRD said both "until it answers" and "a failed read ends busy"; one rule keeps the layout still and is testable.
- The not-ready and nothing-to-offer lines reuse the existing `products:publish.*` copy from part 2, with no new key.
  - Reason: part 2 already wrote and translated this copy, and the request adds no string beyond the onboarding line.
- Publish catalog on Products keeps its own difference from Publish on the Catalog screen: it never publishes an empty Catalog, and it is never disabled.
  - Reason: part 2 already decided this (pinned-catalog.md), and stating it stops anyone from aligning the two.
- The tap budget that counted "Products → Send catalog" now counts "Products → Publish catalog". The Catalog screen stays reachable at `/varieties/catalog` and from Settings → Integrations.
  - Reason: the request removes the link and names these two routes to the Catalog screen; navigation.md must state the budget that now holds.

## Risks

- A Productos or ProductosOscuro cell may fail content-shift or touch-target at 320 px or 130 % / 246 px. The work then stops and goes to the owner, with nothing widened.
- The Catalog screen (its preview and Copy) moves further from Products: it is now reached through `/varieties/catalog` or Settings → Integrations.
- An e2e landmark that used "Send catalog" may be missed. D-69509906 requires every use to be migrated in this diff.

## Screens

The screens come from the design stage.

## Slices

### publish-catalog-on-products

#### Acceptance criteria

- The WalkStates for the pending tap and the not-ready line pass the mobile project in every Productos and ProductosOscuro cell, in both themes, with no offender added.
- Publish catalog replaces Send catalog on the phone Catalog segment (never on Stock) and on the computer. It is never disabled, reads "Publishing…" while pending, and shows at most one line from `lineFor`.
- Not ready opens Settings → Integrations with no POST. Nothing to offer shows its line with no POST. Success shows "Catalog published", which survives a segment switch.
- `SendCatalog.tsx`, its copy, its registry entries and the `front-exclude.json` entries are removed. The onboarding line is updated.
- Every e2e and vitest use of the link is migrated, and the new tests are added. No "Send catalog" remains under `web/src` or `web/e2e`. web, vitest, e2e and docs are green.
- varieties.md, navigation.md, onboarding.md and pinned-catalog.md describe the button as current.

#### Risks

- mobile-cell-may-fail
- catalog-screen-further-from-products
- missed-e2e-landmark
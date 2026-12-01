---
status: draft
---
## Goal

This part restyles the five section blocks of a Product page (`/varieties/{low}`): Prices, In the catalog, Stock and entries, Low stock warning, and the removal group. They move toward `ProductoDetalle.dc.html` and `ProductoDetalleOscuro.dc.html`, in light and dark, using tokens only. It is for the seller who opens a Product from the phone to check or change its price and Stock, and less often its Catalog attributes or its removal. After the change, each block reads as its own block, every control is easy to hit with a thumb, and a permanent action is never mistaken for a safe one. Nothing the seller can do changes.

## Acceptance criteria

- Each of the five blocks reads as its own block on the phone, in light and dark. The CSS in `web/src/styles/app.css` uses only existing tokens: no literal colour, shadow or radius, and no new token.
- Each section keeps its `<section>`, its `h2` key and wording (`COMMON_TEXT.prices`, `VARIETIES_TEXT.enElCatalogo`, `VARIETIES_TEXT.stockYEntradas`, `VARIETIES_TEXT.avisoDeStockBajo`, in that order), and its own form and save.
- The archived Product page takes the same section look and gains no action: no Edit, no switch, no price delete and no removal group.
- Every restyled button and switch is at least 44x44 px and has `touch-action: manipulation` and `user-select: none`.
- At 320 px, or with text at 130%, a row whose control doesn't fit grows or wraps. The control keeps its size and label, nothing shrinks or clips, and the page never scrolls sideways.
- "New price", "Edit catalog", "Edit warning" and any action the Stock block already shows share one secondary weight. "See all" is a quiet text link. "Delete this price" and Stock entry row controls are quiet and neutral.
- "Delete product" appears only for a Product without Product history and "Archive product" only for one with it, never both. Delete keeps its icon + text `tacho` treatment, never filled outside its ConfirmDialog. Archive looks non-destructive. Confirmation and wording are unchanged.
- No behaviour, route, API field or copy key is added. Price entries stay delete-only. Catalog attributes are edited only here and are read-only when `readOnly`. Stock entries stay addable, editable and deletable. The threshold keeps its switch and "Warning saved". "New price" and "See all" stay. The removal group stays last, quiet and without a heading.
- `VarietyPage.structure.test.tsx` passes unedited.
- `VarietyPage.test.tsx`, `VarietyRemoval.test.tsx`, `EntradaStock.test.tsx` and `PriceHistory.test.tsx` pass. Their only edits are locator migrations, each listed in the PR.
- Every removed or renamed class or accessible name (`.precio-chip` and `.catalogo__vista-previa` included) has its uses in `web/e2e`, vitest, `web/src/mobile-standard`, `web/src/architecture` and `scripts/design/screens.json` migrated in the same diff. The PR quotes the zero-match grep, and no element is put back.
- `vitest` and the e2e `mobile` project are green with no offender added and no list or tolerance widened. Every `touch-action` cell that now passes is removed from every screen that lists it, `VariedadDetalle` and `VariedadRenombrar` included.
- None of the forbidden files is modified: `scripts/design/screens.json`, `web/src/routes.test.ts`, `ProductsComputer.tsx`, `VarietiesLayout.tsx`, `SendCatalog.tsx`, `PriceNew`, `PriceFrame`, `PriceForm`, `PriceFields`, `settingsRows.ts`, `fixedSets.ts`.
- The PR lists every visible difference from the drawing that changes what the seller reads or does, as a departure for the owner. The Decision 1 omissions are not listed.

## Out of scope

- The category, unit of sale, cost/margin block, page-wide Save, photo and free attribute chips from the drawing, and any placeholder or disabled stand-in for them (owner's Decision 1).
- Any new behaviour, route, API field, copy key or token.
- Adding or removing any action in a section.
- A new visual style for the removal group.
- Making a row control icon-only.
- Dedicated polish for the computer layout.
- The Design capture as a criterion.
- The archived page's registry rows and evidence (GH-850 part 3).

## Decisions

- Section actions share one secondary weight, the same in every block, rather than the primary style.
  - Reason: four primary buttons down one phone page would compete with the page's main action row and lose the right weight on each action.
- Row-level deletes ("Delete this price", Stock entry delete) are quiet, neutral controls. The permanent style is reserved for "Delete product".
  - Reason: deleting a Price entry lets the earlier one apply again, and keeping the permanent style for the only irreversible action keeps its meaning.
- When a 44x44 control doesn't fit beside its text, the row grows or wraps instead of the control becoming icon-only.
  - Reason: D-8ecb8c1d covers phone title rows only, and nothing may shrink or clip.
- A purely visual difference from the drawing is fixed toward the drawing with the nearest existing token. A difference that changes what the seller reads or does is listed in the PR for the owner, and the written definition wins meanwhile.
  - Reason: Drawing as guide; `varieties.md` and the ADRs win over the drawing, and that call is the owner's.
- The drawing's white cards and light shadow map to the existing surface token and an existing shadow token, or no shadow when none fits.
  - Reason: tokens only, and the same rules must hold in dark.
- The archived page takes the same card look with no action added.
  - Reason: the section components are shared, and criterion 19 keeps that page read-only with Restore as its only action.

## Risks

- Changing classes in shared section components can break e2e, mobile-walk or vitest locators. Every use must be migrated in the same diff (D-69509906).
- The same components draw the archived page. A styling change could expose an action there that must stay hidden.
- Wrapping rows at 320 px or text at 130% could cause horizontal scroll or a content shift the mobile check flags.
- The drawing may need a colour, shadow or size with no matching token. The nearest token may read slightly differently from the drawing.

## Screens

The screens come from the design stage.

## Slices

### product-page-sections-restyle

#### Acceptance criteria

- The five sections (Prices, In the catalog, Stock and entries, Low stock warning, removal group) read as separate cards on the phone in light and dark, using existing tokens only. The `h2` keys, wording and order are unchanged, and each section keeps its own form and save.
- Every restyled button and switch is at least 44x44 px with `touch-action: manipulation` and `user-select: none`. Narrow rows grow or wrap without shrinking, clipping or sideways scroll.
- Section actions share one secondary weight. "See all" is a quiet link. Row deletes are quiet and neutral. "Delete product" keeps its icon + text `tacho` treatment, and "Archive product" stays non-destructive, never both shown.
- The archived page keeps its read-only sections with no action added.
- No behaviour, copy key or token is added. `VarietyPage.structure.test.tsx` passes unedited, and the four named suites pass with only listed locator migrations.
- Every removed or renamed class or accessible name has its uses migrated in the same diff, with the zero-match grep quoted in the PR.
- `vitest` and the e2e `mobile` project are green. No offender is added, and every `touch-action` cell that now passes is removed under every screen that lists it.
- No forbidden file is modified.

#### Risks

- locator-migration
- archived-page-actions
- narrow-row-overflow
- missing-token

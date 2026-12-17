---
status: draft
---
## Goal

The Analysis month header, on phone and computer, shows how much the Business sold in the month per Unit, with the same Sold text as the Analysis cards ("1,5 kg · 3 u sold", "1.250 g sold", "0 g sold", "0 sold"), followed by the existing given-away Gift cost in money. It serves the seller who opens Analysis on the phone to judge a month and must never see grams and units added together. The gram-only Sold fields of the Analysis view types and the `vendidos` copy key retire.

## Acceptance criteria

- The month header in `Analisis.tsx` is drawn with `SoldQuantity` using `sold={m.sold}`, `zero="collapsed"`, `suffix={COMMON_TEXT.soldSuffix}`, `amountClassName="analisis__monto-cifra cifra-n"` and the existing given-away span as `tail`. The given-away span stays a direct child of `.pie`.
- `Analisis.tsx` no longer imports `formatGrams`.
- For every fixture variant checked by `fixtureUnits.test.ts`, `Analisis.test.tsx` finds that the header's Sold text equals the card's Sold text of that month.
- A Business in grams reads the same header bytes as before.
- Empty months read "0 g sold" with one Unit in `product_units` and "0 sold" with none or several.
- Everything after "given away" in the header is unchanged, and the Gift cost pending mark stays on its own line below with `aria-describedby`.
- No screen reads `product_units` or counts Units. The " · " is written only by `SoldQuantity`. Each amount span carries `nowrap` plus the replaced figure classes.
- An unreadable Sold input fails the whole Analysis reading with the generic error and never shows the Offline notice. Only a `NetworkError` shows it.
- `screens/Analisis.tsx` is in `SOLD_SCREENS` of `soldScreens.real.test.ts`, and the test passes. `soldScreens.ts` is unchanged.
- `vendidos` is gone from `copy/analysis.ts`, every en / en-XA locale file and `en.baseline.json`, and no key is added.
- `quantity_sold` and `quantity_gifted` are removed from the month, week and month-row view types of `api/analysis.ts` with their copy lines. The wire types and `VarietyRowView` keep them, and `api/analysis.test.ts` passes.
- No reader of a retired key or field remains in `web/src` or `web/e2e`.
- The e2e header hits in `analysis.spec.ts` (near :257 and :525) and `giftedFigureNarrow.spec.ts:229` are migrated. The latter uses `page.locator('.pie').filter({ hasText: ANALYSIS_TEXT.regalados.trim() })`. No element is put back, New sale hits are untouched, and each hit is listed in the PR.
- `docs/product/analysis.md` points its Sold bullets, "Ceros", "Supuesto conocido" and the header's "N sold" to `sold-quantity.md`, and the Product rows stay in grams there.
- No file under `web/src/mobile-standard/offenders` changes, and the mobile e2e project passes.
- The PR body carries the mobile e2e result, the `compare.sh` offender counts with no new offender, and the Design capture of the month header.
- `readSold`, the Home reading and Home's text do not change.

## Out of scope

- Moving the Analysis Product rows and cards from grams to Units (part 5 of GH-1657).
- Any API or wire-type change, including removing `quantity_sold`/`quantity_gifted` from the response.
- Editing `soldScreens.ts`, adding offender-list entries, or adding copy keys.
- Any change to Home or to the New sale e2e hits.
- Comparing the header against an approved drawing.

## Decisions

- The " · " before "given away" comes from `SoldQuantity`'s tail rule, and what follows "given away" (average margin, pending mark below) is unchanged.
  - Reason: invariant 2 says only `SoldQuantity` writes the separator, and the request only replaces the Sold part of the header.
- The header uses `zero="collapsed"`, the same as the cards.
  - Reason: the settled job asks for the header to read the same way as the cards, including the empty month.
- The Product rows stay in grams, so the header and the rows may show different Units for now.
  - Reason: the request says so, and the interview accepted it to keep this part small.

## Risks

- e2e locators that read the header's gram text or span index can break. They are migrated in the same diff, never by restoring an element (D-69509906).
- No approved drawing shows the per-Unit header. The owner judges the Design capture by eye.
- A multi-Unit header is longer on a 320 px phone, and a new mobile-check break must be fixed in the diff.

## Screens

The screens come from the design stage.

## Slices

### analysis-month-header-sold-per-unit

#### Acceptance criteria

- The Analysis month header draws Sold via `SoldQuantity` with `zero="collapsed"`, the sold suffix and the given-away tail, and reads the same as the card for every checked fixture variant.
- `vendidos` and the view-type `quantity_sold`/`quantity_gifted` are retired with no reader left in `web/src` or `web/e2e`.
- `screens/Analisis.tsx` is in `SOLD_SCREENS` and `soldScreens.real.test.ts` passes.
- The e2e header hits are migrated without putting any element back, and the mobile e2e project passes with no new offender.
- `analysis.md` and `sold-quantity.md` describe the per-Unit header.

#### Risks

- e2e-landmark-migration
- unverified-drawing
- narrow-phone-wrap

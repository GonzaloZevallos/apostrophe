---
status: draft
---
## Goal

A seller who checks a Product's price while setting up their Business or recording a Sale never reads a unit that Product is not sold in. The saved price line in Getting started reads in the Product's own Unit. The older New sale line component and the catalog row model stop assuming grams too, with no visible effect for the seller. No amount changes.

## Acceptance criteria

- In Getting started, the saved price line of a Product reads "$ 1.000 x u" for `unit`, "$ 1.000 x g" for `gram`, and "$ 1.000" when the Unit is missing or unknown. The other known Units use the same form with their abbreviation.
- The rendered `VarietyDone` is tested with `unit`, with `gram` and with an unknown Unit, each against the exact line.
- `VarietyDone.tsx` no longer reads `COMMON_TEXT` and is no longer listed in `web/src/copy/commonTextReaders/onboarding.json`.
- The older New sale line component shows the amount alone, and `NuevaVenta.loading.test.tsx` asserts exactly `$ 1.000` in its negative assertion and `$ 1.500` in its positive one, with no " x g". If the component no longer exists when the work starts, this criterion does not apply.
- `catalogRow` takes `unit: unknown` and writes its price line with `priceWithUnit`. The accessible name follows that line, and the Bulk suffix stays as in "$ 1.000 x u · Bulk $ 800".
- `catalogRow.test.ts` covers `unit`, `gram` and an unknown Unit, with and without a Bulk price, in both the price line and the accessible name.
- `catalogRow.ts` has no React and no `api/*` import, and no screen uses it.
- No production file reads `COMMON_TEXT.perGram`, and none of the files changed here reads `COMMON_TEXT.pricePerGram` or `common:pricePerGram`.
- No amount, total, rounding or Pricing rule changes.
- `docs/product/product-unit.md` and `docs/product/varieties.md` describe the new behaviour in Spanish, and places this task does not touch keep their description.
- `ci-ok` is green.

## Out of scope

- Adding a Unit to any New sale price.
- Deleting texts or keys from `web/src/copy/common.ts`; a later part does it together with their baseline mapping.
- Editing `web/src/copy/en.baseline.json`.
- Falling back to gram.
- Wiring `catalogRow` to a screen.
- Other places that still write per gram, such as "Price per gram" in Today's prices and the notice before deleting a price.
- Letting Onboarding choose a Unit.

## Decisions

- If the older New sale line component is already gone, its test assertions are skipped along with the code step.
  - Reason: the request skips only the component, and those assertions check nothing without it.
- `docs/product/product-unit.md` is updated as well as `docs/product/varieties.md`.
  - Reason: it says that only the Products list follows the price-with-Unit table and that `catalogRow` still writes "x g", and both stop being true.
- `catalogRow` keeps its entry in `web/scripts/docs/front-exclude.json`.
  - Reason: no screen uses it yet, and the owner's rule D-62e6dc23 has the part that wires it remove the entry.
- The older New sale line and the catalog row model are judged as delivery checks, not as user benefits.
  - Reason: the router no longer opens the older New sale screen, and no screen uses the catalog row model.

## Risks

- This task is blocked by #2232, which may change the same passages of `docs/product/product-unit.md`. The two versions must be combined so that neither change is lost.
- Onboarding creates Products in `gram`, so few sellers will see the visible change. Its main value is to stop assuming grams and let a later part remove the old texts.

## Screens

The screens come from the design stage.

## Slices

### price-lines-without-assumed-grams

#### Acceptance criteria

- The saved price line in Getting started reads in the Product's own Unit, and shows the amount alone when the Unit is missing or unknown, tested on the rendered `VarietyDone`.
- The older New sale line component, if it still exists, shows the amount alone, asserted exactly in its existing test.
- `catalogRow` writes its price line and accessible name in the Unit it receives, with and without a Bulk price, and stays pure and unused by any screen.
- No production file reads `COMMON_TEXT.perGram`, and none of the changed files reads the old per-gram price text.
- `docs/product/product-unit.md` and `docs/product/varieties.md` match the new behaviour, in Spanish.
- `ci-ok` is green.

#### Risks

- none
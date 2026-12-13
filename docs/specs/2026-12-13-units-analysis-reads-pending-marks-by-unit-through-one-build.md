---
status: draft
---
## Goal

Part 1 of 2 of GH-1487. Every "without cost" mark in Analysis moves onto the by-Unit view types and builders already on master from #1486. A Business that sells in any Unit then reads how much has no cost yet, in each Product's own Unit, with Units never summed. A pending quantity the app cannot read now fails the whole Analysis read with the existing generic error instead of reaching the screen as a made-up figure. A gram Business reads exactly as today. This serves the owner looking at a month in Analysis on the phone.

## Acceptance criteria

- `readAnalysis(month)` returns `Promise<AnalysisView>` through `get<Analysis>(...).then(toAnalysisView)`, and turns a wire pending quantity into a by-Unit list only through `legacyPendingByUnit`.
- A pending quantity that `hundredthsOfWire` cannot read, or that is below 0, rejects the whole read with `assertPendingReadable`'s plain `Error`. That error names the rule, carries no data, and is never a `NetworkError` or an `ApiError`.
- With such a quantity, Analysis shows its existing `ErrorGenerico` ("Something went wrong. Try again."). Screen-wide there is no "You're offline", no "$ 0" and no "without cost".
- `amountParts` takes a `PendingByUnit` and builds its marker with `pendingMark`. `rowCostParts` takes `RowCostView` and gives `noCostMark` when `all_pending`. `reasonCostParts` takes `ReasonCostView` and gives `noCostMark` when its amount is null. A Product's cost and margin use `productPendingMark`.
- A mark lists each Unit's pending quantity in its own Unit, separated by " · ", never summed. Zero entries are left out. When every entry is 0 there is no mark. A wholly pending figure uses the form with no leading "and" and is never "$ 0".
- The Average margin carries its mark only when `pending_by_unit` has an entry with quantity !== 0.
- A null from `formatQuantityByUnit` throws and is never defaulted to ''.
- `analisisCards.ts`, `AnalisisTablas.tsx`, `Analisis.tsx` and `analisis/CostLines.tsx` import no wire type (`Analysis`, `ReasonCost`, `RowCost`).
- `legacyReasonCostParts(cost: ReasonCost, money)` keeps today's gram logic unchanged. `web/src/screens/inicio/PeriodFigures.tsx` changes only its import line, to use it. The `copyImports.json` entry for `analisisCost.ts` and the old `pendingSuffix(grams)` stay.
- `analisisCost.test.ts` and `analisisCards.test.ts` build view objects with `pending_by_unit`, including one non-gram case that shows its own Unit abbreviation and decimals.
- `Analisis.test.tsx` keeps wire-shaped `pending_quantity` at fetch. The gram fixture still shows today's marks. An in-memory clone of `analysis.json` with one bad `pending_quantity` shows role `alert` with `t('common:genericError')`, read through the copy key.
- An API test: `toReasonCostView` with `pending_quantity` -1 throws an `Error` that is not `instanceof` `NetworkError` nor `ApiError`, and whose message holds no digit.
- `web/src/api/fixtures/*.json` and `web/e2e/analysis.spec.ts` are not edited, and the e2e suite passes unedited.
- CI is green. The PR attaches the mobile e2e project's result and the offender counts, with no new offender. No tsc or oxlint silencing comment is added.
- `docs/product/analysis.md` carries the new job, criterion 19, the section "Marcas de pendiente por Unit" and its metric.

## Out of scope

- Home's marks, the lock that stops other screens from building a "without cost" string, and removing `legacyReasonCostParts`, the `copyImports.json` entry and the old `pendingSuffix(grams)`: part 2 of GH-1487.
- Sending a by-Unit pending quantity from the API.
- Showing sold and given-away quantities per Unit (the GH-318 units part).
- Any new screen, copy key or wording change for a gram Business.
- Deciding whether an approved drawing holds the mark to one line or draws the error state differently: the owner decides on the PR.

## Decisions

- The Average margin's mark, not the Average margin itself, depends on `pending_by_unit` having a quantity other than 0.
  - Reason: the request states the condition for the mark; the Average margin keeps its own rules in analysis.md.
- The non-gram case is checked at the builder seam with view objects, never through a fixture or the e2e spec.
  - Reason: the API still sends one pending quantity per figure, read through `legacyPendingByUnit`, and fixtures and the e2e spec must stay unedited.
- A multi-Unit mark wraps onto further lines under its figure. It is never cut off and no Unit is dropped.
  - Reason: a hidden Unit would hide missing cost, which the job forbids; under Phone first the correct reading ships before any polish.
- One unreadable or negative quantity hides the whole month behind the generic error, never a partial month.
  - Reason: a profit or margin with a hidden gap looks complete and is wrong; an honest error is safer.
- No glossary entry is added in this task.
  - Reason: CONTEXT.md already carries the per-Unit wording for Profit, Margin and Average margin; Panel changes in part 2.

## Risks

A longer multi-Unit mark might break a one-line layout in an approved drawing. That has not been checked and is flagged on the PR for the owner.
The temporary bridge `legacyReasonCostParts` could outlive part 2 if part 2 slips.
Typing CostLines and the tables on view types could move an element the e2e suite uses as a landmark. If it does, D-69509906 applies: migrate every e2e use and never put the element back.

## Screens

The screens come from the design stage. This task changes no layout beyond letting a multi-Unit mark wrap and reaching the existing error state.

## Slices

### analysis-pending-marks-by-unit

#### Acceptance criteria

- `readAnalysis` returns `AnalysisView` through `toAnalysisView`. An unreadable or negative pending quantity rejects the read with `assertPendingReadable`'s plain `Error`, with no data in it and never a `NetworkError` or `ApiError`, and Analysis shows `ErrorGenerico`, never the Offline notice.
- `analisisCost.ts`, `analisisCards.ts`, `AnalisisTablas.tsx`, `Analisis.tsx` and `analisis/CostLines.tsx` build every mark through `pendingMark`, `noCostMark` or `productPendingMark`, and import no wire type.
- Marks list Units separated by " · ", never summed, with zero entries left out. A wholly pending figure is never "$ 0". The Average margin mark shows only for a non-zero entry. A null from `formatQuantityByUnit` throws.
- `legacyReasonCostParts` keeps Home's gram logic unchanged, and only `PeriodFigures.tsx`'s import line changes.
- The unit, screen and API tests listed in the acceptance criteria pass, including one non-gram case and the in-memory bad-value clone. Fixtures and `web/e2e/analysis.spec.ts` are unedited, and the e2e suite passes.
- The mobile e2e result and the offender counts are attached with no new offender, and nothing silences tsc or oxlint.

#### Risks

- multi-unit-mark-line-length
- e2e-landmark-moved

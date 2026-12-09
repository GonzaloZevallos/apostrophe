---
status: draft
---
## Goal

Seller-owners looking back at a month in Analysis see that month's Average sale, Purchases and Cash in the month summary. They sit next to its Sales, on phone and computer, without leaving the month. This is a front-only change. `GET /analysis` already sends `month.average_sale`, `month.purchases` and `month.cash`.

## Acceptance criteria

- `AnalysisMonth` in `web/src/api/analysis.ts` gains `average_sale: number | null`, `purchases: number` and `cash: number`. The root `stock` list is not added.
- In the selected-month summary of `Analisis.tsx`, three `AmountRow variant="row"` lines appear after the average-margin line and before everything `WithdrawalLines` draws.
- The three lines read, in order, "Average sale", "Purchases", "Cash", with Cash last. The order is the same at phone and computer width.
- With `average_sale` null, the Average sale line shows "No sales". It never shows $0 and is never hidden.
- With `purchases` 0, the Purchases line shows "$ 0".
- A negative `cash` is shown with its minus sign. No state is said by colour alone. Colour, type and spacing come only from the design tokens.
- A month with no Sales and no Gifts still shows all three lines. The rest of the empty month is unchanged.
- Each figure is rendered as the API answered it. No module under `web/src/screens/` adds, subtracts, counts or recomputes one.
- Copy keys are added for "Average sale" and "Purchases" in `web/src/copy/analysis.ts`, and `analysisNoSales` "No sales" in `web/src/copy/emptyStates.ts`.
- Cash reuses `COMMON_TEXT.cash`, and `COMMON_TEXT.flowerPurchases` is not used.
- The en and en-XA locale JSON and `en.baseline.json` are updated as the copy tooling expects.
- No diff touches `web/src/copy/inicio.ts`, any Home screen, or an existing copy key.
- "What you have left" does not appear in Analysis.
- `Analisis.test.tsx` covers:
  - the order at phone and computer width;
  - "No sales";
  - "$ 0" Purchases;
  - a negative Cash;
  - the absence of What you have left.
- vitest and e2e are green. The mobile check has no new offender. `web/src/mobile-standard/offenders/*.json` and the pinned mobile-check fixture are unchanged.
- The PR attaches the Analysis design capture. It states that the summary leaves out the drawing's Profit (Ganancia) item on purpose, under the written definition.

## Out of scope

- A Profit line in the month summary.
- Showing What you have left in Analysis.
- Showing the Drawing 9 figures in the weeks and months rows.
- Any backend or OpenAPI change.
- Any change to Home or `web/src/copy/inicio.ts`.
- Any explanatory note next to the new lines.

## Decisions

- A month with no Sales and no Gifts still shows all three lines.
  - Reason: the job is to see how much money moved. A month of buying without selling is where Purchases and a negative Cash matter most, and the summary keeps the same shape every month.
- The Cash line reuses the plain label "Cash" (`COMMON_TEXT.cash`), with no qualifier and no new key.
  - Reason: it is the glossary term and the word Home and the month rows already use. A qualifier would be new text the owner did not approve.
- No note explains Purchases or the missing Profit.
  - Reason: the request lists the allowed texts. The meaning lives in `analysis.md`, and the PR states that Profit is left out on purpose.
- On the computer, the `AnalisisCompu` capture changes only in the month summary. `analysis.md` criterion 9 is amended to match.
  - Reason: the request puts the lines in the summary on both widths. Outside the summary and the weeks and months tables, the computer layout stays as it is.

## Risks

- The drawing's empty month and its wording for these items are unverified. Any difference the design capture shows goes to the owner.
- `WithdrawalLines` may also draw the Stock shortfall. The three lines must go before everything it draws, not between its lines.

## Screens

The Analysis screens come from the design stage. This task changes only the month summary on the existing Analysis screen.

## Slices

### analysis-month-summary-lines

#### Acceptance criteria

- The three lines Average sale, Purchases and Cash appear in the month summary in that order, after the average-margin line and before `WithdrawalLines`, at phone and computer width.
- "No sales" shows when `average_sale` is null.
- "$ 0" shows for zero Purchases.
- A negative Cash keeps its minus sign.
- What you have left does not appear.
- The new copy keys and locale files are in place. `inicio.ts` and the offender lists are unchanged.
- vitest and e2e are green, with no new mobile-check offender.

#### Risks

- drawing-check-unverified
- withdrawal-lines-boundary
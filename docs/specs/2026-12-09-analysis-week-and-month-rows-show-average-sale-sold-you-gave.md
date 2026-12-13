---
status: draft
---
## Goal
In Analysis, each week and month row now shows everything Home's Week and Month show, plus Average sale. On the phone this means each week and month card. On the computer it means each row of the weeks and months tables. The new figures are:
- Average sale
- quantity sold and quantity given away, as two separate figures
- Purchases

That way, a seller looking back at a past period can tell whether it made money and how much money actually moved, without going to Home or working it out by hand. The change is front only. The API already sends every field.

## Acceptance criteria
- `AnalysisWeek` and `AnalysisMonthRow` in `web/src/api/analysis.ts` carry `average_sale` (number or null), `quantity_sold`, `quantity_gifted` and `purchases`, and no longer carry `quantity`.
- `periodFigures(period, money)`, exported from `web/src/screens/analisisCards.ts`, returns each figure's display parts in this order:
  1. Average sale
  2. Sold
  3. You gave away
  4. Cost of goods sold
  5. Stock shortfall, when present
  6. Each Withdrawal reason
  7. Expenses
  8. Purchases
  9. Profit, with its pending suffix
  10. Cash
- Sales stays as each card's headline.
- The phone cards (`periodRows`) and the computer tables (`TablaSemanas`, `TablaMeses`) both render from `periodFigures`. The tables only lay out the cells.
- A null Average sale shows the `emptyStates` "No sales" text, never "$ 0". Purchases of 0 shows "$ 0".
- Sold reads `formatGrams(quantity_sold)` with `COMMON_TEXT.soldSuffix`. You gave away reads `ANALYSIS_TEXT.regalaste` ("You gave away") with `formatGrams(quantity_gifted)`. A period with none shows "0 g".
- A cost that is entirely pending shows only "N g without cost". A partly pending cost shows its amount plus "and N g without cost". Negative figures keep their minus sign. No state is told by colour alone.
- The computer tables have the columns Period · Sales · Average sale · Sold · You gave away · Expenses · Purchases · Profit · Cash. The `.analisis__fila-costos` row and its text stay unchanged.
- On a narrow computer window, the tables scroll sideways.
  - Only the Period column is sticky, separated by a thin token border.
  - The Best week and current-week marks stay in that cell.
  - The CSS uses only tokens.
- No cell is blank, and no column or row is dropped for an empty period.
- Product cards and the month summary keep `ANALYSIS_TEXT.regalados` (" given away").
- The only new copy key is `ANALYSIS_TEXT.regalaste`, with its en and en-XA JSON and baseline.
  - The Average sale, Purchases and "No sales" keys are reused.
  - `web/src/copy/inicio.ts`, Home screens and existing keys are untouched.
- No module under `web/src/screens/` computes a figure or reads `quantity`.
- `analisisCards.test.ts` covers `periodFigures`:
  - the order;
  - a null Average sale;
  - Purchases of 0 shown as "$ 0";
  - a cost entirely pending and a cost partly pending;
  - negative figures.
- `Analisis.test.tsx` covers:
  - at phone width: the card order, the two quantity lines with no single grams line, and "No sales";
  - at computer width: the column headers, found by role;
  - one test that renders a week card next to a Product card and shows both wordings.
- Every assertion on the old grams line or column is rewritten, and the old element is never restored (D-69509906).
- The fit test in `web/e2e/analysis.spec.ts`, at 320 and 246 px:
  - uses a nine-digit Purchase cost, giving a nine-digit Purchases and a nine-digit negative Cash;
  - keeps Profit and Cash at nine digits or fewer, and the existing pending assertions still hold;
  - asserts that the Average sale, Purchases and Cash lines don't split, keep their "$" and minus sign, and cause no sideways scroll.
- vitest and e2e are green. The Mobile check has no new offender. `web/src/mobile-standard/offenders/*.json` and the pinned fixture are unchanged.
- `docs/product/analysis.md` is amended, in Spanish, for the row order and the table columns.
- The PR:
  - attaches the design capture (phone and computer, both themes);
  - reports the `AnalisisCompu` table change as intended;
  - lists for the owner that two quantity lines replace one.

## Out of scope
- Removing `quantity` from the API.
- A Profit line in the month header.
- Sweeping the grams assumption in `formatGrams` and the quantity labels (#330), or making units configurable (#318).
- Any Home screen or `web/src/copy/inicio.ts`.
- Changing the offender lists or the pinned Mobile check fixture.
- A second sticky column.
- Showing each Expense category's share on screen (a later part of GH-1233).

## Decisions
- The computer columns are Period · Sales · Average sale · Sold · You gave away · Expenses · Purchases · Profit · Cash.
  - Reason: this is the phone card order with the costs kept in their own `.analisis__fila-costos` row, so a seller reads the same sequence on both devices.
- Only the Period column is sticky, and its edge is a thin token line.
  - Reason: the seller must always see which period a figure belongs to. A second sticky column would take space from the figures and add nothing.
- An empty period shows "0 g" for Sold and You gave away, and "No sales" for Average sale. No cell is left blank.
  - Reason: `analysis.md` already requires a real zero and never a made-up figure, and "No sales" matches the month header.
- Rows say "You gave away", while Product cards and the month summary keep "given away".
  - Reason: the request asks for both wordings on purpose, and a test pins them side by side.
- Differences from the approved Analysis drawing (Dibujo 9) are raised to the owner through the design capture, never settled by the implementer.
  - Reason: the comparison with the drawing was unverified at interview time, and the owner decides visible departures. The written definition and the ADRs still win over the drawing.

## Risks
- The comparison with Dibujo 9 is unverified: the column order, the sticky column or the wording may differ from the drawing and need an owner decision after the capture.
- A nine-digit Purchase cost in the e2e seed may push Profit or Cash past nine digits or break the pending assertions, so the value may need to be chosen with care.
- Making the computer tables wider with a sticky column could change the `AnalisisCompu` capture outside the tables if the scroll container is misplaced.

## Screens
The screens come from the design stage.

## Slices
### analysis-rows-dibujo-9-figures
#### Acceptance criteria
- `periodFigures` gives the ten figures in the fixed order, and both the phone cards and the computer tables render from it.
- Average sale null shows "No sales", Purchases of 0 shows "$ 0", and Sold and You gave away are two lines or columns with no single grams line.
- The computer tables have the nine columns in the fixed order, scroll sideways on a narrow window, and keep only the Period column sticky.
- The only new copy key is `ANALYSIS_TEXT.regalaste`. `inicio.ts` and Home are untouched.
- The vitest and e2e tests listed in the Spec pass. The Mobile check has no new offender, and the offender lists and pinned fixture are unchanged.
- `docs/product/analysis.md` is amended for the row order and the table columns.
#### Risks
- drawing-unverified
- e2e-nine-digit-cost
- desktop-capture-drift
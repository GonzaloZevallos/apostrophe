---
status: draft
---
## Goal

On the phone (below 900 px), Expenses shows a read-only summary card in place of today's total block, its count line and the per-category bars. The card holds the exact month total, a stacked bar of the month's Expense categories and a two-column legend. Below it, the latest expenses stay as they are.

A seller who opens Expenses on the phone sees the month's total and each category's share at a glance, without adding up rows. From 900 px up nothing changes.

## Acceptance criteria

- **Body switch.** Below 900 px, `ExpensesMonth` renders `MonthPhone` when ready and `MonthPhoneSkeleton` when pending. From 900 px up it renders `MonthBody` when ready and the generic `Loading` when pending. `useViewport` is the only switch, and `ExpensesMonth` runs no query.
- **Card heading.** "You spent in {Month}" (the long month name) with the exact month total in `cifra-xl`. At 130 % text the total may wrap and never causes horizontal scroll.
- **Bar.** The bar is `role=img` with one segment per `summarize` segment, in order.
  - Each segment sets `flexGrow` = `share`, and `flexShrink` and `flexBasis` to 0 as separate style properties (never the `flex` shorthand), with `min-width: 0` and no minimum width.
  - Its accessible name is `barLabel` over every segment's name (or `EXPENSES_TEXT.others`) and percent, a 0% segment included, with Others last.
- **Legend.** A two-column grid in `summarize` order: a dot, the name (it wraps) and `shortText` (it does not wrap) for every segment, a 0% segment included. No legend entry contains "%".
- **Colour.**
  - Segments and dots use `.gastos__segmento--0/1/2/otros`, mapped to `--gasto1`, `--gasto2`, `--gasto3` and `--gasto-otros`. No hex.
  - Each new `--gasto*` rule has a `colorCensus.ts` entry.
- **Others.** A seller's own category named "Others" is its own segment, distinct from the grouped Others.
- **Read-only.** Nothing on the card is focusable or tappable.
- **No segments.**
  - With no segments, there is no card: `MonthTotal` renders with `withCount={false}`, keeping the "You spent this month" label and showing no count line.
  - `LatestSection` renders below the card or below that total.
- **Skeleton.**
  - Exactly one `LoadingAnuncio`.
  - `aria-hidden` shapes with no role: one at the card's height and four at the `fila-gasto` row height. Both heights come from CSS custom properties shared with the real card and row.
  - No digit, symbol or word.
  - It shows only while the query has no data. After a save, edit or delete, or on returning to a loaded month, the current card stays until new figures arrive.
- **Failed load.** On the phone a failed load shows the existing offline or error notice, with no progressbar and no card.
- **Side pane.** `ExpensesBehind` passes only the ready state and returns null without data. It never shows a skeleton (ADR-0062).
- **Computer unchanged.** At computer width the Expenses markup is unchanged, count line and per-category bars included.
- **Docs and styles.**
  - The `expensesSummary` and `shortText` entries are removed from `web/scripts/docs/front-exclude.json` (D-62e6dc23).
  - `docs/product/expenses.md` no longer says "todavía no está en el código" for the month chooser.
  - In `app.css`, the phone-only `.gastos__categoria .gastos__categoria-*` block inside the below-900px rule is removed. Every other `gastos__categoria*` and `gastos__barra*` rule stays, and Analysis is untouched.
- **Test migration.**
  - Every phone-width use of the bars or the count line in Testing Library tests and e2e specs is migrated. Bar-reading tests run at computer width, and no element is put back to satisfy a locator (D-69509906).
  - Before migrating, every `Gastos*`, `ExpenseNew*`, `renderExpenses-user` and `Loading*` test is run, plus the e2e specs that open Expenses at phone width, and every failure is listed.
- **New tests.**
  - `MonthPhone.test.tsx`, with a stubbed `summarize`, covers:
    - flexGrow, the accessible name and the legend text match the stub;
    - one category gives one segment and 100%;
    - Others comes last;
    - a 0% segment is in the name and in the legend, with no bar width;
    - a seller's own "Others" is its own segment;
    - no legend entry contains "%";
    - an empty month shows no card and no count line;
    - the skeleton has exactly one progressbar and no digit, symbol or word.
  - `Gastos.test.tsx`, through `test-viewport.ts`, covers:
    - the phone card;
    - a phone failed load;
    - a phone month with rows but no segments;
    - computer markup unchanged, with its count line.
  - A CSS-reading test shows the skeleton heights equal the card's and the row's.
- **Mobile check.**
  - The e2e mobile project passes: content shift ≤ 48 px on the pinned fixture, no horizontal scroll at 320 px or at 130 %, and the loading rules.
  - No offender is added. The Gastos data-while-loading entry is removed only if its cell now passes. A WalkState is added only if the mobile walk does not already hold Gastos while loading.
- **Design captures.** The PR attaches captures in light and dark at 320, 375 and 430 px. Any difference from the drawing that the owner would read or act on differently is named for the owner, not resolved.

## Out of scope

- Analysis.
- The computer layout of Expenses.
- The ADR-0062 inert pane beyond not showing a skeleton.
- A stored colour per Expense category.
- Filtering the rows by tapping the card or a category.
- A percent in the legend.
- Changing the pinned Mobile check fixture or adding an offender.
- New copy keys.
- Settling a drawing difference in the PR.

## Decisions

- A category whose share rounds to 0% gets a legend entry (dot, name, short amount), takes no width in the bar and appears in the bar's accessible name.
  - Reason: the legend is the only place a sighted seller reads every category, and dropping one would hide money spent (interview Q5).
- Colour follows rank (1st, 2nd, 3rd, Others), not the category, so a category can change colour between months.
  - Reason: every dot sits next to its name, so colour never carries meaning alone. A colour per category would need a stored setting nobody asked for, and rank assumes no category names (interview Q6, Assume nothing).
- The skeleton shows only when there is nothing to show yet. After a save, edit or delete, or on returning to a loaded month, the current card stays until new figures replace it.
  - Reason: it avoids flashing the card and keeps content shift within 48 px, which serves the at-a-glance job (interview Q7).
- The count line goes on the phone and stays on the computer. The card is read-only and offers no filtering.
  - Reason: the count line does not say where the money goes, and filtering is a different job nobody asked for (interview Q3 and Q4).
- The card is built as the request describes, and the drawing match stays unverified until the Design captures. Any difference the owner would read or act on differently is the owner's decision.
  - Reason: the Drawing as guide rule. No role settles a drawing difference, and the written definition and ADRs win over the drawing (interview Q8).
- Success criterion 1 ("on the first screen") is judged by eye on the Design captures, not by a new e2e assertion.
  - Reason: the request fixes the gate checks, and adding a new automated check for this would be scope the owner did not ask for.

## Risks

- Content shift on the pinned fixture may exceed 48 px when the card replaces the skeleton. If so, the work stops and reports, with no offender and no fixture change.
- Removing the bars and the count line at phone width may break e2e locators beyond the specs already listed. Each one must be migrated, never restored (D-69509906).
- The drawing match is unverified. The owner may ask for a change after seeing the captures.
- A category's colour can change from month to month, which a seller might misread. The legend names mitigate this.

## Screens

The screens come from the design stage.

## Slices

### expenses-phone-summary-card

#### Acceptance criteria

- Below 900 px, Expenses shows the summary card (exact total, a `role=img` stacked bar with the full accessible breakdown, and a two-column legend with no percent) above `LatestSection`. From 900 px up, the markup is unchanged.
- An empty month shows the total without a card or count line. A failed load shows the existing notice with no card or skeleton. A 0% category and a seller's own "Others" are handled as defined.
- The phone skeleton has one announced loading state, aria-hidden shapes whose heights match the card and the row, and no digit, symbol or word. `ExpensesBehind` never shows it.
- Existing tests are migrated without restoring elements (D-69509906), and the new `MonthPhone`, `Gastos` and CSS tests pass.
- `front-exclude.json` and `expenses.md` are updated, and `colorCensus.ts` has one entry per new `--gasto*` rule.
- The e2e mobile project passes with no new offender, and Design captures in light and dark at 320, 375 and 430 px are attached.

#### Risks

- content-shift-on-pinned-fixture
- e2e-locator-migration
- unverified-drawing-match
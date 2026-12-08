---
status: draft
---
## Goal

On the Sales tab, the seller checking a day, a week, a month or chosen dates on the phone sees at once three things: which period they are in, how many Sales it holds and what those Sales add up to. A section header replaces the old period total line. It names the pressed tab, gives the count as a phrase and puts the total on the right. Loading, empty and failed states are told apart at a glance, and the old period-line classes are removed everywhere.

## Acceptance criteria

- salesSums(sales) is a pure function in web/src/screens/ventas/salesSums.ts that returns count, total and unpaid (count, stillOwed).
- salesSums sums in whole hundredths with one division by 100 at the end, so 0.10 + 0.20 + 0.30 = 0.60 exactly.
- salesSums counts Sales, not lines, and totals sale.total paid or not, with Shipping included.
- The unpaid filter of salesSums keeps only unpaid and part_paid, and stillOwed is null when any part_paid Sale lacks still_owed above 0.
- The unit tests of salesSums cover a three-line Sale counting 1, the exact hundredths sum, a sum at scale 0, Shipping and unpaid Sales included, which Sales the filter keeps, and the null cases.
- tokens.css defines --seccion-tamano: 15px and --seccion-interlineado: 1.3, plus the classes .seccion (weight 600) and .seccion-cuenta (weight 500, --tinta2).
- SalesSectionHeader renders a group named "Sales summary" whose h2 holds the view name and, with figures, " · N sales", with the total in the Money format at the heading's 15px/600 on the right.
- The header uses tokens only, keeps the same min-height in every state, truncates the name with an ellipsis, and never shrinks or wraps the total.
- The heading always reads the label of the active SALES_PERIODS tab (Today, Week, Month or Dates), never the dates.
- The header's count and total equal the number of cards and the sum of their totals.
- Loading shows aria-hidden placeholder bars with no text in the header, and the list-shaped loading state with aria-busy="true" and the name sales:loading.label, with no digit and no currency symbol.
- Empty shows "0 sales", a zero in the Money format, and the single salesList empty line.
- Failed shows the view name only, then the offline notice or the generic error.
- A Dates range with a blank date, or with "from" after "to", shows the name "Dates" only, with no figures and no placeholders.
- With fetch held across Today, then Dates, then Week, no previous view's figures or cards ever show.
- The sales query uses neither placeholderData nor keepPreviousData, and a comment in Ventas.tsx says so.
- .ventas__resumen, .ventas__rango and .ventas__total have 0 grep hits in web/, scripts/ and docs/, and .ventas__cabecera remains.
- web/e2e/sales.spec.ts reads the header by role and name (the level-2 heading and the "Sales summary" group), and the Ventas, VentasOscuro, VentasCompu and VentasCompuOscuro steps in scripts/design/screens.json use press: 'Week'.
- The mobile project of e2e and scripts/design/compare.sh with COMPARE_MOBILE=1 report 0 new offenders and 0 entries that now pass.
- Light and dark Design captures of /sales are attached to the PR.

## Out of scope

- Any owed, received, Profit or Cash figure in the header.
- Showing the unpaid sums on any screen.
- Changes to the Dates inputs, the sale cards or the API.
- Dedicated polish for the computer layout.
- Rewriting docs/product/sales.md.

## Decisions

- When the Dates range can't be asked about (a date is blank, or "from" is after "to"), the header gets no figures and is not loading, whatever the query returns.
  - Reason: the interview decided this state shows the name only, but the API answers an inverted range with an empty list, which would otherwise show a false "0 sales".
- The header's definition lives in a new capability file, sales-summary.md, named after a new glossary term, Sales summary, while sales.md keeps its rule on what the period total counts.
  - Reason: sales.md is too large to restate whole for one header, and its counting rule stays correct.
- The total sits on the right at the heading's 15px/600, and the count reads "· N sales".
  - Reason: the owner accepted Drawing 1 (decision on #500, 2026-11-19, item 1, and the rule that drawing text ships in English until #317).

## Risks

A refetch of the same period must keep the figures on screen, while a change of period must show nothing from the previous one; getting the query key wrong would break one of the two.
Removing the classes could leave a dead selector inside a shared selector list in app.css, or an e2e helper still using an old landmark.
The drawing's empty and loading states were not compared; a difference found in the Design capture becomes a new departure for the owner.

## Screens

The screens come from the design stage.

## Slices

### sales-section-header

#### Acceptance criteria

- The Sales tab shows the "Sales summary" header with the active tab's label, " · N sales" and the period total, and the count and total equal the cards below.
- The header keeps the same height in the loading, loaded, empty, failed and unusable-Dates-range states, each showing what the Spec's acceptance criteria say.
- No previous period's figures or cards show while a new one loads.
- salesSums and its unit tests are in place, with exact hundredths sums and the unpaid and stillOwed rules.
- The three old classes have 0 hits in web/, scripts/ and docs/, and the e2e and screens.json landmarks are migrated (D-69509906).
- The Mobile check reports 0 new offenders and 0 entries that now pass.

#### Risks

- stale-figures-on-period-switch
- dead-selector-left-in-app-css
- undrawn-empty-and-loading-states
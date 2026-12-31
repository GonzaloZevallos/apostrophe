---
status: draft
---
## Goal

On a computer (900 px and up), a debtor's row in Customers is tall and its name competes with the amount and "Collect". This task gives the row the layout the owner chose on #2345 (Design 1: A): the name on top, and the amount and "Collect" together on one line below it.

It is for the seller going through their Customers on the computer, so they can see at a glance who owes them, how much and since when, and record the Payment for the right person without re-reading the row. It changes how the row reads, not what it can do. It is part 1 of 3 of GH-2345.

## Acceptance criteria

- At 900 px and wider, a debtor's row in Customers shows the name on top, the amount below it on the name's left edge, and "owes you since dd/mm" under the amount.
- The layout applies in "All", "Owed to you", search results, the flat list shown when the debtors read fails, and the list behind the New customer form, and each list keeps the data it shows today.
- With a 60-character name and a nine-digit debt in "All" at 900 and 1024 px, the amount's left edge equals the name's and the name ends in an ellipsis.
- In that same case, the text baselines of the amount and "Collect" differ by at most 1 px, and "Collect" overlaps neither the amount nor "owes you since".
- In that same case, the content and "Collect" stay inside the list's edges.
- At 900 and 1024 px, the initials circle has the same left edge on a debtor's row and on a settled row, and the debtor's row is taller than the settled one.
- The delivery gives the debtor row's height before and after, and a settled row's height, at 900 and 1024 px, and the new debtor height is lower than the old one at both widths.
- The amount is always whole and on one line, "Collect" keeps its icon and word, and the date in "owes you since dd/mm" is never cut.
- A click on the name, the amount or the empty space of the row opens the Customer's card, and a click on "Collect" opens Record payment.
- Each debtor has exactly one visible "Collect from {name}" link, reached by keyboard after the row's own link, and the row does not slide on the computer.
- Settled rows, credit rows, Home and the phone look exactly as before.
- `docs/product/customers.md` describes the computer layout, links `docs/product/debtor-row.md`, and records the owner's exception to Visual bar rule 5 with the date of the owner's answer on #2345, or the delivery says that the date could not be read.
- The app was looked at at 900, 1024, 1280 and 1440 px in light and dark, with a long name, a large amount, and empty and loading content, and at 320 and 390 px to confirm that the phone did not change.
- The CI check `ci-ok` is green.

## Out of scope

- The phone layout.
- Home's debtor rows, `DebtorRow.tsx` and `ReminderControl.tsx`.
- Any change to settled or credit rows.
- New actions, figures, steps, wording or chevrons.
- The order of the lists, and how Balance and Owing since are calculated.
- Changes to `DESIGN_STANDARDS.md` or `docs/product/sliding-row.md`.
- Any other polish on the computer.

## Decisions

- The layout applies to every list in Customers that draws a debtor's row, not only "All".
  - Reason: a debtor should look the same wherever the row appears in Customers, and the request does not limit it to one list.
- No list gains the phone number or the VIP mark.
  - Reason: the request says they stay where they show today, and "Owed to you" shows neither.
- Everything on the row except "Collect" opens the Customer's card, including the empty space on the second line.
  - Reason: this task changes the layout and not the behaviour, and that is what the row does today.
- When width runs out, "owes you since dd/mm" may wrap, while the amount and "Collect" stay whole on their line.
  - Reason: the amount and the action are what the seller needs to collect, so they never give way.
- A real amount that does not fit beside "Collect" goes to the owner.
  - Reason: another layout would depart from the design the owner chose.
- The full definition lives in the new `docs/product/debtor-row.md`, and `customers.md` gets a short description, the exception and a link.
  - Reason: `customers.md` has 801 lines, and rewriting it whole for one row risks losing text that is still current.

## Risks

- The baseline may not carry across the subgrid. The request gives the fallback: match the two line boxes of the second row inside the same grid.
- The existing `.lista-clientes__item > .boton` rule sets `align-self: flex-end` and can win over the new alignment if the new rule is not specific enough.
- The lists other than "All" and the wrap under lack of width have not been compared with the drawing chosen on #2345. Any visible difference goes to the owner.
- The date of the owner's exception depends on being able to read the answer on #2345.

## Screens

The screens come from the design stage.

## Slices

### debtor-row-computer-layout

#### Acceptance criteria

- At 900 px and wider, every debtor's row in Customers shows the name on top, the amount and "owes you since dd/mm" below it on the name's left edge, and "Collect" on the amount's line with baselines at most 1 px apart.
- The computer test in `web/e2e/clientesCobrar.spec.ts` passes at 900 and 1024 px with a 60-character name, a nine-digit debt and a settled Customer.
- The `Clientes` and `TeDeben` screen tests show, on a computer, one visible "Collect from {name}" link per debtor, no sliding row and unchanged settled rows.
- The debtor's row is shorter than before and taller than a settled row at 900 and 1024 px, with the heights given in the delivery.
- Settled rows, credit rows, Home and the phone look exactly as before.
- `docs/product/customers.md` carries the computer layout, the link to `docs/product/debtor-row.md` and the owner's exception to Visual bar rule 5.
- The CI check `ci-ok` is green.

#### Risks

- subgrid-baseline
- button-rule-specificity
- drawing-not-compared
- exception-date-unreadable
---
status: draft
---
## Goal

New sale's host (`NewSaleSheetHost`) gets three things:
- Create customer from the customer search, wired behind the host's one leave guard.
- The re-pricing note, one muted line under the Customer row.
- Pricing that never prices a Customer who has a type at List while that type is still unresolved.

It is for a seller recording a sale for someone who isn't a Customer yet. They create the Customer without leaving the sale, and they see in one line why the prices moved. The host stays unreachable until the flip part of GH-496.

## Acceptance criteria

- `CustomerSearchSheet` replaces `NuevaVentaCliente` in `NewSaleSheetHost`.
- Choosing a row sets that Customer and closes the sheet. "No customer" clears the Customer and closes it.
- `recent` is `{ status: ids === null ? 'loading' : 'ready', ids }`, from `recentCustomerIds` of `useNewSaleReads`.
- "Create «query»" opens the Create customer form prefilled from the query. A `+598` query fills the phone and locks Uruguay.
- A duplicate phone shows only the existing rejection. After Close, Create from another query shows no rejection.
- An untyped or only-prefilled form closes at once, even with lines.
- A form typed beyond its prefill asks "Discard the customer?" once, with "No, keep entering" and "Yes, discard it". Both answers keep every line.
- Escape: in a typed form it asks; in an untyped form it goes back to the search; in the search it goes back to the sale; while the form saves it is ignored.
- A typed save with lines gives no question and no toast. It returns to the sale with the new Customer chosen and every line intact.
- A save that lands after the form was left is ignored.
- Crossing 900 px keeps the typed name and the sale's lines.
- `customerViewOf` makes a Customer with a type `typePending` while the types read is pending.
- `customerViewOf` makes it `failed` when the read failed or does not list the type.
- `customerViewOf` makes it `known` once the type's name resolves. An untyped Customer is `known` at once.
- Unit tests cover the `customerViewOf` cases.
- With the types read held or failed, there is no total and no Collect.
- After a real Customer change that moves a price, the re-pricing note reads "Prices for {type} applied" or "List prices applied", as one muted `role="status"` line under the Customer row.
- The note never shows when no price moved, with Customer types off, when the previous Customer was pending, or after a line edit while waiting.
- When the type arrives late, the note shows.
- Once shown, the note ignores line edits.
- Whether any price moved is decided only by `linesRepriced`.
- Special prices and Gifts are kept through a Customer change.
- The new strings live in `web/src/copy/` with `en.baseline.json` and copyLimits entries: `pricesForApplied(type)`, `listPricesApplied` and the "Discard the customer?" line.
- New sale has exactly one `useLeaveGuard`, in `NewSaleSheetHost`. `CustomerFormCore` and `useCustomerFormState` mount no guard, `LeaveConfirm` or `navigate`.
- The form's dirty flag is derived in `useCustomerFormState` against the prefill.
- No component multiplies, adds or compares money.
- No test-only route, build constant, query parameter, window flag or `data-*` hook exists.
- `ClienteForm.test.tsx` passes without edits.
- `docs/product/sale-in-progress.md` is amended: 'Anfitrión de New sale → Salidas' says a typed Create customer asks once, about the customer only, never about the sale. The metrics tests line matches.
- The host stays listed in `web/scripts/docs/front-exclude.json`.
- The orphan guard pytest has been run once.

## Out of scope

- Mounting New sale on a route or navigation entry, and checking it on a phone: the flip part of GH-496.
- Wiring `recent.status = 'failed'`.
- A visible message when the Customer types read fails.
- A "saved but not chosen" message or a toast after saving a new Customer.

## Decisions

- The customer's leave question reuses the sale's answers, "No, keep entering" and "Yes, discard it". Only the question line "Discard the customer?" is new.
  - Reason: the seller learns one pattern, and it adds one copy line with no new answer wording.
- A failed Customer types read adds no visible element: no total and no Collect, as today.
  - Reason: success criterion 3 is already met, the global offline banner covers network failures, and a new state would need a drawing.
- Each real Customer change decides the note afresh. No note shows while waiting, and a change that moves no price clears an earlier note.
  - Reason: this avoids a stale "Prices for {type} applied" next to a Customer who no longer has that type.
- Close and the back gesture always work during a save, and a late save is ignored with no message.
  - Reason: a seller on a bad connection is never trapped, and the existing duplicate-phone rejection prevents duplicates.

## Risks

The note's latch is computed during render from state edges. A mistake there could show a stale note or loop renders, so the host tests must cover each edge.
Stacking the form at level 2 over the search changes the guard's floor while creating. A wrong floor would ask about the sale or leave New sale.
`docs/product/sale-in-progress.md` is large. Its amendment must touch only the host section and the metrics line.

## Screens

The screens come from the design stage. The host is not mounted on any route until the flip part of GH-496.

## Slices

### create-customer-and-repricing-note

#### Acceptance criteria

- Create customer works from the customer search in `NewSaleSheetHost`. It is prefilled from the query, sits behind the one leave guard, returns to the sale with the new Customer and every line intact, and works at every width.
- A typed form asks "Discard the customer?" once, and both answers keep the lines. An untyped or only-prefilled form closes at once.
- Escape: in the form it asks or goes back, in the search it goes back to the sale, and while saving it is ignored.
- `customerViewOf` never lets a Customer with a type be priced at List while the types read is pending or failed.
- The re-pricing note follows the latch rules and is decided only by `linesRepriced`.
- Copy, `en.baseline.json`, copyLimits and `docs/product/sale-in-progress.md` are updated. The host tests are written first and pass in `web`, `vitest`, `docs` and `pytest`.

#### Risks

- repricing-latch-edges
- guard-floor-while-creating

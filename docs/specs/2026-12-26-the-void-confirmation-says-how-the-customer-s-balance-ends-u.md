---
status: draft
---
## Goal

When a seller is about to void a Sale, the confirmation on the Sale's page also says what its Customer will owe, or have in their favor, once the Sale is gone. The seller can then confirm or back out without a surprise and without opening the Customer's account. This is part 2 of 2 of GH-2133; part 1 (#2140) already shows the payment that is deleted with the Sale.

## Acceptance criteria

- With standing `owes`, the confirmation shows "{customer} will owe you {amount}."
- With standing `credit`, it shows "{customer} will have a credit of {amount}.", with the amount as positive.
- With standing `settled` and a finite figure, it shows "{customer} will owe you nothing."
- The figure and standing come only from `void_effect.balance_after` of the Sale read for the confirmation; the browser computes neither, and the sentence is never chosen from a sign.
- The line appears for every Sale with a Customer and a readable Balance, including when the Balance does not change.
- A Sale without a customer shows no Balance line, even if a figure arrives, and keeps its payment line.
- There is no Balance line when `void_effect` or `balance_after` is absent, null or unreadable, when the standing is unknown, when the Customer name is blank or unreadable, when an `owes` or `credit` amount is not a finite number or would be shown as zero, or when a `settled` figure is not a finite number. A number sent as text is unreadable.
- A missing Balance line shows no $0, no blank line and no error, and "Yes, void" stays enabled.
- The payment and Balance lines are independent: an unreadable payment keeps the Balance line, and an unreadable Balance keeps the payment line.
- The order is question, payment line, Balance line, "This can't be undone.", and the lines go in `detail`, never in `attention`.
- No shape of `void_effect`, including an absent one, reaches a money formatter before it has been checked.
- The keys `detail.confirm.willOwe`, `detail.confirm.willHaveCredit` and `detail.confirm.willOweNothing` exist in `en/sales.json` and are registered as `notice` in `LIMITED_COPY`; `en-XA/sales.json` is regenerated with its script.
- The Mobile check walks the new state `VentaConfirmarAnularLargo`, with a 60-character Customer name without spaces, a 60-character method name and nine-digit figures only in `void_effect`, and passes with no `offendersAs` and no new offender entry.
- `states.test.ts` counts 13 flagged states and 8 stubs.
- Rendered tests of `VoidSaleConfirm` cover owes, credit, settled, unchanged Balance, no customer, null and unreadable balance for each standing, a balance that formats as zero with `owes`, blank or unreadable Customer name, unknown standing, payment unreadable with the Balance readable and the reverse, absent `void_effect`, and the order of the three lines.
- `docs/product/sale-detail.md`, `docs/product/void-effect.md` and the "Void effect" entry in `CONTEXT.md` describe the Balance line in Rioplatense Spanish, and the keyed deletion stays under "Pendiente".
- The check `ci-ok` is green.

## Out of scope

- These figures in the Account row of a Customer.
- API changes.
- Undo.
- The keyed deletion.
- The nine-digit Total that does not fit at 320 px on the Sale's page (#1396).

## Decisions

- The line also appears when the Balance does not change.
  - Reason: "it stays the same" is an answer the seller needs too.
- An `owes` or `credit` amount that would be shown as zero gives no line, and "will owe you nothing" never replaces it.
  - Reason: that sentence is only true when the API says `settled`, and the app never invents a figure.
- The confirmation does not update if something is recorded or changed while it is open.
  - Reason: the figure is a snapshot of the Sale read on that tap, a limit already accepted for the rest of the confirmation.
- The match between the announced Balance and the Customer's account after the void gets no new test in this task.
  - Reason: the API already guarantees and measures it, and this task shows its figure and standing unchanged.

## Risks

- Something recorded or changed while the confirmation is open can make the real Balance differ from the one announced.
- Long names with nine-digit figures can overflow at 320 px; the new Mobile check state covers it.

## Screens

The screens come from the design stage. The owner already accepted plain text lines, with no icon, emphasis, colour or separate block, on 2026-12-25.

## Slices

### void-balance-line

#### Acceptance criteria

- The Void confirmation on the Sale's page shows the Balance line for each of the three standings, between the payment line and "This can't be undone."
- A Sale without a customer, or with an unreadable Balance, standing or Customer name, shows no Balance line, no $0 and no error, and can still be voided.
- The payment line and the Balance line never depend on each other.
- The three copy keys, the Mobile check state `VentaConfirmarAnularLargo`, the tests and the documentation are delivered with the line.
- The check `ci-ok` is green with no new mobile-check offender entry.

#### Risks

- none
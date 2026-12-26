---
status: draft
---
## Goal

Voiding a Sale also deletes the payment made with it, its On-the-spot payment. The Void confirmation on the Sale's page now says so, with the amount and the Payment method, so the seller decides knowing what money record goes away. The question and its lines move to one component, which a Customer's Account row will reuse in a later task.

## Acceptance criteria

- When the Sale has a readable On-the-spot payment, the Void confirmation on the Sale's page shows "Its payment of {amount} ({method}) is deleted too." before "This can't be undone."
- A partial payment shows the amount paid on the spot, never the Sale's total.
- The line appears for a Sale with a Customer and for one without.
- The amount and method come from the Sale as re-read when Void is tapped, also when they differ from what the page had loaded; the browser computes nothing.
- A Sale with no On-the-spot payment shows no payment line.
- When the amount is not a finite number greater than 0, is a number sent as text or would display as zero, when the method is blank or not text, or when `void_effect` is absent, only the payment line is left out: no $0, no blank line and no error, and "Yes, void" stays enabled.
- The question, "This can't be undone.", "Yes, void" and "No, keep it" keep their exact words, and Void takes no extra tap or step.
- The lines are plain text in the `detail` of `ConfirmDialog`, one element per line, with no icon, emphasis, colour or separate block.
- A confirmation that passes a single string as `detail` renders with the same markup as before.
- A long Payment method name wraps inside this confirmation on phone and computer, and no other confirmation changes.
- `VoidSaleConfirm` makes no request and does not read `COMMON_TEXT`, and when the question closes the focus returns to the Void button.
- The guard in `quantityImports.test.ts` reads both `VentaDetalle.tsx` and `VoidSaleConfirm.tsx` and asserts that each was found.
- No mobile-check offender entry is added.
- `docs/product/sale-detail.md`, `docs/product/void-effect.md` and the "Void effect" entry in `CONTEXT.md` describe the payment line, in Rioplatense Spanish.
- The check `ci-ok` is green.

## Out of scope

- How the Customer's Balance ends up after the void.
- The Customer's Account row.
- API changes.
- Undo and the keyed deletion.
- Any change to the read before the question, the deletion, its notices, the focus or what dismisses the question.

## Decisions

- The invariants' mentions of the Balance sentence do not apply to this part; the order here is the payment line, then "This can't be undone."
  - Reason: the request leaves the Balance to a separate, later part.
- A Sale covered only by later Payments shows no payment line.
  - Reason: later Payments are not deleted with the Sale, so announcing one would be false.
- Today's workaround is recorded as an assumption and is not taken to the owner.
  - Reason: it is inferred from the definitions, and a different answer would not change what is built.

## Risks

- An unreadable payment is left out without a word, so the seller may void without knowing that a payment goes with the Sale. The request accepts this over showing a made-up figure.
- The figures are a snapshot of the reading made when Void is tapped; a change recorded while the question is open is not shown.
- `ConfirmDialog` is shared by many screens, so a change in how it draws a single string would show in all of them.

## Screens

The screens come from the design stage.

## Slices

### void-payment-line

#### Acceptance criteria

- The Void confirmation on the Sale's page names the On-the-spot payment deleted with the Sale, with amount and method from the fresh reading, before "This can't be undone."
- With no payment, or an unreadable one, only that line is missing and the Sale can still be voided.
- The question and its lines live in `VoidSaleConfirm`, which makes no request, and every other confirmation renders as before.
- The tests named in the request and the three documentation updates are delivered, and `ci-ok` is green.

#### Risks

- none

---
status: draft
---
## Goal

A seller handing over an order that will be paid later can always choose "Owes it" in Collect, on the phone and on the computer. If the Sale has no Customer, Collect says one is needed and offers to choose it there. The seller comes back with everything kept and records the debt without starting the Sale again.

## Acceptance criteria

- "Owes it" is the last option of "How they pay" with and without a Customer, and never carries the "no longer available" mark.
- With an empty or failed payment methods list and no Customer, "Owes it" is offered and the existing line about the list shows.
- Picking "Owes it" with no Customer immediately shows "Owing needs a customer. Pick one, or choose how they pay." with the action "Choose a customer".
- Tapping Collect with "Owes it" and no Customer sends 0 requests, keeps the line and focuses the field.
- Choosing a payment method, or having a Customer, removes the line.
- On the phone, the action leads to the Customer search. Picking or creating a Customer returns to Collect with "Owes it" chosen and every line, date, shipping and note kept.
- On the phone, leaving the search with Close, back or "No customer" returns to Collect with "Owes it" and the line.
- On the computer, the action closes Collect and focuses the Customer field. Picking or creating a Customer reopens Collect with "Owes it" chosen and everything kept.
- On the computer, leaving the field without choosing, or choosing "No customer", does not reopen Collect, and "Owes it" stays chosen.
- If the new Customer's type can't be read, the seller stays in New sale with the existing notice, "Owes it" stays chosen and Collect does not reopen by itself.
- A phone e2e passes: no Customer, "Owes it", pick a Customer, save, the debt shows on the Customer.
- `docs/product/sale-in-progress.md` and `docs/product/new-sale-register.md` no longer say that "Owes it" needs a Customer to be offered.

## Out of scope

- How a Customer is searched or created.
- Partial payment at the Sale.
- Record payment, which never offers "Owes it".
- Payment methods, pricing rules and the Collect label.
- New computer design or polish.

## Decisions

- The line and its action show as soon as "Owes it" is picked, not only after tapping Collect.
  - Reason: the seller learns what is missing before trying to save.
- The action is labelled "Choose a customer".
  - Reason: it is the existing name of the search it opens.
- The empty-list and failed-list lines also show without a Customer.
  - Reason: "Owes it" now fills the list, so the field's own message would never show.
- On the phone, leaving the search without a Customer returns to Collect; on the computer, leaving the field does not reopen it.
  - Reason: the phone search is a step with a clear end, while the computer field is part of the sale and reopening Collect there would be a surprise.
- Collect reopens only once the total is known, and doing anything else in the sale drops the reopening.
  - Reason: the seller never sees Collect without a total or has it open unexpectedly.
- Crossing the computer width during the trip leaves the seller in the sale with "Owes it" kept.
  - Reason: it is the existing rule for every stacked form.
- What was typed in Received is not kept through the trip.
  - Reason: it is never saved and is hidden with "Owes it".
- The rules live in a new product file, `docs/product/owes-it.md`, and the old passages are corrected in this task.
  - Reason: the two existing files are very large and only a few lines change.

## Risks

- Closing Collect and opening the search are two history steps that could race with the leave question or the system back.
- A pending reopening that is not dropped could open Collect when the seller does not expect it.
- The action beside the line and the computer trip have no approved drawing, so the owner sees them for the first time in the PR.

## Screens

The screens come from the design stage.

## Slices

### owes-it-always-offered

#### Acceptance criteria

- "Owes it" is listed last with and without a Customer, on the phone and on the computer.
- With no Customer, picking it shows the line and the "Choose a customer" action, and Collect sends 0 requests.
- After picking or creating a Customer from that action, Collect is back with "Owes it" chosen and every line, date, shipping and note kept.
- Leaving without a Customer returns to Collect on the phone and stays in the sale on the computer, with "Owes it" still chosen.
- The phone e2e ends with the debt showing on the Customer.
- The old passages in the two existing product files are corrected.

#### Risks

- history-steps-race
- unexpected-reopening
- undrawn-action
---
status: draft
---
## Goal

On the phone, a seller who returns from Record payment to Customers lands with focus on that Customer's row, instead of on the row's "Collect", and can carry on down the list from there. This is part 2 of 4 of GH-1834 and prepares the later parts. The computer, Home and the Customer card keep today's behaviour.

## Acceptance criteria

- On the phone, after saving a payment or closing Record payment opened from Customers, focus is on the link of the Customer's row that opens the Customer card, in "Owed to you", in "All", with a typed search, and in the flat list shown when the debtors read failed.
- On the phone, a Customer who paid in full and is still listed gets focus on the row link.
- On the phone, when the row is gone, focus follows today's order: the "Owed to you" list or "Nobody owes you", the debtors notice, the selected view option, the search field.
- On the phone, no return to Customers leaves focus on a "Collect".
- On the computer, returning to Customers puts focus on "Collect", or follows the same order when there is none, as today.
- The existing return tests of Home and the Customer card pass with no assertion edited.
- Focus is applied once per return, after the Customers and debtors reads have settled, and does not scroll the page.
- `useReturnToPlace` takes the target as an optional parameter, does not read the viewport, and behaves as today for callers that do not pass it.
- Every e2e use that expected focus on "Collect" after a phone return to Customers is migrated in this change, and no element is put back for a locator (D-69509906).
- `docs/product/payment-return.md` holds the full rule, and `customers.md`, `payments.md` and `navigation.md` no longer contradict it and link to it.

## Out of scope

- The slide action and the look of "Collect", which belong to the other parts of GH-1834, and the highlight on other lists (#2246). The soft fill of the focused row is in scope (Design 1: B).
- Any change to Home, the Customer card or the Payment reveal.
- Any change to the fallback order, to when a return is recorded, or to page scroll.
- Any new or changed user-facing text.

## Decisions

- A Customer who paid in full but is still listed gets focus on the row, not on the fallback.
  - Reason: the row is still on screen and is the seller's place in the list, even without a "Collect".
- Home keeps focus on "Collect" on the phone too.
  - Reason: this part covers the Customers rows only, and Home passes no target.
- Customers chooses the target from the viewport, and the shared hook does not.
  - Reason: Home and the Customer card share the hook and must not change.
- The rule gets its own file, `payment-return.md`, and the three existing files are edited only at the lines it contradicts.
  - Reason: the rule was spread over three very large files, and one complete home avoids contradictions without rewriting them.

## Risks

- A target parameter that changes on every render would re-run the hook's effect.
- Another link in Customers with the same Customer card address could be picked instead of the row; this has not been checked.
- An e2e that still expects "Collect" on the phone would fail, or a computer or Home one could be migrated by mistake.

## Screens

The task touches the UI. The screens come from the design stage.

## Slices

### return-focus-to-customer-row

#### Acceptance criteria

- On the phone, returning from Record payment to Customers puts focus on the Customer's row link in the four list states, and also when the Customer paid in full and is still listed.
- On the phone, when the row is gone, focus follows today's fallback order and never lands on a "Collect".
- On the computer, in Home and in the Customer card, focus goes where it goes today, and the return tests of Home and the Customer card pass with no assertion edited.
- Focus is applied once per return, after both reads have settled, and does not scroll the page.
- The affected e2e uses are migrated in the same change, and the product documents state the new rule.

#### Risks

- unstable-target-parameter
- duplicate-card-link
- e2e-focus-migration
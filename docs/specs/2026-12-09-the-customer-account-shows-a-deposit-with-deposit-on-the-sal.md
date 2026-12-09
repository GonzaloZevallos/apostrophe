---
status: draft
---
## Goal

The customer account in the Customer's detail screen learns to show a Sale recorded with a Deposit. The Sale row shows its full total with the sub-line "With deposit". Directly after it, a "Deposit · {method}" row shows the Deposit amount and the running balance, exactly as the server answers them.

The seller, working from the phone, can tell a customer what they still owe on an Order and where the number comes from, without doing any subtraction. The backend contract comes from GH-1094 and does not change.

## Acceptance criteria

- The sub-line of a Sale row with `how_paid` `deposit` reads only "With deposit", with no method and no amount. The row shows the Sale's full total as answered.
- The row of `kind` `deposit` appears directly after its Sale row. Its title is "Deposit · {method}" with the method's current name. It shows the full Deposit amount and has no sub-line.
- The Deposit row's amount and running balance are shown exactly as the server answered. Below zero, the row reads "In your favor $ X" with the same treatment as a Payment row. The screen calculates no amount or balance.
- The Deposit row has no "Delete payment" or any other delete action.
- The Deposit row shows nothing for `standing` or `is_partial`, and adds no colour, icon, badge or tag beyond what a Payment row has.
- Tapping the Deposit row does exactly what tapping a Payment row does. It has no new gesture and no link to its Sale.
- Sale rows paid in full on the spot, owing Sale rows, $0 Sale rows and Payment rows render exactly as before. Existing front tests pass without changing their assertions.
- `ledgerRowView` handles the `deposit` kind and the `deposit` value of `how_paid` exhaustively, with `assertNever` and no `default`.
- "With deposit" and "Deposit · {method}" live in `web/src/copy/`, in English.
- Testing Library tests with fetch faked, over an account holding a deposit Sale and its Deposit row, assert:
  - the sub-line;
  - the title with the method name;
  - the amounts and running balance as answered;
  - the absence of a delete action on the Deposit row.
- `docs/product/payments.md` describes, in Spanish, the `deposit` value of `how_paid` and the Deposit row with its rules.
- CI ends in `ci-ok`.

## Out of scope

- Recording a Deposit or an Order, and any backend or API contract change.
- Showing the Settlement on the account.
- Any marker for `standing` or `is_partial`.
- A link from the Deposit row to its Sale.
- A Design capture, a new walked state, or a change to `screens.json`.
- Any change to Payment rows, on-the-spot paid rows, owing rows or $0 rows.

## Decisions

- The Deposit row reuses the Payment row's look in full and differs only in its title and in having no delete action.
  - Reason: no approved drawing was checked, and the PM settled in the interview that this part adds nothing beyond the request. The final look against a drawing is left to later GH-1083 parts, and the owner decides if a drawing differs.
- The Sale row's sub-line reads only "With deposit", with no method or amount.
  - Reason: the Deposit row right below gives both, and repeating them would put the same figure on screen twice.
- The Deposit row is built without a delete action rather than with one hidden.
  - Reason: a Deposit is deleted only with its Sale (Deposit ADR), and the row has no `payment_id` to delete.
- Every other place in `payments.md` that says the screen does not show a Deposit yet is updated with this task.
  - Reason: the written definition must match what ships, and leaving stale statements would contradict the new rows.

## Risks

- An approved GH-1083 drawing of the Deposit row may exist and differ from "same as a Payment row". The drawing check is unverified, and if one exists the owner decides it in a later part.
- No real data produces a Deposit yet, so only tests with faked fetch cover the new rows until the recording part ships.

## Screens

This task touches the UI. Its screens come from the design stage.

## Slices

### customer-account-deposit-row

#### Acceptance criteria

- A Sale row with `how_paid` `deposit` shows its full total and the sub-line "With deposit", with no method or amount.
- Directly after it, a "Deposit · {method}" row shows the full amount and the running balance as answered, with no sub-line and no delete action. Below zero it reads "In your favor $ X" like a Payment row.
- Existing rows render unchanged.
- `ledgerRowView` stays exhaustive.
- The new texts live in `web/src/copy/`.
- Testing Library tests with fetch faked cover the sub-line, the title, the amounts, the running balance and the missing delete action.
- `docs/product/payments.md` is amended.
- CI ends in `ci-ok`.

#### Risks

- drawing-unverified

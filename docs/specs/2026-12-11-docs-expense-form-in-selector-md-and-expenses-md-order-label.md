---
status: draft
---
## Goal

Write down the Add expense form, shipped in GH-839 part 2 and in #1164, in the product's definition. Do it in Spanish, in `docs/product/expenses.md` and `docs/product/selector.md`. Whoever later changes or tests the Expense form or the payment-method Selector can then rebuild and judge it without reading the code. The form then keeps behaving like New sale and Record payment, which protects the seller's job: recording an Expense from the phone in a few taps so that Profit and Cash are right. Documentation only: nothing on screen changes.

## Acceptance criteria

- `selector.md` names the Expense form (`ExpenseForm`, field "How you paid", optional, with "None") as a user of the payment-method Selector, alongside New sale and Record payment, with its options, loading state and empty-set line coming only from `usePaymentMethodOptions`.
- `selector.md` records the Expense form's exception. While editing, the stored method's name shows unmarked while the list is pending or has failed. The "no longer available" mark shows only after a successful load that leaves the method out, or after a 404 `payment_method.unavailable`, the same rule as New sale and Record payment, and the decision is taken only in `howYouPaidView`.
- `selector.md` says the form sends the Expense's stored `payment_method_id` on every save until the seller picks another method or None, never `null` because the list did not load or failed.
- In `selector.md`, the How you paid list appears in Historial, in the walked state `expense/method-selector-open`, and in the form's drawing line, where `GastoNuevo` draws two chips and the definition wins.
- `expenses.md` lists the fields in order with their labels (Amount, Category, Details (optional), Date as the compact "Today" row, How you paid with None to clear it) and the Save label ("Save expense", then "Save expense · {amount}").
- `expenses.md` M17 keeps its two "nothing is lost" checks and adds that with no Expense category Save stays disabled (`aria-disabled`), no request goes out on a tap or on Enter in Amount or Details, and the field shows "Pick a category" with no reason sentence of its own and never the amount's sentence (cross-reference M39).
- `expenses.md` M26 and M27 compare the 4 weeks before with the 4 weeks after the form's delivery, read per week from the data. M26 is met when the share with a Payment method is higher after than before, M27 is a signal with no threshold, and an empty window reads "no data", never 0 % and never a pass.
- `expenses.md` adds M45, the Design capture bar at 320, 375 and 430 px, each in light and dark, judged by eye against `GastoNuevo` and `GastoNuevoOscuro` under Drawing as guide. A width that cannot be captured is "not compared" (never a pass, never AE 0, never blocking), and the capture is review evidence, never a Gate step.
- M36 and M38 point to M45 in one line each, and one line explains that M34 to M44 were already taken; M34 to M44 otherwise keep their content.
- Both docs are in Rioplatense Spanish, with glossary terms, identifiers and on-screen words in English, and neither contradicts the other or the glossary (Payment method, Selector, Expense, Growable set).
- No generated doc is touched, and no code, Copy module, test or Mobile check file changes.

## Out of scope

- Any change to the code, the screen, the Copy module, the tests or the Mobile check.
- A reason sentence of its own for the missing Expense category: that would be a separate task that changes the screen.
- Renumbering or rewriting M34 to M44.
- A numeric target for M26, a threshold for M27, or an automated threshold for the Design capture.
- Any generated doc: indexes, screen images, the screen registry.

## Decisions

- The design-capture bar goes in as M45, not as M34 to M39 or M42.
  - Reason: M34 to M44 are already live metrics that other docs may cite. Overwriting them would break the "no contradictions" success criterion.
- M17 records that with no category the form shows no reason sentence, only "Pick a category" and a disabled Save.
  - Reason: that is what shipped (`ExpenseForm.tsx`; a category reason on tap was out of scope in #1164). This task is documentation only and cannot describe behaviour the seller does not see.
- M17 adds to its "nothing is lost" checks rather than replacing them.
  - Reason: dropping checks that are still true would leave behaviour with no definition.
- M26 and M27 use the 4 weeks before and after the form's delivery (GH-839 part 2), with "no data" for an empty window and no hard target.
  - Reason: there is no baseline to set a number against, and a business that records few expenses must not read as a success or a failure.
- `selector.md` names only the walked state `expense/method-selector-open` for the form.
  - Reason: it is the only state the docs already document (M38). Listing others would describe states that may not exist.

## Risks

The written definition could drift from the code if master changed the form after the PM read it. Check `ExpenseForm.tsx` and `howYouPaidView` before merging.

## Screens

none

## Slices

### expense-form-docs

#### Acceptance criteria

- `selector.md` lists the Expense form as a user of the payment-method Selector. It records the stored-method exception (unmarked while pending or failed; marked only after a successful load without it or after a 404 `payment_method.unavailable`) and adds How you paid to Historial, to the walked state `expense/method-selector-open` and to the drawing line.
- `expenses.md` writes the field order and labels in one place.
- `expenses.md` M17 covers a disabled Save with no category, with no request and no reason sentence.
- `expenses.md` M26 and M27 have their 4-week before/after window and "no data".
- `expenses.md` M45 holds the 320/375/430 px light/dark design-capture bar, M36 and M38 point to it, and one line records the renumbering.
- Both docs are in Spanish, consistent with each other and the glossary, and no generated doc or code file changes.

#### Risks

- none
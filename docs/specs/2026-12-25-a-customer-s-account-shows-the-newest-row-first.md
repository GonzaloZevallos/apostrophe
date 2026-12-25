---
status: draft
---
## Goal

A seller who opens a Customer's card sees the latest Sale or Payment at the top of the Account, so they can answer or confirm it on the spot without scrolling through old history. Today the Account reads oldest first. The change covers the phone and the computer, including the card seen behind Edit customer and behind Record payment. It also writes down the "Newest first" rule that the Account now follows.

## Acceptance criteria

- The Account shows the API's rows in exact reverse order: the ledger's last row is first and its first row is last. Rows of the same day or with the same `recorded_at` are reversed as they came, never sorted again.
- With several hundred rows, every row is rendered and none is missing. There is no lazy list, "Show more" or shown count.
- When the Account has loaded and has rows, the first row's running balance equals the Balance, a Credit included. The front calculates no balance.
- "Delete payment" is offered only on Payment rows, decided by `row.kind === 'payment'`, and sends the id of the Payment in the tapped row.
- `CustomerCardBehind` (behind Edit customer on a phone) and `ClienteFicha` (also the card behind Record payment) show the same order.
- `shownRows` in `accountRows.ts` returns a reversed copy and leaves its input unmutated. `deleteRowIndices` and its tests are gone, and the file's header comment describes the current code.
- `shownRows` has tests for a same-day Sale and Payment in both recording orders, a tie on `recorded_at`, a Credit and the unmutated input.
- No file under `app/` changes, no `deposit` kind is added to the front's `AccountRow`, and no user-facing text changes.
- Every test that relied on the old order is migrated, and no element is put back for a locator (D-69509906).
- `docs/product/newest-first.md` exists in Spanish with the job, the rule, its full exception, the note on charts and the Account's order. It says the rule applies only to the Customer's Account for now and has no failed-read section.
- `CONTEXT.md` has a "Newest first" entry that points to that file.
- `docs/product/customers.md` has the new job, criterion 72 on the order only, and the order stated in "La ficha de un Customer" and "La tarjeta de atrás" with a link to `newest-first.md`. No sentence in the file states the old order.
- `docs/product/payments.md` criterion 5 keeps every bullet and adds that the screen shows the same ledger reversed with the calculation order unchanged. "En pantalla: la ficha del cliente" says the rows are exactly reversed. Criterion 9 and "Volver donde estabas" are unchanged.
- `DESIGN_STANDARDS.md` has a short "Visual bar" section in English with only the rule and its exception.
- The PR records that the `ClienteFicha` and `ClientesCompu` comparisons were looked at, and lists any difference found.

## Out of scope

- Where the page is after saving a Sale or a Payment.
- Analysis and every other list the rule reaches.
- How a failed read of the Account is handled, and the Account heading.
- The Record payment preview, which stays oldest first.
- The ledger's calculation order and the Settlement order.

## Decisions

- This task writes `docs/product/newest-first.md` new, although the request says it already exists.
  - Reason: the file is not on this base, and `customers.md` and `payments.md` need it to link to. The request and the interview already settle its content.
- The copy of that file on the `agentic/GH-1980` branch is not brought in and must not replace this one later.
  - Reason: the request says nothing is to be brought in from that branch.
- The file has no section on failed reads, so part 3 of GH-1980 adds "Cuando la cuenta no se puede leer" itself.
  - Reason: a definition describes only what the product does, and this part does not build that behaviour.
- "Latest" means latest in the ledger, so a Sale or Payment recorded late with an earlier date may not be the top row.
  - Reason: each running balance is only right in its ledger place, and the first row must equal the Balance.
- The addendum to ADR-0012 stays the only full statement of how the ledger is ordered and calculated.
  - Reason: this task changes how the ledger is shown, not how it is worked out, and two statements could drift apart.

## Risks

- A test that relied on the old order could keep passing while checking the wrong row, so each one is reviewed and not only the failing ones.
- Reversing the API's rows in place would corrupt the cached response; the unmutated-input test covers it.
- Later parts of GH-1980 were planned around a different copy of `newest-first.md` and must edit the one delivered here.

## Screens

The screens come from the design stage.

## Slices

### account-newest-first

#### Acceptance criteria

- The Account shows every row of the ledger in exact reverse order on the phone and the computer, including behind Edit customer and behind Record payment.
- The first row's running balance equals the Balance, a Credit included, and the front calculates no balance.
- "Delete payment" is offered only on Payment rows and removes the Payment in the tapped row.
- The tests that relied on the old order are migrated without putting any element back.
- `newest-first.md`, `CONTEXT.md`, `customers.md`, `payments.md` and `DESIGN_STANDARDS.md` describe the new order as stated in the criteria above.

#### Risks

- none
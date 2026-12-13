---
status: draft
---
## Goal

The Sale bill (`bill` inside `GET /api/sales/{id}`) carries the amount already paid of a part-paid sale, so the Receipt image (later parts of GH-1056) can tell the customer how much of that sale is paid and how much is still owed. The figure comes from the server, never from the phone. This serves sellers who share a part-paid sale and the customers who read it. Nothing on screen changes in this part.

## Acceptance criteria

- `BillPayment` in `app/sales/domain/sale_bill.py` has `paid: int | None`, and its `__post_init__` rejects any `BillPayment` where `paid` is set unless the state is `owed` and 0 < paid < total, and rejects a part-paid `owed` without `paid`.
- `bill_payment_of` fills `paid` from `SalePayment.paid`, in the same single Settlement pass that gives `still_owed`, with no second Settlement read.
- A sale with total 0 stays `none`, with `paid` null.
- `BillPaymentOut` in `app/sales/adapters/schemas.py` has `paid: MoneyOut | None`. `SaleBillOut` stays closed (`extra=forbid`), and `bill.payment.paid` is always present in the response.
- An HTTP test with `TestClient` and the `client` fixture: a customer sale with a later Payment for less than the total has `bill.payment.paid` equal to the detail's `paid`, greater than 0 and less than the total.
- HTTP tests: a paid sale (on the spot and settled later), an unpaid sale and a gift-only sale each have `bill.payment.paid` present and null.
- Domain unit tests cover the invariant for paid, part-paid, unpaid and none.
- The `SaleBill` payment type in `web/src/api/sales.ts` and the front's bill payment key list have `paid` in the existing money wire shape. The OpenAPI snapshot is updated, and the contract vitest passes.
- `renderSaleBill`'s output is unchanged (`saleBill.cases.json` has 0 differences), no screen changes, and `docs/api/**` is untouched.

## Out of scope

- The Receipt image, sharing it, and every other part of GH-1056.
- Any change to the Sale bill text or to any screen.
- Deposits (GH-1063).
- `docs/api/**`.
- New routes or tables.

## Decisions

- A Deposit counts as paid, with no special case: `paid` is always total − `still_owed`.
  - Reason: ADR 20261125 starts the Settlement of that sale at its total minus the Deposit, and the Payment state entry defines `paid` as what the Settlement has covered.
- `bill.payment.paid` is always present on the wire, and null outside a part-paid sale.
  - Reason: this matches `still_owed`, keeps the shape fixed so the receipt reads one field without telling absent from null, and keeps the contract change to one nullable field.
- `paid` only appears inside the existing `owed` state. A sale paid on the spot is `paid` and never carries an amount paid.
  - Reason: the payment-state table of the Sale bill already settles which state each sale is in, and only `owed` can be part-paid.

## Risks

Money rounding: `paid` is an exact integer difference. Any recomputation outside the Settlement pass could disagree with the detail's `paid`, which would be a defect.
The front key list and the OpenAPI snapshot must change together, or the contract vitest fails.

## Screens

none

## Slices

### sale-bill-paid-amount

#### Acceptance criteria

- `BillPayment.paid` is set exactly when the state is `owed` and 0 < paid < total, enforced in `__post_init__` and filled by `bill_payment_of` from `SalePayment.paid`.
- `BillPaymentOut.paid` is a nullable `MoneyOut`, always present. `SaleBillOut` stays `extra=forbid`.
- HTTP tests: part-paid gives `bill.payment.paid` equal to the detail's `paid`; paid, unpaid and gift-only give it null.
- The front `SaleBill` type, the key list and the OpenAPI snapshot include `paid`, and the contract vitest passes.
- `renderSaleBill`'s text and every screen are unchanged, and `docs/api/**` is untouched.

#### Risks

- money-rounding
- contract-snapshot-drift

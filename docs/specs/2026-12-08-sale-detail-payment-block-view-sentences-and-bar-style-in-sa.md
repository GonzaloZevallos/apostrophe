---
status: draft
---
## Goal
This part adds the text-state functions and copy for the sale detail's payment block (GH-1279 part 1, groundwork for GH-1276 part 2). The functions are `paymentBlockView`, `paymentBlockText` and `paymentBarStyle` in `web/src/screens/ventas/salePayment.ts`, next to the chip's functions.

The block is for a seller with one recorded sale open on the phone. It will show whether the sale is paid, part-paid or unpaid, how much is still owed, how much the Settlement has covered and the method when there is one, so the seller can give the customer the right amount without doing any arithmetic. No screen uses the functions yet.

## Acceptance criteria
- `paymentBlockView` takes `Pick<Sale,'payment_state'|'still_owed'|'paid'|'total'|'payment_method'>` and the money format. It returns the variant (`paid`, `unpaid`, `part_paid` or `unknown`), the formatted owed figure for `unpaid` and `part_paid`, the formatted covered figure for `part_paid`, the trimmed method or null when blank, and the raw `paid` and `total`. It never subtracts.
- These cases give `unknown`:
  - `payment_state` is null or any value other than `paid`, `part_paid` or `unpaid`;
  - `unpaid` whose `still_owed` is null, not finite, 0 or less, or formats as zero;
  - `part_paid` whose `paid`, `still_owed` or `total` is null or not finite;
  - `part_paid` whose `total` is 0 or less;
  - `part_paid` whose `paid` or `still_owed` falls outside (0, total);
  - `part_paid` whose owed figure formats as zero.
- `paid` stays `paid` whatever `total` or a leftover `still_owed` say, and it carries no owed or covered figure.
- `paymentBlockText` returns the sentence from these keys in `web/src/copy/sales.ts`:
  - `detail.payment.unpaid`: "owed · nothing covered yet"
  - `detail.payment.partPaid`: "still owed · {paid} covered"
  - `detail.payment.partPaidMethod`: "still owed · {paid} covered with {method}"
  - `detail.payment.paidMethod`: "Paid · {method}"
  - `detail.payment.paid`: "Paid"
  - `detail.payment.unknown`: "Payment can't be shown"
  - `detail.customer.none`: "No customer"
- `paymentBlockText` uses the method key on `paid` and `part_paid` only when a method is present, and never shows a method on `unpaid` or `unknown`.
- The seven keys are registered with the checker in `web/src/copy/limits.ts`. A `method` placeholder sample is added to `web/src/i18n/placeholders.ts` only if the checker needs it.
- `paymentBarStyle` returns `{ '--paid': n, '--total': n }` from the view's raw `paid` and `total`. It turns null or non-finite values into 0, substitutes no value and computes no ratio, percentage or subtraction.
- `--paid` and `--total` are declared once, through a `declare module 'react'` `CSSProperties` augmentation, with no cast.
- Unit tests cover every variant and every unknown edge.
- A parity table checks the new view against `paymentView`'s variant wherever the new view is not stricter. The `unpaid` edges are recorded as deliberate differences.
- A test fails if the new functions call `paymentView` or `paymentText` or use any `sales:card.payment.*` key.
- `paymentBarStyle` is tested with the decoded MoneyOut values of a part-paid fixture, at money scale 0 and at scale 2.
- No front code, test helper or stub builder subtracts `still_owed` from `total`.
- The chip's functions, texts, CSS, colorCensus entries, tests and e2e locators are unchanged.
- The new functions are listed in `web/scripts/docs/front-exclude.json`, and no screen imports them.

## Out of scope
- Wiring any screen: the sale detail block, the bar's rendering, the drawing check and the phone check belong to the later parts of GH-1279.
- Any change to the Sales list chip, the Sales list or the API.
- Working out on the front which payment covered which sale.
- Reading `detail.customer.none` from any code.

## Decisions
- An `unpaid` sale whose `still_owed` is missing, not finite, 0 or less, or formats as zero becomes `unknown`. This is stricter than the chip.
  - Reason: a block that says "owed" with no figure or a $0 figure is a guess, and the job requires the block to say it cannot show the payment rather than guess.
- A `paid` sale stays `paid` whatever `total` or a leftover `still_owed` say, and it shows no figure.
  - Reason: the Settlement decided the state, the sentence needs no figure, and an unrelated bad field must not hide a settled sale.
- `paymentBarStyle` passes on the raw `paid` and `total` and turns null or non-finite values into 0.
  - Reason: the paid figure comes only from the API, and 0 lets the aria-hidden bar draw empty instead of getting `NaN`.
- `unpaid` and `unknown` never show a method, and a blank method falls back to the key without a method.
  - Reason: nothing has been covered on an unpaid sale, an unknown state must not suggest a method, and no separator may be left dangling.
- `detail.customer.none` is registered as copy only.
  - Reason: the part that wires the detail uses it for a Sale without a customer, as D-62e6dc23 allows for the module.

## Risks
- The "formats as zero" check could use a different formatter from the one the screen will use, so its edges could disagree with what the seller sees. Use the same Money format helper the chip uses.
- The limits checker or an unused-key lint could flag `detail.customer.none` before it is wired. The wiring part clears that flag.

## Screens
none

## Slices
### payment-block-functions
#### Acceptance criteria
- `paymentBlockView`, `paymentBlockText` and `paymentBarStyle` exist in `salePayment.ts`, with the variants, unknown edges, sentences and bar values set out in this Spec.
- The seven copy keys are in `web/src/copy/sales.ts` and registered in `web/src/copy/limits.ts`.
- The unit tests cover every variant, every unknown edge, parity with `paymentView`, the ban on chip keys and functions, and the bar at money scale 0 and 2.
- The chip is unchanged, and the new functions are listed in `web/scripts/docs/front-exclude.json`.
#### Risks
- formatter-mismatch
- unused-copy-key-flag

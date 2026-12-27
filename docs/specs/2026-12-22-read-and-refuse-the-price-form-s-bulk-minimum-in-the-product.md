---
status: draft
---
## Goal

A seller who sets a new price with a Bulk price on a Product not sold by the gram, and gets its Bulk minimum wrong, is told what to enter in the way that Product is measured. They can fix it and save the price without guessing. The New price form of an existing Product reads and refuses the Bulk minimum in the Product's own Unit. For a Product in `gram`, every text stays as it is today. This is part 1 of 2 of GH-1788.

## Acceptance criteria

- For a Product in `gram`, a Bulk minimum with too many decimals, too large, empty with a Bulk price typed, zero, negative or unreadable shows "Check the grams entered" under the field.
- For a Product in another known Unit, too many decimals shows that Unit's shared refusal, e.g. "Units take whole numbers only." for `unit`.
- For a Product in another known Unit, more than 13 whole digits shows "Enter a smaller quantity."
- For a Product in another known Unit, an empty Bulk minimum with a Bulk price typed, zero, a negative or an unreadable value shows "Enter a quantity above 0."
- For a Product whose Unit is missing or unknown, every Bulk minimum refusal shows "Check the minimum entered", with no final period, and the value is read with up to two decimals.
- The server codes `quantity.too_many_decimals` and `grams.invalid` show, under the Bulk minimum, the same text the form gives for too many decimals and for an invalid quantity in that Unit case.
- After any of these refusals, what was typed is still in the form, and a refusal by the form sends no request.
- An accepted Bulk minimum is sent as the quantity typed, in the normalised form the request specifies for each Unit case.
- For `gram`, `kilogram` and a missing Unit, 13 whole digits are accepted and 14 are refused, leading zeros not counted.
- With Bulk price off, neither bulk field is drawn and nothing about it is sent.
- The Unit argument (`Unit | null`) is required and has no default in `readPriceValues`, `fieldOfCode` and `PriceForm`, and Onboarding passes `'gram'` explicitly.
- `web/src/screens/onboarding/Steps.test.tsx` passes unchanged, and no existing assertion about the gram form is changed or weakened.
- `docs/product/product-unit.md` describes, in Spanish, the refusals per Unit that are live after this part.
- The pull request has the `ci-ok` check green.

## Out of scope

- The form's labels, help lines and keyboard, which still speak of grams until part 2.
- New product, the API, Onboarding wording, "Price per gram" in Today's prices, New sale, and the words in stock, Home and Analysis.
- Migrations, ADRs, architecture documents and new e2e tests.

## Decisions

- A negative Bulk minimum is refused with the same text as zero or an unreadable value.
  - Reason: the seller has to do the same thing in each case, which is enter a quantity above 0.
- For another known Unit, a Bulk minimum with too many decimals that is also too large shows the decimals refusal.
  - Reason: it is the shared rule every other quantity field already follows.
- `PriceFields` does not take the Unit in this part.
  - Reason: it would only serve the labels, help lines and keyboard, which belong to part 2.

## Risks

- Until part 2 lands, a Product in another Unit shows a label in grams next to a refusal in its own Unit. This is accepted.
- Onboarding also starts to refuse a Bulk minimum of 14 or more whole digits, with its existing gram text. This is expected.

## Screens

The screens come from the design stage. The change only replaces the refusal text under an existing field and adds no layout or control.

## Slices

### bulk-minimum-refusals-by-unit

#### Acceptance criteria

- Each row of the refusal table shows its literal text for Products in `unit`, `kilogram` and `gram`, one with no Unit and one with an unknown Unit, whether the form or the server refuses.
- What was typed stays after a refusal, a refusal by the form sends nothing, and an accepted Bulk minimum is sent as the quantity typed.
- For `gram`, `kilogram` and a missing Unit, 13 whole digits are accepted and 14 are refused.
- The Onboarding tests pass unchanged, and no existing assertion about the gram form is changed or weakened.
- `docs/product/product-unit.md` describes the live refusals per Unit in Spanish, and `ci-ok` is green.

#### Risks

- none

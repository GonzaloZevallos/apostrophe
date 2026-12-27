---
status: draft
---
## Goal

A seller whose Product isn't sold by weight can say what it is sold by, and then price, stock and sell it in that Unit. The existing rename form becomes "Edit product", with a "Sold by" choice of the seven Units. When the Product already has history, the form shows the Unit and why it can't change. The Product page shows the Unit as text. The server already supports all of this; only the front changes.

## Acceptance criteria

- The Product page's pencil and the form it opens are both named "Edit product", and the form's only save button reads "Save".
- The form shows Name and then "Sold by", a single choice of Unit, Gram, Kilogram, Liter, Milliliter, Meter and Centimeter, with the current Unit checked.
- The options wrap, with 8px gaps and touch targets of at least 44x44.
- Save sends `name`, and sends `unit` only when the picked Unit differs from the current one.
- Leaving with a picked but unsaved Unit is treated as leaving with unsaved changes.
- When the picked Unit differs and the Product has a Price entry of any date, "Saved prices keep their amounts, now per {abbr}." shows under the field with the picked Unit's abbreviation, and it goes away when the current Unit is picked again.
- With `unit_locked`, the form offers no Unit options, shows the Unit's name and "Can't change: this Product already has sales, stock or withdrawals.", and still lets the name be saved.
- A `product.unit_locked` refusal shows "Cannot change: this product already has sales, stock or withdrawals." under "Sold by".
- A fit refusal on `bulk_minimum` shows "A saved bulk minimum has too many decimals for this unit. Pick another unit." under "Sold by".
- A fit refusal on `low_stock_threshold` shows "Warn when below has too many decimals for this unit. Pick another unit." under "Sold by".
- After any Unit refusal the form stays open with the typed name and the picked Unit; name refusals still show under Name.
- The Product page shows "Sold by: {unitName}" near the name as text, also for an Archived Product.
- With an unknown or missing Unit, no option is checked, the page does not draw the "Sold by" line, and the name can still be saved.
- After a save that changed the Unit, `invalidateProductUnit` in `api/keys.ts` invalidates both `varieties` and `stock`.
- Component tests cover the current Unit, a change sent, unchanged not sent, the locked state, the saved-prices line and both kinds of refusal.
- One phone e2e creates a Product, edits it to "Unit", prices it, adds stock, records a Sale of 3 and finds "3 u" in the Sale detail.
- There is one WalkState for the form and one for the locked field.
- Existing tests that looked for the old names use the new ones, and no old element is kept for them.

## Out of scope

- Sending `unit` when a Product is created, the choice on New product or Onboarding, and a default Unit.
- The wording of the price form ("Price per gram", "Minimum in grams"), New sale, stock, Home and Analysis.
- `docs/product/units.md`, and glossary changes beyond what a test requires.
- Any change to the server.

## Decisions

- The refusals say "product" in lowercase, while the locked line keeps the owner's capital.
  - Reason: The writing standard uses lowercase in running text, and the locked line's exact words were set by the owner.
- The low stock refusal names the field "Warn when below".
  - Reason: It is the label the seller sees on the screen where that number is fixed.
- The app's name for `kilogram` changes from "Kilo" to "Kilogram", in that one key only.
  - Reason: The owner chose "Kilogram" for the choice, and changing the other "kilo" texts would widen the task.
- After a `product.unit_locked` refusal the form does not switch to the locked state until it is opened again.
  - Reason: The owner asked that what was typed stays, and switching would remove the picked Unit.
- An unknown or missing Unit is never shown as grams.
  - Reason: A supposed Unit would tell the seller something false about their Product.
- A picked but unsaved Unit counts as an unsaved change.
  - Reason: The form already protects a typed name, and losing a picked Unit silently would be the same mistake.
- Tests that use the renamed texts are migrated in this task.
  - Reason: The owner's rule D-69509906 requires it and forbids putting the old element back.

## Risks

- New sale still labels quantities in grams, and it was not checked whether it accepts a Product sold by Unit all the way to saving. The phone e2e has to prove it.
- The task must fit in 15 hand-written files and 400 lines. If it does not, the WalkStates are cut first, then the Archived line, and the delivery says so.
- Until later tasks change their wording, some screens will speak of grams for a Product sold by another Unit.

## Screens

The screens come from the design stage: the Edit product form, its locked state, and the Product page with the "Sold by" line.

## Slices

### edit-product-unit

#### Acceptance criteria

- The seller can change the Unit of a Product without history from "Edit product", and the Product page shows it.
- A Product with history shows its Unit and the reason it can't change, with no options, and its name can still be saved.
- Each Unit refusal shows its text under "Sold by" and keeps what was typed and picked.
- The saved-prices line shows only when the picked Unit differs and the Product has a Price entry.
- The phone e2e goes from creating the Product to reading "3 u" in the Sale detail.

#### Risks

- new-sale-in-units
- size-limit
- grams-wording-elsewhere
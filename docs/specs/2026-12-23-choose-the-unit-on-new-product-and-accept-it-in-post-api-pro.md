---
status: draft
---
## Goal

Let a seller say what a Product is sold by while creating it, so they can price it, stock it and sell it in that Unit from the start, without fixing it afterwards. Today every new Product starts in `gram`; a seller who doesn't notice gets a price form in grams, and the Unit locks once the Product has Product history. New product gains a "Sold by" choice under Name, and `POST /api/products` accepts `unit`.

## Acceptance criteria

- Opening New product shows "Sold by" under Name with the same seven options and texts as "Edit product", and "Unit" picked.
- Saving without touching "Sold by" creates a Product in `unit`; saving with another option picked creates it in that Unit.
- With no name, picking "Gram" and then leaving asks first; picking "Unit" again and then leaving does not ask.
- After a refused save, and after a failed one, the name and the picked Unit are still there.
- On the phone the options wrap, and all seven measure at least 44x44.
- From a Product created with "Unit", with Bulk price on, the price form reads "Per unit, in whole pesos", "Minimum in u" and "From how many units it applies", and saves with a Bulk minimum, without opening "Edit product".
- For a Product in `gram`, every price form label, help line and refusal reads as before, and a missing or unknown Unit is never treated as `gram`.
- Onboarding shows no "Sold by", and its Product and price form stay in `gram`.
- A Product created by the Spreadsheet import is in `gram`.
- `POST /api/products` keeps a valid `unit`, creates in `gram` without one, and refuses an unknown value with nothing created.
- `register_product` takes a required Unit, and the only default for a new Product is `gram` in the `POST /api/products` request schema.
- Existing e2e specs that need grams pick "Gram" on New product, with no production default changed and no assertion weakened.
- `docs/product/product-unit.md`, `docs/product/quantity.md` and the Unit entry of `CONTEXT.md` say that the Unit is chosen on New product.

## Out of scope

- Any choice of Unit in Onboarding.
- Changing the API default.
- The words about grams on stock, Home, Analysis and Today's prices.
- Changes to "Edit product" or to the Unit lock.
- An extra warning or confirmation about the Unit picked at first.
- A migration, an ADR or an API break.
- Onboarding resuming a Product created by unit and left without a price, which belongs to #1760.

## Decisions

- The job covers every seller who adds a Product, not only those who don't sell by weight.
  - Reason: "Unit" is picked at first, so a seller who sells by the gram or kilo also makes this choice here.
- The main problem to solve is a Product left in the wrong Unit without the seller noticing; the extra step is secondary.
  - Reason: the Unit locks once the Product has Product history, so an unnoticed mistake can become permanent.
- Success is judged on the phone, and the computer gets the same field with no dedicated polish.
  - Reason: Phone first is the owner's criterion.
- "Sold by" is recorded as a requested addition to the `VariedadNueva` drawing, and any other departure goes to the owner.
  - Reason: the drawing shows only the name field, and the request asks for this field and its place.
- The Bulk minimum entry of `CONTEXT.md` is left as it is.
  - Reason: it already says the form asks for it in the Product's own Unit and has the single on-screen note the request describes.
- The Unit entry of `CONTEXT.md` is shortened to its definition, with links to the two capability files.
  - Reason: it had grown into a delivery history with outdated lines, and that detail belongs in `quantity.md` and `product-unit.md`.

## Risks

- A seller who sells by weight and doesn't look at "Sold by" gets a Product in "Unit"; "Edit product" can correct it only until the Product has Product history.
- More new Products will reach screens that still speak of grams.
- Many existing e2e specs create through New product and now get a Product by unit; the checks at delivery do not run e2e, so the affected specs must be run locally first.
- The work depends on #1837 being in the base.

## Screens

The screens come from the design stage.

## Slices

### unit-on-new-product

#### Acceptance criteria

- New product shows "Sold by" under Name with seven options, "Unit" picked, and each option at least 44x44 on the phone.
- The Product is created in the picked Unit, and with "Unit" it can be priced with a Bulk minimum without opening "Edit product".
- A Unit other than "Unit" is an unsaved change even with no name, and going back to "Unit" with no name leaves nothing unsaved.
- A refused or failed save keeps the name and the Unit.
- `POST /api/products` keeps a valid `unit`, creates in `gram` without one, and refuses an unknown value with nothing created.
- Onboarding and the Spreadsheet import still create in `gram`, and Onboarding shows no "Sold by".
- Existing e2e specs that need grams pick "Gram" on New product, with no assertion weakened.
- The product documentation and the glossary say that the Unit is chosen on New product.

#### Risks

- existing-e2e-assume-grams
- unnoticed-starting-unit
- depends-on-1837

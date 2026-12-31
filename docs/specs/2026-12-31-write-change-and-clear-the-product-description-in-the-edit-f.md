---
status: draft
---
## Goal

The seller writes, changes and clears a Product description from the "Edit" form of "In the catalog", on the Product's page. Today it can be saved only through the API.

It serves this job: when one of my Products has something Customers should know that its name, price and the other Catalog attributes don't say, I want to write it once on that Product, in my own words, from my phone, and correct or remove it when it stops being true, so Customers read it in the Catalog before they ask and I don't repeat it message by message.

The phone sets the priority. The computer gets the same capability through the same form.

## Acceptance criteria

- "Description" is a multi-line field, the last one in the form, after Aroma/flavor. It opens with the saved text, or empty if there is none.
- The field has no placeholder, help line, "(optional)", character count or length block.
- Writing or changing a description and saving shows "Catalog saved", and the Product's page shows the text with its line breaks.
- Emptying the field, or leaving only blank space, and saving removes the row from the Product's page.
- The save always sends `description` exactly as the field holds it, so changing only another attribute sends the saved description back unchanged.
- 500 characters save and 501 are refused, also with emoji and line breaks. Pasting more than 500 keeps the whole text, and "Save the catalog" is never blocked for length.
- A refused save shows "The description is too long" under the field, stores nothing (including other attributes changed in the same form) and keeps everything typed.
- Typing in Description clears that refusal, and only a refusal that belongs to Description. A text cut to 500 or fewer then saves.
- On a 390x480 phone window, after each refused tap, the whole refusal is visible between the sticky header and the pinned button. The test for this fails without the new CSS rule.
- Closing with an unsaved description asks for confirmation, as the other fields do.
- The other fields keep today's behaviour and markup, and the backend does not change.
- The description's text appears zero times in error messages, the browser console and browser storage.
- `docs/product/product-description.md`, `docs/product/varieties.md`, `docs/product/catalog.md` and the "Catalog attributes" and "Product description" entries of `CONTEXT.md` say, in Rioplatense Spanish, that the form offers the field. They describe no counter in the form and no walked state.
- The Mobile check reports nothing new, no file under `web/src/mobile-standard/offenders/` gains an entry, and `ci-ok` is green.

## Out of scope

- The live character counter and the walked mobile state, which are later parts.
- New product, Onboarding and Archived products.
- A preview, draft recovery and any notice about the Spanish layout.
- Any backend change.

## Decisions

- The front computes no length in this part and does not create `web/src/format/description.ts`.
  - Reason: the server alone decides the limit, and the counter that needs that function is a later part.
- If another User changed the description while the form was open, the last save wins.
  - Reason: the form saves what it holds, as it already does for the other Catalog attributes.
- A second tap while still over the limit shows the refusal and brings it into view again.
  - Reason: the seller must see why every refused save did not go through, not only the first one.
- The job already recorded for the Product description is kept, with "from my phone" and "correct or remove it" added.
  - Reason: this part closes the gap that job had, and an outdated description misleads Customers.

## Risks

- The pinned button can cover the refusal on a short phone window. The new CSS rule and its browser test cover this.
- The save now always includes the description, so a form that opened with the wrong text would overwrite the saved one. The test that changes only another attribute covers this.
- The existing hook that brings a refusal into view must also run on a second refusal with the same text. This has to be confirmed while building.

## Screens

The screens come from the design stage.

## Slices

### description-in-edit-form

#### Acceptance criteria

- From the Product's page, the seller writes, changes and clears a Product description, and the page shows the saved text with its line breaks or no row.
- Over 500 characters, the save is refused under the field, nothing is stored, everything typed stays, and the refusal is in view above the pinned button on the phone.
- Saving only another attribute sends the saved description back unchanged, and closing with an unsaved description asks for confirmation.
- The description's text never reaches error messages, the browser console or browser storage.
- The product docs and the two glossary entries describe the field as shipped.
- The Mobile check reports nothing new, no offender list grows, and `ci-ok` is green.

#### Risks

- none
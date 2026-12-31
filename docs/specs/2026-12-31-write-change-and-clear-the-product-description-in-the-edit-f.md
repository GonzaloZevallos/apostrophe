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
## Look at the open form

Looked at on 2026-12-31 by the Developer of this task, in the running app (Vite build and the end-to-end backend, headless Chromium, screen captures viewed as contact sheets, one per width and theme; the captures are not on the branch). It was not a physical phone or a person's own computer. Sizes: 320x640, 390x844, 1024x768, 1280x800 and 1440x900, each in light and dark.

States seen at every size and theme:

- Loading: the page was reloaded with the form open and the catalog read held. The Product page shows its placeholders and no form; the form appears once the read answers.
- Empty, then the Description field focused (accent line shows). The focus line on the other controls was not captured in this look. `web/e2e/varietySheet.spec.ts` asserts it for Close, the switch and "Save the catalog" at phone width only, and for the four text fields at phone and computer width; it does not set the dark theme.
- Written (500 characters with line breaks, emoji and a long address with no spaces), then read on the Product page and reopened focused: the text wraps, with no sideways scroll.
- Saving (button disabled), then over the limit (501 characters): "The description is too long" shows under the field, above "Save the catalog", and the typed text stays.
- Changed, then cleared, each read back on the Product page.

No fault was found in how the open form is drawn.

### In view after clicking the edit icon of "In the catalog", at 1024, 1280 and 1440 px

**Yes**, after the fix below.

The first look found a fault: the form opens near the top of the Product page, not where the icon is, so with the page scrolled it opened partly or wholly out of view (at 1024x768, with the icon at the top of the window, nothing of it showed). It is fixed in this task: on a computer the form is brought into view when it opens, and closing it returns the page to where it was.

Seen again after the fix, at the three sizes in both themes, with the page not scrolled, with the edit icon at the middle of the window and with it at the top: the title, Close, every field and "Save the catalog" are in view, and after Close the page is back at the scroll position it had before the click.

The other edit forms of the Product page open where they did before; this task does not change them.

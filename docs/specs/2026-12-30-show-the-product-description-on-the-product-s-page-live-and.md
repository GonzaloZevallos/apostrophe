---
status: draft
---
## Goal

A seller who opens one of their Products, live or archived, can read the whole Product description saved on it, exactly as it is saved. They can then tell whether it still holds or needs fixing before a Customer reads it, or before they restore the Product. It is one read-only row at the end of "In the catalog". This is part 3 of GH-2302. Nobody can save a description yet, so until a later part adds writing, the page looks as it does today.

## Acceptance criteria

- A live Product with a saved description shows it as the last row of "In the catalog", after Aroma/flavor, under the label "Description".
- An archived Product with a saved description shows the same row last, and attributes never set are still left out.
- The row shows the whole saved text, up to 500 characters, with its line breaks and no "see more".
- The label sits above the text, and the row spans the full width of the section in the same label and value style as the other rows.
- Links and `**` in the text appear as plain text: nothing in the row is tappable or bold because of them.
- The row also shows for a Hidden, sold-out or unpriced Product, and does not depend on the Catalog language.
- A Product without a description shows no Description row, no label and no "—", and its page looks exactly as before.
- With a 500-character description that has line breaks and a long link without spaces, the page never scrolls sideways on a 320px phone or on the computer, in light and dark.
- The Mobile check walks the Product's page with that long description and reports nothing new, and no offender list grows.
- The walked state stubs its response: it does not write to the backend or change the shared sample data.
- The description never reaches the browser console, browser storage, an error message or a log line.
- `docs/product/varieties.md` describes the row, live and archived.
- `CONTEXT.md` and `docs/product/product-description.md` record "Description" as the word in the app and still say that no route or screen accepts a description.
- The PR lists the accepted drawing departure #1.

## Out of scope

- Writing or editing a description, and any hint about how to add one.
- A "see more", tappable links or formatted bold text.
- Changes to the Catalog text or the Spanish layout.
- Changes to the API: both Catalog reads already return the description.

## Decisions

- The page shows the text as it is saved, not as a preview of the Catalog.
  - Reason: the job is to check what is saved, and the Spanish layout never shows the description, so a preview would promise something false.
- The row depends only on whether a description is saved, never on whether the Catalog offers the Product.
  - Reason: archived, hidden, sold-out and unpriced Products are the ones whose description cannot be read anywhere else in the app.
- Links are not tappable and `**` stays visible.
  - Reason: the seller is checking the saved text, and formatting it would add scope the request does not ask for.
- The screen says "Description", while docs and code keep saying "Product description".
  - Reason: the label is on the Product's own page, where "Product" adds nothing.
- The row ships although the approved drawings do not show it.
  - Reason: the owner accepted it for the live and archived pages on 2026-12-30 ("Drawing 1: accept").
- If the read of the Catalog attributes fails, the page behaves as it does today and says nothing about the description.
  - Reason: the page must not suggest that there is no description when it could not read it.
- The computer is checked separately from the Mobile check.
  - Reason: the owner asked for the long text to be checked on the computer too, and the Mobile check only walks the phone.

## Risks

- The need is assumed, not observed, because no seller can save a description yet.
- No real Product shows the row until writing ships, so a defect would be caught only by tests and review.
- A long link without spaces could push the page sideways if the wrapping rule misses one of the two layouts.

## Screens

The task touches the UI, and its screens come from the design stage.

## Slices

### product-page-description-row

#### Acceptance criteria

- A live and an archived Product with a saved description show the full text, with its line breaks, as the last row of "In the catalog", labelled "Description".
- A Product without a description shows no Description row, no label and no "—".
- With a 500-character description that has line breaks and a long link, the page never scrolls sideways on a 320px phone or on the computer, in light and dark.
- The Mobile check walks that state from a stubbed response, reports nothing new, and no offender list grows.
- The description never reaches the browser console or browser storage.
- `varieties.md`, `product-description.md` and `CONTEXT.md` describe the row and its "Description" label.

#### Risks

- none
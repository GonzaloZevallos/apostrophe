---
status: draft
---
## Goal

Let a Business's Catalog language (`english` or `spanish`) be saved with the Catalog header and footer, and return it in every API answer that carries the Catalog. It serves sellers whose Customers read a different language from the one the seller uses in the app.

This is one step of that job, not all of it. The Catalog text does not follow the choice yet and no screen offers it; both are later parts of GH-2301.

## Acceptance criteria

- `PUT /catalog/header-footer` with `spanish` stores and returns it; a later save without the field, or with null, keeps `spanish`; a save with `english` switches it back.
- `GET /catalog`, `PUT /catalog/header-footer` and `PUT /catalog/products/{product_id}` all return `catalog_language`.
- An unknown value answers the app's ordinary validation 422, with no new `catalog.*` code, and changes nothing, header and footer included.
- A refused header or footer leaves the stored language unchanged.
- One Business's save never changes or reveals another's value; the Business comes from the Session, never from the request.
- A Spreadsheet import over a stored `spanish` keeps it.
- The Business export of a Business with `spanish` stored says `spanish`.
- The Catalog text is byte-identical whichever value is stored, through `GET /catalog` and through the text Telegram publishes.
- A stored value outside `english` and `spanish` makes reading the Catalog through the API fail and is never read as `english`.
- No code that builds Catalog text reads the stored value, and `app/catalog/adapters/business_language.py`, `app/catalog/domain/text.py` and `app/pinned_catalog/` are unchanged.
- The API contract snapshot `tests/fixtures/openapi_snapshot.json` includes the new fields.
- `docs/product/catalog.md` has the three edits of the request, word for word, so it no longer says that no request body names a language nor that storing the choice is pending.
- `docs/product/catalog-language.md` and the Catalog language entry in `CONTEXT.md` say that the API accepts and returns the value, that no screen offers it and that the Catalog text does not use it.
- The check `ci-ok` is green on the pull request head.

## Out of scope

- Writing the Catalog in the chosen language.
- Offering or showing the choice on any screen; `web/` is not touched.
- Making Spanish a Selectable language, or changing the Stored language.
- Translating the seller's own text, such as the header and footer.
- Any database schema change.
- The generated docs, `docs/api/**` and `docs/architecture/generated/**`.

## Decisions

- A corrupt stored value does not stop publishing to Telegram, and the Business export copies it as stored.
  - Reason: Building the published text never reads the value, and the export copies what is stored without interpreting it.
- A header and footer save that names a valid language replaces a corrupt stored value.
  - Reason: The save states the new value, so it does not need to read the old one.
- The unobserved assumption about sellers rewriting the text by hand stays in `catalog-language.md`, marked as not observed.
  - Reason: Nobody has confirmed it, and a different answer would not change this part.

## Risks

- A corrupt stored value could make a save that keeps it fail while answering, after the write was already kept. Only a value written outside the app can cause this.
- The name `language` already means the `CatalogLanguage` port in `set_header_footer`; confusing it with the new `catalog_language` would tie the stored choice to the text.

## Screens

none

## Slices

### catalog-language-api

#### Acceptance criteria

- The header and footer save stores `spanish` or `english`, keeps the stored value when the field is missing or null, and refuses any other value with the ordinary 422 without changing anything.
- A refused header or footer leaves the stored language unchanged.
- The three routes that answer with the Catalog return `catalog_language`, and a corrupt stored value fails instead of reading as `english`.
- A Spreadsheet import keeps a stored `spanish`, the Business export says `spanish`, and one Business's save never changes another's value.
- The Catalog text and the text Telegram publishes are byte-identical under both values.
- The API contract snapshot, `docs/product/catalog.md`, `docs/product/catalog-language.md` and `CONTEXT.md` describe the new behaviour.
- The check `ci-ok` is green on the pull request head.

#### Risks

- none

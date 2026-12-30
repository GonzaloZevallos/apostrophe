---
status: draft
---
## Goal

A Business that has `spanish` stored as its Catalog language gets its Catalog written in the approved Spanish layout everywhere the Catalog is used: `GET /catalog`, the Catalog screen, Copy, Share, Test it, Publish and the Pinned catalog. It is for sellers whose Customers read a different language from the one the seller uses in the app, so that each day's Catalog is ready without rewriting or translating it.

A Business on `english` keeps exactly today's text. No screen offers the choice yet, so for now `spanish` can only be set through the API.

## Acceptance criteria

- With `spanish`, `GET /catalog`, Test it, Publish and the Upkeep all give the same Spanish layout for the same data.
- With `spanish`, the header, the footer and the Product names keep the seller's own words; the app never translates them.
- With Bulk price switched off in Settings, Prices, the Spanish text leaves it out.
- With the forced test language on, neither the Spanish text nor its nothing-to-offer message changes.
- For a Business with a Pinned catalog, a saved Catalog language change that alters the text makes exactly 1 edit in place, sends 0 new messages and needs no new Test send.
- One save that changes the header, the footer and the Catalog language together makes exactly 1 edit.
- A save that leaves the text identical makes 0 edits.
- With `spanish` and nothing to offer, `GET /catalog` answers no text, and Telegram gets only the seller's header and footer, or "Nothing to offer for now." when both are blank.
- Two Businesses with different Catalog languages each get their own text in the same start-of-day run.
- With an unknown stored Catalog language, `GET /catalog`, Test it, Publish and the Upkeep fail, with 0 Telegram calls and no Catalog text in the captured log.
- A `PUT /catalog/header-footer` without a Catalog language leaves the stored one unchanged.
- With `english`, the text is the same as before this change, byte for byte, and still follows the app's Stored language.
- Outside `app/catalog/domain/`, only `app/catalog/adapters/babel_words.py` imports the Spanish words or the Spanish layout, and no `es` locale exists.
- `docs/product/catalog-language.md`, `docs/product/pinned-catalog.md`, `docs/product/catalog.md` and `CONTEXT.md` describe this behaviour in Spanish (Rioplatense), and only `catalog-language.md` states where the language of the `english` text comes from.
- pytest, ruff and strict mypy pass, and the CI check `ci-ok` is green.

## Out of scope

- The Settings control, or any screen that offers or shows the Catalog language.
- Changing the `english` text or where its language comes from.
- Changing the content of the Spanish layout, or adding a Spanish nothing-to-offer line.
- Editing the text before Copy or Share.
- Translating the app or the seller's own text, or making Spanish a Selectable language.

## Decisions

- A Business that already stored `spanish` gets no special release step: its Catalog screen changes when this ships, and its Pinned catalog changes at the next change that triggers the Upkeep, or at the start of the next day at the latest.
  - Reason: The normal Upkeep already covers it, and no screen offers Spanish, so only a Business set through the API can be affected.
- With an unknown stored value, Home shows no Out of date notice, and "Publish catalog" in Products shows its generic failure line and sends nothing.
  - Reason: Both follow from current rules once the request accepts that the Pinned catalog status fails, and no route can save such a value.
- A save that triggers the Upkeep still succeeds when the Upkeep fails because of an unknown stored value.
  - Reason: A failed Upkeep never fails, delays or undoes the save that triggered it, and this case is no exception.
- Success is judged by tests only.
  - Reason: Seller usage cannot be measured until a screen offers the choice.

## Risks

- An unknown stored value stops the Pinned catalog without an Out of date notice, so the seller is not told. This is accepted, because no route can save such a value.
- That sellers with Spanish-reading Customers rewrite the text by hand or send it mixed is an assumption nobody has observed. It does not change the scope.

## Screens

none

## Slices

### spanish-catalog-text

#### Acceptance criteria

- With `spanish`, `GET /catalog`, Test it, Publish and the Upkeep give the same Spanish layout for the same data, whatever the forced test language is.
- A saved Catalog language change that alters the text makes exactly 1 edit of the Pinned catalog, 0 new messages and no new Test send; a save that leaves the text identical makes 0 edits.
- With `spanish` and nothing to offer, `GET /catalog` answers no text, and Telegram gets only the header and footer, or "Nothing to offer for now." when both are blank.
- With `english`, the text is byte for byte the same as before, and one Business's choice never changes another's text.
- With an unknown stored value, the Catalog fails everywhere, with 0 Telegram calls and no Catalog text in the captured log.
- The three capability files and `CONTEXT.md` describe the delivered behaviour.

#### Risks

- none
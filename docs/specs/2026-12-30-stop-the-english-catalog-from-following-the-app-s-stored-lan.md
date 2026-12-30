---
status: draft
---
## Goal

The Catalog language becomes the only choice of a Business that decides the language of its Catalog text. A Business on `english` gets the English text whatever language its app is in, so what a seller sends and what is pinned never changes because of the app's language. Only the Operator's Forced language replaces that English.

This is a preventive change for sellers whose Customers read a different language from the one the Business uses in the app. English is the only Selectable language until #317, so nobody has the problem today.

## Acceptance criteria

- With Catalog language `english` and a Stored language other than English (the generated `de` fixture), the Catalog text has 0 byte differences against the English reference on `GET /catalog`, Test it, Publish and the Upkeep.
- With the Forced language on, the `english` text uses it and the `spanish` text does not change.
- Changing the app's language leaves the Catalog text unchanged and makes 0 edits when the Pinned catalog is up to date.
- After a failed pin edit, changing the app's language retries it exactly once and sends no new message.
- `SqlCatalogLanguage` answers the Forced language, or English when there is none, for no row and for `english`. It answers Spanish for `spanish` and raises for any other value. Each case is tested with and without a Forced language.
- A Business that no longer exists gets the same answer as one with no row.
- A new Business's default header and footer still follow its Stored language.
- `app/catalog/adapters/business_language.py` no longer exists, and the adapter lives in `app/catalog/adapters/sql_catalog_language.py` without reading accounts.
- `stored-language.md`, `catalog-language.md`, `pinned-catalog.md`, `catalog.md`, `language.md` and `CONTEXT.md` no longer say that the Catalog text follows the Shown or Stored language.
- ADR-0050 has an amendment in Spanish saying where the Catalog's language comes from, that the Forced language replaces only `english`, and that within the Catalog it is applied only in the `CatalogLanguage` adapter.
- pytest, ruff and strict mypy pass, and the CI check `ci-ok` is green.

## Out of scope

- The Settings control for the Catalog language, and any new screen, control or notice.
- Editing the text before Copy or Share.
- Any change to the Spanish layout.
- Adding an `es` locale or making Spanish selectable for the app.
- Translating or rewriting a Business's own header and footer.
- `docs/product/product-language.md`, which is left to the Settings part.

## Decisions

- `docs/product/catalog.md` and `docs/product/language.md` are corrected in this task, although the request does not list them.
  - Reason: both describe the rule this task replaces, and one metric in `catalog.md` would state the opposite of the new behaviour.
- The change is recorded as preventive, with no notice to sellers.
  - Reason: English is the only Selectable language until #317, so no seller sees any difference today.
- The Catalog no longer has a rule for a Stored language whose texts are missing.
  - Reason: the Catalog stops reading the Stored language, so missing texts there cannot affect it.
- The glossary entry for Shown language is narrowed to the app's screens.
  - Reason: its current wording covers all of a Business's texts, and the Catalog no longer follows it.

## Risks

A place that still reads the Stored language for the Catalog would go unnoticed while every Business is in English. The `de` fixture tests on all four outputs cover this.

Removing the Upkeep call from the app language change, because the text no longer changes, would lose the retry of a failed pin edit. The retry tests stay to prevent it.

## Screens

none

## Slices

### catalog-language-only

#### Acceptance criteria

- With `english`, the Catalog text matches the English reference byte for byte whatever the Stored language, on `GET /catalog`, Test it, Publish and the Upkeep.
- The Forced language replaces the `english` text only, and the `spanish` text does not change.
- Changing the app's language makes 0 edits to an up-to-date Pinned catalog and retries a failed edit exactly once, with no new message.
- The adapter gives the specified answer for no row, `english`, `spanish` and an unknown value, each with and without a Forced language, and for a missing Business.
- A new Business's default header and footer still follow its Stored language.
- `app/catalog/adapters/business_language.py` no longer exists.
- The product documents, the glossary and ADR-0050 describe the new rule.
- pytest, ruff, strict mypy and `ci-ok` pass.

#### Risks

- none
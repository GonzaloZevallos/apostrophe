---
status: draft
---
## Goal

The Catalog text ends a Product's block with its Product description when one is stored, so Customers can read what the name, price and other Catalog attributes don't say. This part delivers only the reading half of that job. No route or screen accepts a description yet, so no seller can use it, and every existing Catalog text stays byte-identical.

## Acceptance criteria

- A description of 500 code points is accepted and one of 501 is refused with `catalog.description_too_long`, also with emoji and line breaks.
- CRLF and lone CR become LF, surrounding blank space is removed, inner line breaks and blank lines are kept, and blank text gives no description.
- No error message or log line contains the text of a description.
- A Product's block with a stored description ends exactly with it, after any Bulk price, with no label, bullet or blank line before it, with and without emoji, Indica share, Aroma and Bulk price, and with inner blank lines and `**` kept.
- With no description, the Catalog text of the whole reference set in `tests/catalog/reference_texts.py` is byte-identical to before.
- The Spanish layout's text is the same with and without a description.
- A hidden, archived, unpriced or out-of-stock Product stays out of the Catalog text even with a description.
- The text of a single Product, `GET /api/catalog/products/{product_id}/text`, ends with the stored description exactly as its Catalog block does.
- With a description written directly to the column, `SqlCatalogAttributes.put` with none and with a different one both leave it unchanged while the other attributes change.
- `SqlCatalogAttributes.put` on a Product with no row, carrying a description, stores `NULL`.
- The `text` of `GET /catalog` includes a stored description, and another Business's Catalog text never contains it.
- No route, read schema or read use case gains a description field, and `DescriptionTooLong` is registered in no router.
- `CONTEXT.md`, `docs/product/catalog.md`, `docs/product/product-description.md` and `docs/product/product-catalog-text.md` describe this behaviour, and in `docs/product/catalog.md` only the lines named in the request change.
- No file under `web/` and no generated doc is in the diff.
- `ci-ok` is green on the pull request head.

## Out of scope

- Any route or screen that accepts a description.
- Returning the description as a field in any read.
- Showing it in the Spanish layout.
- Shortening a description, or checking that its `**` are paired.
- A migration: the column already exists.
- Changes under `web/`, to generated docs, or to ADR-0022 and ADR-0032.

## Decisions

- The text of a single Product also ends with the description, including for a Hidden product, which that route already answers.
  - Reason: that text is defined as the same block the Catalog shows and is built by the same code, so leaving the description out would make the two disagree.
- `docs/product/product-catalog-text.md` is updated in this task, although the request does not list it.
  - Reason: its behaviour changes with the shared block, and its Spanish layout line would otherwise be incomplete.
- Success is judged by tests alone, with no usage measure.
  - Reason: nobody can enter a description yet, so there is no use to measure.

## Risks

A long description can make the Catalog too long for Telegram, which leaves the Pinned catalog Out of date; the app never shortens it.
An unpaired `**` in a description can move the bold of the text after it.
A text over 500 characters written straight to the column would make the Catalog read fail; no supported path can write one today, and the task that accepts descriptions must register the refusal.

## Screens

none

## Slices

### catalog-block-description

#### Acceptance criteria

- The text rule accepts up to 500 code points, normalises line breaks, treats blank text as none and never repeats the text in an error.
- A stored description is the last thing in its Product's block, in the Catalog text and in the text of a single Product, and the Spanish layout never shows it.
- With no description, every Catalog text of the reference set is byte-identical to before.
- Saving the other Catalog attributes never writes, changes or removes a stored description.
- No read returns the description as a field, and no other Business's Catalog text contains it.
- The glossary and the three capability files describe the behaviour, with no change under `web/` or to generated docs.
- `ci-ok` is green on the pull request head.

#### Risks

- none
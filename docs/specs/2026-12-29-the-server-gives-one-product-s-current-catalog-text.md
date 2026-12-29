---
status: draft
---
## Goal

Give a signed-in seller's app the current Catalog text of one Product, with the prices in force when it is asked for, at `GET /api/catalog/products/{product_id}/text`. It serves the seller who wants to send one Product without retyping it, quoting a stale price or offering something they can't sell. This is part 10 of 12 of GH-2303: it delivers only the server's answer, and no screen uses it yet.

## Acceptance criteria

- With a Current price today and Stock above zero, low Stock included, the route answers `state` `in` and the text.
- Without a Current price today, with or without Stock, it answers `state` `no_price` and `text` `null`.
- With a Current price and no Stock, it answers `text` `null` and `state` `sold_out`, or `no_entries` when the Product has no stock movements.
- A Hidden product is treated as if it were shown: it gives its text or the reason above, never answers `hidden`, and is still Hidden afterwards.
- An Archived product answers 404 `variety.archived`; an unknown Product, or another Business's (archived or not), answers 404 `variety.not_found`.
- At the public function of `app/catalog/domain/text.py` and at the endpoint, the text equals the same Product's block in the Catalog without the `**` marks the app adds and without the Catalog header and footer: with every attribute, with none, and with and without bulk pricing.
- That comparison holds in each language and layout the Catalog texts support; the Spanish layout is tested at the public function only, and its text leaves out the group heading.
- A name containing `*` or `**`, and an Aroma containing `**`, come out as the seller typed them.
- The text of a Product with a VIP price does not carry it, and the Bulk price line appears only while bulk pricing is on.
- A change of price and a change of Stock made after a first answer each show in the next one.
- `tests/test_business_isolation.py` and `tests/test_gated_routes.py` cover the route.
- `GET /catalog`, the Pinned catalog and their texts stay byte for byte as they are.
- No screen calls the route.

## Out of scope

- Any screen, control, or sharing or copying action.
- The Product's photo.
- Applying the Business's stored Catalog language, which belongs to GH-2301.
- Editing `docs/api/**` or `docs/product/catalog.md`.
- Closing GH-2303.

## Decisions

- One Product's text follows the Spanish layout too, with that layout's own lines and without the group heading.
  - Reason: the text must be what the Catalog would write for that Product, and the heading names a group, not the Product.
- The endpoint follows the Shown language and ignores the stored Catalog language.
  - Reason: the Catalog text does not use that choice yet, and using it for one Product only would make the two answers disagree.
- Only the marks the app adds are left out; a `**` the seller typed in the name or the Aroma stays.
  - Reason: the request asks to build the line without the marks and not to strip the finished text.
- The behaviour is defined in a new file, `docs/product/product-catalog-text.md`.
  - Reason: the request forbids editing `catalog.md` in this part, and the behaviour still needs a written definition.

## Risks

- Sharing the block writing could change the Catalog or the Pinned catalog by accident; the byte-for-byte criterion guards it.
- A second qualification rule for one Product could disagree with the Catalog; the existing one must be reused.

## Screens

none

## Slices

### product-catalog-text

#### Acceptance criteria

- The route answers `state` and `text`, or the 404 code, for every case listed in the Acceptance criteria of this Spec.
- The text equals the same Product's Catalog block without the marks the app adds, in each language and layout the Catalog texts support.
- `GET /catalog`, the Pinned catalog and their texts stay byte for byte as they are.
- The isolation and gated-route tests cover the route, and no screen calls it.

#### Risks

- none

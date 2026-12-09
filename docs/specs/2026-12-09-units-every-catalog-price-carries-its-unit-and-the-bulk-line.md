---
status: draft
---
## Goal

Every price in the Catalog, the text customers read in a Business's Pinned catalog in Telegram and on the Catalog screen, says the unit its Product is sold in. The Bulk line shows its minimum in that same unit. A Business that sells by the unit, the kilogram, the litre or any other Unit can offer its Products without a customer misreading a price. Existing Pinned catalogs pick up the new wording through the normal Upkeep.

## Acceptance criteria

- The list price line reads "• Price: <money>/<abbr>", for example "• Price: $14.000/g" for a gram Product and "• Price: $2.000/u" for a unit Product. "Price per gram" no longer appears in the Catalog text.
- The Bulk line reads "• From <quantity>: <money>/<abbr>", for example "• From 100 g: $12.000/g" and "• From 10 u: $1.800/u". "Each" no longer appears. The line shows under exactly the same conditions as before.
- The abbreviations are u, g, kg, l, ml, m and cm, one copy key per Unit in the Catalog's words source. A pytest test checks that every Unit has one. No abbreviation is a literal in the catalog domain.
- A price has no space before its suffix. A quantity is the number, a space and the abbreviation: at most the Unit's decimals, trailing zeros dropped, a comma for decimals ("2,5 kg").
- The catalog domain's `_quantity(quantity, unit, words)` is the backend's only quantity formatter.
- `sql_catalog_varieties` reads `variety.unit`, and `CatalogEntry` carries `unit`.
- Money in these lines keeps the Catalog's style and the Business's Money format symbol and decimals.
- The Catalog reference fixtures cover a gram, a unit and a kilogram Product (with a fractional Bulk minimum) and pass with 0 differences.
- `en.baseline.json` changes only in the price line, the Bulk line and the new abbreviations. Every other fixed line and the default header and footer stay byte-identical.
- With `en-XA` forced, the English-leftover check stays green, abbreviations included.
- The faked Upkeep test edits the existing Pinned catalog in place to the new text, without sending or pinning a new message.
- Which Products appear, their order and their prices are unchanged.

## Out of scope

- Letting a seller choose a Product's Unit on any screen.
- Changing any wording outside the Catalog text, including "Price per gram" on app screens (#330, #318).
- Forcing a re-send or edit of existing Pinned catalogs at deploy, and any migration or notice to sellers.
- Renaming grams-named fields in the Catalog and Telegram schemas.
- Testing against the live Telegram message.

## Decisions

- The list price line's label becomes "Price", with no unit word in it.
  - Reason: the unit is now part of the figure (owner's decision 2026-12-09), and a label naming "gram" would contradict a "/u" price and fail Assume nothing.
- The Bulk price carries its own suffix and "each" is dropped.
  - Reason: the request says every Catalog price carries its unit; "each" reads wrong for kg, l and ml.
- Prices have no space before the suffix, and quantities have a space before the abbreviation.
  - Reason: the price format is the owner's decision, and the quantity format belongs to the single catalog quantity formatter.
- Existing Pinned catalogs update through the normal Upkeep, at the next text-affecting change or the next Argentina day.
  - Reason: nothing a customer needs changes for today's all-gram Products; Publish covers a seller who wants it sooner.
- The frozen English baseline is updated in this task for the two changed lines only.
  - Reason: catalog.md criterion 8 freezes English text byte for byte, and this wording change is intended.

## Risks

Existing Pinned catalogs keep the old wording until the next Upkeep, at most until the next Argentina day start.
The baseline update could be widened by accident. The diff must touch only the price line, the Bulk line and the abbreviations.
Abbreviations missing from `en-XA` would break the English-leftover check.

## Screens

The Catalog screen preview and the Pinned catalog show the new text. Any screen work comes from the design stage. No new drawing is expected, because the Catalog is Telegram text with no approved drawing.

## Slices

### catalog-unit-in-prices

#### Acceptance criteria

- Every Catalog price line and Bulk line ends with its Product's unit abbreviation, and the Bulk minimum is written in that unit, with "Price per gram" and "each" gone.
- Every Unit has an abbreviation copy key, checked by a pytest test, and no abbreviation literal exists in the catalog domain.
- `_quantity` is the backend's only quantity formatter, and `sql_catalog_varieties` and `CatalogEntry` carry the unit.
- The reference fixtures and `en.baseline.json` are updated with 0 differences, and only the two fixed lines and the abbreviations change.
- The faked Upkeep test edits the Pinned catalog in place to the new text.

#### Risks

- baseline-overreach
- en-xa-leftover
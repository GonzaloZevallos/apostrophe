---
status: draft
---
## Goal
The Catalog's Bulk price line gives the Bulk minimum in the Product's own Unit, written the same way as its prices: "From 1,5 kg: $12.000/kg", "From 10 u: $1.800/u". Sellers' customers then read the real threshold in the Telegram Catalog. This makes the Catalog correct before non-gram Units reach sellers. Businesses whose Products are all in gram see no change.

## Acceptance criteria
- The bulk template slot `{grams}` is renamed `{quantity}` in every language. `CatalogWords.bulk` takes `quantity=` instead of `grams=`.
- The Catalog domain's `_quantity(quantity, unit, words)` fills the slot. It writes a decimal comma, drops trailing zeros, uses at most the Unit's decimals, then a space and `words.unit_abbr(unit)`. It has no fixed "g" and no literal abbreviation.
- `_quantity` never drops a significant digit. A stored `2,50` on a Unit with 0 decimals reads `2,5 <abbr>`.
- The Catalog reference set for gram Products shows 0 differences from the expected texts before this change. `en.baseline.json` differs at most in the placeholder name of the bulk template.
- A domain test for each of the 7 Units passes, with a whole value, a fractional value and one with trailing zeros, for example `1,50` kg → `1,5 kg` and `10,00` u → `10 u`.
- A domain test with the replacement abbreviation `Z` gives `• From 2,5 Z: $12.000/Z`.
- A unit Product with a Bulk price, added through the real adapter, reads `• From 10 u: $1.800/u` in `GET /catalog` and in the text Publish sends.
- With Telegram faked, the start-of-day Upkeep makes 0 edits for a Business with only gram Products.
- With Telegram faked, a Pinned catalog whose Last published text holds `• From 1,5 g: $12.000/kg` gets exactly one in-place edit, with no send and no pin, and the new text is stored.
- One shared table of cases gives identical strings from `_quantity` in pytest and from `formatQuantity` in vitest.
- Every line of the Catalog text other than the Bulk price line is byte-identical to before.

## Out of scope
- The "Minimum in grams" label on the price form, and any screen that lets a seller pick a Unit.
- Renaming the key `catalog.price_per_gram_line`.
- Moving other backend texts that spell quantities onto `_quantity`.
- Changing the frontend's `formatQuantity`.
- Renaming grams-named fields in the Catalog and Telegram schemas.
- Forcing a resend or an edit of Pinned catalogs at deploy.

## Decisions
- Use one format for every Unit, grams included: a decimal comma, no trailing zeros, a space, then the abbreviation.
  - Reason: under Assume nothing, no Unit is the norm. A gram special case would treat one business's unit as standard.
- Keep the Bulk price sentence and its punctuation. Only the slot changes, so the Unit appears twice ("From 1,5 kg: $12.000/kg").
  - Reason: gram lines already read this way. One fixed pattern is clearer and adds no new copy.
- The Unit's decimals only trim trailing zeros and never drop a significant digit.
  - Reason: the Catalog must never state a threshold the seller did not save.
- No Upkeep edit for gram Products. Non-gram lines reach the Pinned catalog through the normal Upkeep edit in place.
  - Reason: gram text is unchanged character for character, so nothing needs editing.
- A second backend quantity formatter, if found, is recorded as an outside finding and left unchanged.
  - Reason: the request covers only the Catalog formatter.

## Risks
- The reference set could change for gram Products through a subtle formatting difference, such as a whole-number or rounding edge case. This would trigger unwanted Upkeep edits for every Pinned catalog.
- The placeholder rename could miss a language file or the regenerated `en-XA`. This would break catalog rendering in that language at startup or at render time.

## Screens
none

## Slices
### catalog-bulk-minimum-unit
#### Acceptance criteria
- The bulk template uses `{quantity}`, and `_quantity(quantity, unit, words)` fills it with the Product's Unit abbreviation from the Catalog words.
- The text for gram Products is byte-identical to before: the reference set shows 0 differences.
- The domain tests for all 7 Units, the `Z` replacement test and the no-significant-digit-cut test pass.
- The unit Product reads `• From 10 u: $1.800/u` in `GET /catalog` and in the text Publish sends.
- The faked Upkeep makes 0 edits for a gram-only Business and exactly one in-place edit for a stale non-gram line.
- The shared spelling table matches between `_quantity` and `formatQuantity`.
#### Risks
- gram-text-drift
- missed-language-placeholder
---
status: draft
---
## Goal

"All entries", and one Product's movements reached through "See all", show each quantity in its Product's Unit. This covers the rows, the cost-per-unit label and the delete confirmation. The seller who checks or fixes what came into or left their stock can trust the figure and never deletes the wrong entry because 1,25 kg read as "1,25 g". A quantity that can't be read is shown as such, and the entry can still be edited and deleted. A gram Business reads what it reads today, apart from a non-breaking space before "g".

## Acceptance criteria

- A Purchase of 1.25 in `kilogram` reads "Purchase · 1,25 kg" with the cost label "$ 4.000 x kg".
- A Harvest of 3 in `unit` reads "Harvest · 3 u".
- An Adjustment of -0.5 kg reads with `formatQuantity`'s ASCII minus.
- A withdrawal reads "−0,55 kg" and keeps its link.
- These quantities are unreadable:
  - a withdrawal with 0 or with -0.55;
  - a Purchase with -1;
  - an Adjustment with 0;
  - `unit` missing, `'stone'` or `'constructor'`.
- Each unreadable quantity shows the Attention icon and "Quantity can't be shown" where the figure goes, with no minus. The row drops the cost-per-unit label and keeps the date, the Product, the total cost or "No cost", Edit, Delete and the withdrawal link.
- No unreadable quantity throws, shows 0 or reads as grams.
- The readable delete confirmation is `borrasLaEntradaDel(date, name, quantityText)`.
- The unreadable delete confirmation uses `detail = deleteEntryWithoutQuantity(date, name)` and `attention = STOCK_TEXT.quantityCantBeShown`.
- Both confirmations allow deleting, and their buttons are unchanged.
- For a gram Business, the `textContent` of the row, the cost label and the confirmation equals today's text, except U+00A0 before "g". This is checked with `toBe`, never with a normalised `getByText`.
- `EntriesBehind` shows a kg entry in kg.
- `EntriesList.tsx` and `EntriesBehind.tsx` import no quantity formatting from `format/money`.
- `StockEntry.unit` and `WithdrawalMovement.unit` are required in `web/src/api/stock.ts`.
- `VarietyStock.unit`, `WithdrawalLine.unit` and `total_by_unit` stay optional.
- `api/fixtures/movements.json` carries `unit`.
- No code casts to `StockEntry`.
- Two new `WalkState`s for the confirmation on `/varieties/entries` are added, one in `kilogram` and one with `'stone'`, and listed in `STATE_NAMES`.
- The offender count printed by `scripts/design/compare.sh` is identical before and after the change.
- `docs/product/quantity.md`, section "La Unit en All entries", says that `cost_per_gram` is the cost per Unit of the Product and keeps its name.
- `quantityText.ts` is not listed in `web/scripts/docs/front-exclude.json`.
- vitest, tsc strict, oxlint and e2e (mobile project included) pass.
- No e2e element is put back to satisfy a locator.

## Out of scope

- `VarietyStockSection`, which stays on grams until #1378.
- The Stock withdrawal detail and its delete confirmation, which belong to later parts of #1376.
- Renaming `cost_per_gram` on the wire.
- `formatGrams` and `COMMON_TEXT.perGram` on other screens.
- Any list `WalkState` for All entries.

## Decisions

- The capability that records this change is `quantity`, in a section of its own, "La Unit en All entries".
  - Reason: that file already holds the plan for the Unit on the stock screens and the stock contract, and part 1 may have opened the same section; this part merges into it rather than duplicating it.
- The owner's U+00A0 rule is recorded as the only exception to "a gram Business reads character by character the same" on the stock screens.
  - Reason: the owner's rule of 2026-12-13 contradicts the earlier planned wording, and the documentation has to say which one holds.
- The `cost_per_gram` row of "Lo que todavía dice grams" now says the field means cost per Unit and only its name still says grams.
  - Reason: the request settles that the name stays; the table must not suggest a pending part will change its meaning.

## Risks

- Part 1 (#1492) must be on master first, since this part uses its `isUnit`, `quantityText`, copy keys and `ConfirmDialog` `attention` prop.
- Part 1 may already have written "La Unit en All entries" in `quantity.md`; merging the two sections can conflict.
- A new Mobile check cell from the confirmation states with long figures must be fixed, not listed, which may need a layout change in the dialog.
- The e2e locators in `web/e2e/flow.spec.ts` lines 86, 97 and 104 may fail on the U+00A0 change and need migrating.

## Screens

The screens come from the design stage.

## Slices

### all-entries-in-product-unit

#### Acceptance criteria

- Rows, cost labels and delete confirmations in All entries, "See all" and `EntriesBehind` show each quantity in its Product's Unit.
- Unreadable quantities show "Quantity can't be shown" with the Attention icon, drop only the cost-per-unit label, and remain editable and deletable.
- A gram Business reads exactly as before, apart from U+00A0 before "g", checked with `toBe` on `textContent`.
- `StockEntry.unit` and `WithdrawalMovement.unit` are required, and no code casts to `StockEntry`.
- Two confirmation `WalkState`s are added with no change to the Mobile check offender count.
- `quantity.md` documents `cost_per_gram` as the cost per Unit.
- `quantityText.ts` is out of `front-exclude.json`.
- vitest, tsc strict, oxlint and e2e pass.

#### Risks

- part-1-not-merged
- quantity-doc-section-merge
- mobile-check-new-cell
- e2e-locator-migration
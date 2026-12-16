---
status: draft
---
## Goal

Home's stock row, the threshold section on a Product's page and its threshold form show and accept quantities in that Product's own Unit (0,5 kg, 12 u). A seller whose Product is not measured in grams can then trust the figure without converting it. A gram business reads exactly the same text as today. No non-gram Product can be created yet, so this is groundwork for criterion 4, "Assume nothing".

## Acceptance criteria

- On Home's stock row, the threshold section and the threshold form, a gram business reads the same text as today, character for character, and its threshold refusal stays "Check the threshold entered".
- For kilogram and unit Products, Home's stock row writes each figure with `formatQuantity` and that row's own `unit`, and never shows grams.
- If any Panel row has no readable `unit` or figure, Home's stock block shows its existing error state.
- `unitOf(row): Unit | null` accepts only a key in `UNIT_KEYS` and is the one reader of a row's `unit`. It is used only on Home's stock row, the threshold section and the threshold form.
- `warnBelowSentence(threshold, unit)` is the one builder of "You are warned below …". It returns `null` when the Unit or the figure can't be read.
- `detailFor` keeps its current signature, and only its `low` branch changes, to `warnBelowSentence(...) ?? STOCK_TEXT.warnBelowThreshold`.
- `warningFor` returns `Label | null`, uses `formatQuantity` with `unitOf(row)`, and returns `null` when the Unit or the figure can't be read.
- The threshold section uses the row's Unit. A missing Unit shows `ERROR_GENERICO_MENSAJE` in place of the sentence, and the form does not open.
- `ThresholdForm` takes a required `unit` prop. `VarietyPage` passes it, and opens the form, only when `unitOf(row)` is non-null.
- The form parses only with `parseQuantityInput(text, unit)`:
  - empty, invalid or ≤ 0 gives "Check the threshold entered";
  - too many decimals gives that same text for gram, and `unitRefusal(unit)` for any other Unit;
  - a `quantity.too_many_decimals` from the API follows the same rule, never the API's `detail`.
- In kilogram, "1,234" is refused with "Kilograms allow up to 2 decimals." and the typed text is kept, and 1,5 is saved as `{quantity: 1.5}`.
- In unit, "2,5" is refused with "Units take whole numbers only." and the field has `inputmode="numeric"`. In gram, "1,234" is refused with "Check the threshold entered" and the field has `inputmode="decimal"`.
- The value typed back into the field is `formatQuantityFigure(hundredthsOfWire(threshold))`. A test pins it equal to `formatGramsInput` for 1000, 3.5, 4.05, 0.5, 12 and 0.05; if any of those values differs, gram keeps `formatGramsInput`.
- The form's label is unchanged, and no copy key is added.
- `VarietyRows.tsx` is not edited, its sold-out and no-entries rows are unchanged, and the stock summary line is unchanged.
- No code reads a missing Unit as `gram`.
- The `front-exclude.json` entries for `format/quantity.ts` and `copy/readers/unitRefusal.ts` are removed where they exist, and the docs check passes.
- Every e2e locator that depended on the changed text is migrated, and no element is put back (D-69509906).
- `tsc` strict and oxlint pass with nothing silenced.

## Out of scope

- The stock summary line above the Products list: `formatQuantityByUnit` stays unwired, and `StockView.total_by_unit` keeps its `?`.
- `VarietyRows.tsx` and the Products list figure (#1378).
- "No grams" and "No grams since dd/mm" in every Unit, Home's sold-out line included (#1378).
- Home's low-stock line when its figure does not go through `warningFor`.
- The `QuantityField` on the threshold, with its unit suffix (#1516).
- Any new copy key or label.
- Letting a seller choose a non-gram Unit.

## Decisions

- `detailFor` keeps its current three-parameter signature (`variety, today, soldOut`), and only the `low` branch changes.
  - Reason: GH-1378 part 2 already added the `soldOut` parameter. The request's two-parameter wording was written before that change.
- The value typed back into the threshold field uses `formatQuantityFigure`, with a parity test against `formatGramsInput` and a gram fallback.
  - Reason: the `domain/stockUnit.formatQuantityInput` the request names was deleted in GH-390 part 11, and `formatQuantityFigure` is its successor.
- The threshold keeps "Check the threshold entered" for gram, and #1516 mounts its field without changing these refusals.
  - Reason: success criterion 1 settled in the interview requires gram text to stay character for character. That overrides the earlier plan to show "Grams allow up to 2 decimals." and "Enter a quantity above 0." on the threshold.
- Home's sold-out line moves from #1377 to #1378 and keeps `HOME_SOLD_OUT_WORDING` in every Unit.
  - Reason: this is the PM ruling in the request: "No grams" in every Unit is a known gap owned by #1378.
- Only `front-exclude.json` entries that exist are removed.
  - Reason: `quantity.md` records that `format/quantity.ts` had no entry at the time of #1391.

## Risks

A gram business could see a changed figure or refusal if the typed-back value or `formatQuantity` differs from the old gram helpers. The parity tests and the gram-first exact-text tests cover this.
If an e2e locator depends on Home's stock figures or the threshold texts, it could break. It is migrated in the same task.
If Home's low-stock line writes a figure outside `warningFor`, it stays in grams for non-gram Products. This is recorded as a known gap.

## Screens

Screens come from the design stage. For a gram business nothing visible changes, and non-gram screens have no approved drawing yet.

## Slices

### home-stock-and-threshold-units

#### Acceptance criteria

- Home's stock row, the threshold section and the threshold form show and accept the Product's own Unit, with the refusals, keyboard and error states in this Spec, while a gram business reads exactly today's text.
- `unitOf`, `warnBelowSentence` and `warningFor` behave as specified and have unit tests. No code reads a missing Unit as `gram`.
- The `front-exclude.json` entries that exist are removed, the docs check passes, e2e locators are migrated without putting any element back, and `tsc` and oxlint pass.

#### Risks

- gram-text-regression
- e2e-locator-migration
- home-low-stock-line-gap

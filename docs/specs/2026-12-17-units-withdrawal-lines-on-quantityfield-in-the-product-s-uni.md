---
status: draft
---
## Goal

On the Withdrawal form ("Take from stock"), each line's quantity is typed or moved with − / + in its Product's own Unit, through the shared `QuantityField`. A quantity the Unit can't express is refused on the screen before anything is sent. This is for any seller who takes Products out of stock without selling them. They record exactly what left, without converting in their head and without grams being assumed, so their Stock, Pending cost and Profit stay right. The change is front-only.

## Acceptance criteria

- Each Withdrawal line mounts `QuantityField` with floor `positive`, `readOnly={false}`, no `decreaseOnly`, `productName` set to the line's name, step names from existing copy, and today's `enterKeyHint` rule.
- `LineState` has `quantityText` (renamed from `grams`) and `quantityChecked`, and `sameForm` compares `quantityText`.
- The line heading reads "Product and quantity" and each line reads "Product and quantity N". `variedadYGramos` and `variedadYGramos0` change their text only. `gramos0` and its `baselineArgs` entry are deleted. `copy/en.baseline.json` is regenerated and committed.
- `unitOfLine(productId, storedUnits, products): Unit | null` in `goneLines.ts` returns the products list's Unit when the Product is listed, otherwise the stored line's Unit for the same id, otherwise null. When both exist, the list wins. `storedUnits` is built once from the edited withdrawal.
- A line with a null Unit shows a read-only field with no steps and no refusal. It is never sent, and saving shows the existing generic error.
- Changing a line's Product keeps the typed text and sets `quantityChecked` to `quantityChecked || text.trim() !== ''`. The new Unit's refusal shows at once, and only once.
- `onSubmit` checks every line with `quantityRefusal` before any re-read, confirmation or request. On any refusal it marks every line checked and returns. On a null Unit it sets the generic error and returns.
- A refused line that is also suspect does not trigger a re-read of `/api/products`. An edit with a refused line shows no confirmation and makes no request.
- `buildBody` sends `quantityToWire(parse.value)`, so 1,25 in `kilogram` is sent as "1.25" and 12,5 in `gram` as "12.5". It returns null on a refusal or a null Unit, and `save()` then shows the generic error instead of `GRAMS_INVALID`. The form does not import `parseGrams`.
- An edit reads each line back with `quantityFieldTextOf(line.quantity)`, and falls back to `String(line.quantity)` when the value is off the hundredths grid. The gone and suspect logic is unchanged.
- The suffix follows the line's Unit, and `inputmode` is `numeric` for `unit`.
- `WithdrawalLine.unit` stays required, its comment is updated, and every fixture has a `unit`.
- Testing Library covers: 2,5 refused for `unit` with nothing sent; "1.25" for `kilogram`; "12.5" for `gram`; switching `kilogram` to `unit` with 1,25 typed refuses at once; an unknown Unit gives a read-only field and the generic error; an edit with a refused line sends nothing; a refused and suspect line makes no re-read; the suffix; `inputmode`.
- Unit tests for `unitOfLine` cover four cases: in the list; only stored; in neither (null); in both with different Units (the list wins).
- `lineQuantity(n)` and `fillWithdrawalQuantity(page, n, text)` find lines by the group /^Product and quantity/ and then the input /^Quantity of /. The form tests, the detail test ('5.5' becomes '5,5'), `withdrawals.spec.ts`, `withdrawalReasons.spec.ts`, `analysis.spec.ts` and `helpers/seed.ts` use them. No 'Grams N' or 'Product and grams' remains under `web/`.
- The WalkState `withdrawal/line-quantity-refused` exists: a Product in `unit`, with 2,5 typed and blurred and the refusal visible. No new mobile offender is added. The `mobile` project result and the offender counts are attached to the PR.
- `front-exclude.json` loses the `QuantityField.tsx` entry and any now-reachable `stepQuantity`, `quantityRefusal` and `useDeferredBlur` entries, and gains nothing.
- `formatGramsInput` and its test are deleted. Its parity case in `format/quantity.test.ts` uses literal figures. Only the fixture string at `architecture/quantityImports.test.ts:49` changes, and its lists do not grow.
- The PR lists every remaining `formatGrams` caller and its owner.

## Out of scope

- The server, which already sends each line's `unit` and checks it with `Unit.check`.
- The Low-stock threshold form.
- The Stock entry form and the Onboarding's Opening stock (#1515).
- The remaining `formatGrams` callers, owned by #1376, #1377 and later follow-ups.
- Letting a seller choose a Product's Unit.
- Converting between Units, or defaulting to grams.

## Decisions

- The copy keys `variedadYGramos` and `variedadYGramos0` keep their names and change only their text, to "Product and quantity" and "Product and quantity N".
  - Reason: this is the PM decision recorded in the request. It changes the wording the seller reads without key churn across the Copy module.
- When a line's Unit is known both from the products list and from the stored withdrawal line, and the two differ, the products list wins.
  - Reason: the list carries the Product's current Unit, and the server checks each line against that Unit.
- A line with no readable Unit is read-only, is never sent, and saving shows the existing generic error.
  - Reason: grams are never assumed (Assume nothing), and the Quantity field already defines this read-only state, so no new design is needed.
- The definition is recorded in `docs/product/quantity-field.md`. Its section on the Withdrawal form overrides stock.md's remaining grams wording for withdrawal lines.
  - Reason: quantity-field.md is where each mount of the shared control is defined, which is the same pattern used for sale-in-progress.md.
- The new label, the Unit suffix, the earlier refusal and the read-only field ship without an approved drawing, and the Design capture is reported as "not compared".
  - Reason: the Withdrawal form has no approved drawing. These changes follow "the same style plus one line" and await the owner's sign-off under the rule of 2026-12-03, as the threshold form did.

## Risks

- The visible changes (label, suffix, earlier refusal, read-only field) have no approved drawing and await the owner's sign-off.
- If the front's and the server's decimal tables differ for a Unit, a line the screen accepts could still be refused by the server and end in the generic error.
- Relabelling touches four e2e files and a shared seed helper. A missed locator would break the e2e suite, which is why the leftover check covers all of `web/`.

## Screens

The screens come from the design stage.

## Slices

### withdrawal-lines-on-quantity-field

#### Acceptance criteria

- Each Withdrawal line uses `QuantityField` in the Unit given by `unitOfLine`, labelled "Product and quantity N", with the suffix and `inputmode` of that Unit.
- Submit checks every line's refusal and null Unit before any re-read, confirmation or request, and sends each quantity as `quantityToWire(hundredths)`.
- Changing a line's Product keeps the text and refuses at once for the new Unit. An edit reads each line back in its Unit.
- The listed Testing Library, `unitOfLine`, relabelled e2e and leftover checks pass, and the WalkState `withdrawal/line-quantity-refused` is added with no new offender.
- `front-exclude.json` loses the `QuantityField.tsx` entry and gains nothing. `formatGramsInput` is deleted. The `quantityImports.test.ts` lists do not grow.

#### Risks

- unapproved-drawing
- front-server-decimal-drift
- e2e-relabel-miss

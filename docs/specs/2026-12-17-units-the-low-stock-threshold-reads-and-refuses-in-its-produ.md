---
status: draft
---
## Goal

Fixes the Low-stock threshold form's "Warn when below" field so it reads, refuses and shows its figure in the Product's own Unit. The field mounts the shared `QuantityInput` with floor `positive`. This is for a seller setting a low-stock warning from the phone, for any Business and any of the seven Units. The seller learns exactly what is wrong (empty, 0, too many decimals) before anything is sent. "Check the threshold entered" is kept only for the server's own threshold refusal.

## Acceptance criteria

- The field is labelled "Warn when below", shows the Unit's abbreviation as a suffix, and opens with `quantityFieldTextOf(threshold) ?? ''`, or empty for a null threshold.
- Empty and 0 show "Enter a quantity above 0.", and 2,5 in `unit` shows the Unit's decimals text. Each shows exactly once, and no request is sent.
- 1,25 in `kilogram` sends 1.25, 12,5 in `gram` sends 12.5, 0,07 sends 0.07 and 1250 sends 1250.
- `stock.threshold_invalid` shows "Check the threshold entered" in the form-level slot. A blur with no change keeps it, and typing clears it.
- `quantity.too_many_decimals` after a Unit change works as follows. While the stock reread is held, Save is disabled, no PUT goes out and no message shows. On release, the field shows the new Unit's refusal and suffix, and the form slot is empty.
- `quantity.too_many_decimals` with the same Unit shows no message and re-enables Save, and a second tap sends a second PUT.
- '12,50' over a saved 12,5 never ends dirty.
- Gone, offline and other refusals behave as before.
- The field shows one message at a time. No copy key is added, and `quantityImports.test.ts` lists do not grow.
- `useQuantityText.ts`, `QuantityInput.tsx` and `useDeferredBlur.ts` are removed from `front-exclude.json`, and `QuantityField.tsx` stays. The `VariedadUmbral / autocomplete / textbox:Warn when below` offender entry is removed.
- The e2e flow still finds the field by "Warn when below" (exact), and no old element is put back.
- docs/product/quantity.md and varieties.md describe this behaviour, and quantity.md no longer states the `gram` threshold exception.

## Out of scope

- `VarietyPage.tsx` and the Product page's stock figures.
- Amounts still shown in grams elsewhere: the Stock entry deletion confirmation (#1376), the Product deletion text, Home and "Warn me below 15 g" (#1377).
- Any backend change, and dedicated polish for the computer.

## Decisions

- The field keeps its existing label "Warn when below" rather than the section's "Warn below".
  - Reason: no copy key may be added, and the e2e flow finds the field by that exact name.
- The `gram` exception from GH-1377 part 2 is retired. Every Unit, `gram` included, shows the shared field refusals ("Enter a quantity above 0.", the Unit's decimals text, "Enter a smaller quantity.").
  - Reason: the PM's success criteria require plain, specific refusals and reserve "Check the threshold entered" for the server's threshold refusal only.
- A client/server drift in decimals tables leaves Save refused with no message.
  - Reason: the PM accepted this known risk. The criterion is never a generic or wrong message, not never silent.

## Risks

- If the client's and the server's decimals tables drift, every Save is refused silently (accepted by PM).
- Tests and e2e that expected "Check the threshold entered" for a local refusal must be migrated in the same task.

## Screens

The screens come from the design stage. The Design capture is "not compared", and the fit at 320 px and 130 % is checked by eye and by the mobile e2e h-scroll check on VariedadUmbral.

## Slices

### threshold-form-quantity-input

#### Acceptance criteria

- The threshold form mounts `QuantityInput` with floor `positive`. It refuses empty, 0 and too-many-decimals in the Product's Unit without sending, and sends `parse.value / 100` otherwise.
- `quantity.too_many_decimals` rereads stock, keeps the text and shows only the field's refusal in the Unit after the reread. Save is disabled while the reread is pending.
- `stock.threshold_invalid` is the only use of "Check the threshold entered", in the form-level slot.
- Retyping the same amount another way is not dirty.
- `front-exclude.json`, the autocomplete offenders list, quantity.md and varieties.md are updated as specified, and the e2e flow still finds "Warn when below".

#### Risks

- decimals-table-drift
- e2e-locator-migration
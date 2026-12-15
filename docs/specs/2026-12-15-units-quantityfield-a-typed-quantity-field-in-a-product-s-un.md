---
status: draft
---
## Goal

Deliver the shared `QuantityField` control and its `useDeferredBlur` hook (part 3 of GH-1517). A seller will use the field to set a Product's quantity in that Product's own Unit, by tapping − / + or by typing, so the amount is right the first time and a sale still takes under a minute. No screen mounts the field in this part. The rest of GH-1517, the GH-496 flip, #1515 and #1516 mount it later.

## Acceptance criteria

- The input mode is numeric for unit, milliliter and centimeter, and decimal for gram, kilogram, liter and meter, always taken from `inputModeFor(unit)`.
- 2,5 is refused for `unit`, 1,25 is accepted for `kilogram`, "1.25" equals "1,25", and "1.250" is refused.
- A step moves by exactly 1, writes `formatQuantityFigure` and keeps `checked`.
- − is disabled when the step would reach 0 or less under floor `positive`, and an empty field keeps + enabled (one tap gives 1) with − off.
- Both buttons are disabled while the text is unreadable, has too many decimals, or is negative.
- Typing calls `onTextChange(text, false)` and shows no refusal until the next blur.
- A blur calls `onTextChange(formatted, true)`: a valid text is reformatted with `formatQuantityFigure`, and an invalid or empty text stays as typed.
- When `checked`, the refusal from `quantityRefusal(parse, unit, floor)` is drawn with `FieldRefusal` under the row at full width and linked with `aria-describedby` and `aria-invalid`, and an empty field after blur shows "Enter a quantity above 0.".
- `readOnly` or a null `unit` gives a read-only field with both steps off and no refusal, and a null `unit` shows no suffix.
- The accessible name is "Quantity of Lemon Haze in kilos" for `kilogram` (key `products:quantityField.name`) and "Quantity of Lemon Haze" with a null `unit` (key `products:quantityField.nameWithoutUnit`).
- The look follows Design 1:A: −, the number with a muted `aria-hidden` Unit abbreviation, then + inside the pill; no border on the number; a focus ring only while typing; font size 16; `autocomplete="off"`; 44 px targets; tokens only; width in `ch` with a minimum of about 3–4 `ch`.
- `useDeferredBlur` holds a blur that happens while a pointer is down until the first of `pointerup`, `click` or `pointercancel` (capture phase) and then one `requestAnimationFrame`, applies a keyboard blur at once, and calls nothing when unmounted while a blur is held.
- `QuantityField` imports only `format/quantity`, `domain/stepQuantity`, `domain/units`, `copy/units`, `copy/readers/quantityRefusal`, `FieldRefusal` and `useDeferredBlur`, and nothing from `web/src/sales` or `web/src/screens`.
- Both modules are listed in `web/scripts/docs/front-exclude.json`, and no screen mounts `QuantityField`.
- No file under `web/src/mobile-standard/offenders` changes, and `NuevaVenta.tsx` doesn't change.

## Out of scope

- Mounting the field in New sale lines, the Stock entry, Onboarding's Opening stock, withdrawal lines or the Low-stock threshold.
- Changes to the sale draft reducer, `saleDraft.ts` or the Bulk basis.
- An "allow empty" option for the field.
- Removing the front-exclude entries (the GH-496 flip does that).
- Mobile check WalkStates and Design captures, which come with the parts that mount the field.

## Decisions

- With a null `unit`, the accessible name is "Quantity of" followed by the Product name, from the key `products:quantityField.nameWithoutUnit`.
  - Reason: the request's key can't be filled without a Unit, and naming an assumed Unit would break Assume nothing.
- "Refused" for the step buttons means only unreadable text, too many decimals or a negative, so an empty field and 0 keep + working.
  - Reason: a new line usually starts empty, and turning + off there would cost a tap in the most common case.
- `readOnly` turns off both steps and never shows a refusal, the same as a null `unit`.
  - Reason: a quantity the seller can't change has nothing for them to fix.
- After a blur, an empty field shows the "above zero" refusal, and the field has no "allow empty" option.
  - Reason: a sale line can't be saved without a quantity, and no screen needs empty to be allowed today.
- The input keeps a minimum width of about 3–4 `ch`.
  - Reason: an empty field must always leave a visible place to type, without the pill jumping as the seller types.

## Risks

Design 1:A wasn't checked against the drawing for the muted read-only look and the minimum width. A difference goes to the owner as a departure.
No screen mounts the field, so no Design capture can be taken in this part. The visual check waits for the part that mounts it.
The task depends on #1524 for what `stepQuantity` exposes (`canStepUp` / `canStepDown`).

## Screens

The screens come from the design stage. This task builds the control's look from the owner's Design 1:A, and no screen mounts it yet.

## Slices

### quantity-field-component

#### Acceptance criteria

- `QuantityField` and `useDeferredBlur` behave as listed in the Acceptance criteria above. Testing Library tests on the component cover them, with a plain `unit` prop, plus hook tests for release on `pointerup`, release on `click`, and unmount while held.
- Both modules are in `web/scripts/docs/front-exclude.json`, no screen mounts the field, and the import limits hold.

#### Risks

- design-1a-unverified
- blocked-by-1524
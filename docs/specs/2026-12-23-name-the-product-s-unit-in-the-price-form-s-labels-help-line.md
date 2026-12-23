---
status: draft
---
## Goal

The "New price" form of an existing Product asks for each value in that Product's Unit: the List price help, the Bulk minimum label and help, and the Bulk minimum keyboard follow it. It is for sellers whose Products are not sold by the gram, so they type the right price and Bulk minimum the first time without working out what the form means. Products in `gram` and Onboarding see no change.

## Acceptance criteria

- On a Product in `gram`, the form reads "Per gram, in whole pesos", "Minimum in grams" and "From how many grams it applies", with a decimal keyboard on the Bulk minimum, and every refusal is the same string as before.
- On a Product in another known Unit, the List price help reads "Per {nameLower}, in whole pesos", for example "Per unit, in whole pesos" or "Per kilo, in whole pesos".
- On a Product in another known Unit, the Bulk minimum label reads "Minimum in {abbr}", for example "Minimum in u" or "Minimum in kg", and its help reads "From how many {plural} it applies", for example with "units" or "kilos".
- On a Product in another known Unit, the Bulk minimum keyboard is the one `inputModeFor(unit)` gives, and nothing in the loaded form speaks of grams.
- When the Unit is missing or unknown, the Bulk minimum label is "Minimum", its keyboard is decimal, and neither the List price help nor the Bulk minimum help is shown.
- When a help line is not shown, `aria-describedby` does not point at it; with a refusal it points only at the refusal, and with neither the attribute is absent.
- While the Product loads, no gram wording appears.
- With Bulk price off, neither bulk field is drawn.
- "List price", "Bulk price", "VIP price" and "Optional · below the list price" are unchanged for every Unit.
- The Unit argument (`Unit | null`) of `readPriceValues`, `fieldOfCode`, `PriceForm` and `PriceFields` is required and has no default; a missing or unknown Unit is passed as `null`, never as `gram`.
- Onboarding passes `'gram'` explicitly, keeps its gram wording, and `Steps.test.tsx` passes unchanged.
- The Bulk minimum refusals are unchanged and follow the same Unit as the label and help line, whether they come from the form or the server.
- A Bulk minimum with more than `MAX_WHOLE_DIGITS` whole digits is refused by the form for `gram`, another known Unit and `null`, and nothing is sent.
- No existing assertion about the gram form is changed or weakened.
- `docs/product/product-unit.md` and the Bulk minimum entry of `CONTEXT.md` describe, in Spanish, the label, help lines and keyboard per Unit.
- The pull request has the `ci-ok` check green.

## Out of scope

- New product, and the API.
- Onboarding wording.
- "Price per gram" in Today's prices.
- New sale, and the words on stock, Home and Analysis.
- "In whole pesos" for a Business that uses decimals, left to #330.
- Migrations, ADRs and architecture documents.
- New e2e tests.

## Decisions

- The new job story is added next to the recorded one about correcting a refused value and does not replace it.
  - Reason: asking for the right value and explaining a refusal are different moments, and a plausible but wrong number is never refused.
- A field's refusal is still announced to assistive technology when its help line is absent.
  - Reason: hiding a help line that would name an unknown Unit must not hide what the seller has to correct.
- `docs/product/product-unit.md` wins over any other product file that still gives the gram label or help lines as the form's only wording.
  - Reason: it keeps one source for this rule without widening the task to other files.
- The known limit about the price form is corrected: its List price label is "List price", and only its help line spoke of grams.
  - Reason: the recorded limit did not match the form's text.

## Risks

- The price fields are shared with Onboarding, so a mistake in the `gram` branch would change its wording; the unchanged Onboarding tests guard this.
- No screen combines an absent help line with separately labelled fields, so that case is covered only by the component's own test.

## Screens

The screens come from the design stage.

## Slices

### price-form-unit-wording

#### Acceptance criteria

- The List price help, the Bulk minimum label and help, and the Bulk minimum keyboard follow the Product's Unit for `gram`, another known Unit and a missing or unknown Unit, as the acceptance criteria above state.
- A help line that is not shown is not referenced by `aria-describedby`, and a refusal still is.
- No gram wording appears while the Product loads, nor in the loaded form of a Product in another known Unit.
- The gram form and Onboarding are unchanged, and their existing assertions pass unmodified.
- The product definition and the Bulk minimum glossary entry describe the new behaviour in Spanish.

#### Risks

- none
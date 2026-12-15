---
status: draft
---
## Goal

Sellers who type a quantity of a Product into any quantity field get the same answer to an absurdly large slip (a held key, a paste, an extra run of zeros): the shared quantity parser refuses a whole part of more than 13 digits as `too_large`, with the single text "Enter a smaller quantity.", and "+" stops before 14 whole digits. The rule counts digits, not grams, so it holds for any Unit and any business. It is front-only and not yet visible: no screen mounts the `QuantityField`.

## Acceptance criteria

- `QuantityParse` has `{ kind: 'too_large' }`; `parseQuantityInput` returns it when the typed whole part, without sign and with leading zeros stripped, has more than 13 digits.
- `9999999999999,99` on kilogram is a value; `10000000000000` on unit, `0010000000000000` and `-10000000000000` are `too_large`.
- The decimals check runs first: `1,555` on kilogram is `too_many_decimals`; the `MAX_SAFE_INTEGER` check stays below as `invalid`.
- `stepQuantity` gives `NO_STEP` for `too_large`; `up` is null when the result would be 1000000000000000 hundredths (10^13 units) or more, with the threshold derived from the 13-digit limit.
- From `9999999999999` `canStepUp` is false; from `999999999999` it is true and the step gives `1000000000000`.
- `quantityRefusal` orders `too_many_decimals`, then `too_large`, then the floor rules; `too_large` gives "Enter a smaller quantity." for floors `zero`, `none` and `positive`.
- `products:quantityRefusal.tooLarge` exists in the `en` and `en-XA` products catalogs, `copy/refusalKeys.json`, `copy/baselineKeys/refusals.json` and `en.baseline.json`.
- Every exhaustive switch over `QuantityParse` (`format/quantity.ts`, `domain/stepQuantity.ts`, `copy/readers/quantityRefusal.ts`, `sales/saleLines.ts`) handles `too_large`; `lineQuantityOf` passes it to `quantityRefusal`.
- No file under `web/src/mobile-standard/offenders`, `NuevaVenta.tsx` or `pricing.ts` changes; invariants 1 to 8 of the request hold.
- CI `web` and `vitest` pass.

## Out of scope

- Mounting the `QuantityField` on any screen, Mobile check WalkStates, e2e locators and `front-exclude.json` entries.
- Any server-side quantity limit.
- Glossary or ADR changes.

## Decisions

- The step threshold is 1000000000000000 hundredths (10^13 units), not the 100000000000000 written in the request.
  - Reason: the request's own rule is "one more unit would reach 14 whole digits"; its literal is 10^14 hundredths, a 13-digit whole part, which would disable "+" below values the parser accepts and break "no field refuses what another accepts".
- The minus sign is not counted as a digit of the whole part.
  - Reason: a negative Adjustment must meet the same 13-digit limit as a positive quantity, so floor `none` refuses the same magnitudes.
- A disabled "+" at the limit shows no message; the refusal text appears only for a typed or pasted value, after leaving the field.
  - Reason: settled in the interview, consistent with every other step limit of the Quantity field.

## Risks

A hand-copied threshold literal could drift from the parser's 13-digit rule; derive it from the same constant.
The `MAX_SAFE_INTEGER` branch becomes unreachable for a long whole part; tests must not try to reach it that way.

## Screens

none

## Slices

### parser-too-large-limit

#### Acceptance criteria

- `parseQuantityInput` returns `too_large` for a whole part of more than 13 digits (sign and leading zeros not counted), after the decimals check and before the safe-integer check.
- `stepQuantity` gives no step for `too_large` and disables "+" at 1000000000000000 hundredths or more; from 999999999999 "+" gives 1000000000000.
- `quantityRefusal` maps `too_large` to "Enter a smaller quantity." for every floor, after the Unit's decimals text.
- The new copy key is in every catalog and registry, and every `QuantityParse` switch, `saleLines.ts` included, covers the new kind.
- `NuevaVenta.tsx`, `pricing.ts` and `mobile-standard/offenders` are untouched.

#### Risks

- step-threshold-drift

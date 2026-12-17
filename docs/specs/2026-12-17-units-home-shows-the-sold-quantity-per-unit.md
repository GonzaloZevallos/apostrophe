---
status: draft
---
## Goal
Home's sales subtitle (Today, Week and Month) shows the Sold quantity per Unit, in each Unit's own abbreviation and never summed across Units. A seller can then judge their volume at a glance whatever their Products are measured in. A Business that sells only in grams sees exactly the text it sees today. A new guard keeps the Sold screens from assuming grams again.

## Acceptance criteria
- `PeriodFigures.tsx` renders `<SoldQuantity sold={period.sold}>` with no suffix and the class of today's figure element, and no longer imports `formatGrams`.
- An all-gram Business's subtitle textContent is exactly "12 · average $ 11.000 · 3,5 g", and "0 · 0 g" for an empty period.
- A mixed Business (`panelMixed`) reads "1,5 kg · 3 u", in the server's order, never summed or sorted.
- A period with no Sales shows one zero per Unit in `product_units`, exactly as sent. With no Units it shows only "0", never "0 g".
- Each amount element carries the class of the figure element it replaced plus nowrap, and the separator is plain text.
- Every unreadable case (Sold list, `product_units`, row unit, row quantity) makes the whole Panel read fail with a plain Error carrying no data. Home shows the generic error, never "You're offline". Each case is derived from a checked variant by one named mutation.
- `web/src/api/panel.ts` view types no longer have `quantity_sold` or Today's `quantity_gifted`.
- `web/scripts/docs/front-exclude.json` no longer lists `results/soldQuantity.ts` or `results/SoldQuantity.tsx`.
- `web/src/architecture/soldScreens.ts` implements the rule with the TypeScript compiler API. It fails on a `formatGrams` import, on the identifiers `quantity_sold_by_unit` or `product_units`, and on a Unit abbreviation word from `UNIT_TEXT[*].abbr()` in a StringLiteral, template text or JsxText. It ignores comments, import paths and literal types.
- `soldScreens.test.ts` tests the rule on made-up sources. `soldScreens.real.test.ts` holds the one path list, starting with `screens/inicio/PeriodFigures.tsx`, and passes.
- `web/e2e/panel.spec.ts` reads `quantity_sold_by_unit` instead of `quantity_sold`, its subtitle assertion is migrated, no element is put back, and the New sale hits (`sales.spec.ts:224` included) are untouched.
- `docs/product/sold-quantity.md` describes the Home behaviour, and the "Gramos vendidos" passage in `results.md` points at it.
- The PR attaches the `mobile` e2e project result and the offender counts. The gram fixture adds no offender.
- CI: ci-ok, vitest and e2e pass.

## Out of scope
- Analysis screens (`analisisCards.ts`, `Analisis.tsx`, `AnalisisTablas.tsx`): later parts of GH-1616 add them to the guard list.
- Any server or API response change.
- Gifted quantities: what was given away stays the Gift cost in money.
- Other Home figures still in grams, and the glossary `Unit` sentence about #1377.
- Letting a seller choose a Unit on any screen.

## Decisions
- A period with no Sales and no Units shows only the count "0".
  - Reason: "0 g" would assume grams, against Assume nothing, and any other Unit would be invented. The zero follows `product_units` exactly.
- Units appear in the server's order, and the front never sorts them.
  - Reason: the screen must decide nothing about Units, and Home then reads the same on every device.
- On the phone, a long subtitle wraps between amounts, never inside one, and no Unit is dropped.
  - Reason: no approved drawing shows a mixed Business, so nothing is departed from. Each figure stays readable with its Unit (Phone first).

## Risks
The drawing check for the subtitle is unverified. If the Design capture shows the drawn all-gram subtitle differs, the difference goes to the owner.
The task depends on #1621 providing the `Sold` value on panel periods.

## Screens
The task touches the Home sales subtitle. Its screens come from the design stage.

## Slices
### home-sold-quantity-per-unit
#### Acceptance criteria
- Home's sales subtitle shows the Sold quantity per Unit through `SoldQuantity`. All-gram text is unchanged, mixed text reads "1,5 kg · 3 u", empty periods follow `product_units`, and a period with no Units shows "0".
- Every unreadable Sold input shows the generic error, never the Offline notice.
- The `soldScreens` guard exists, is tested on made-up sources and passes on `screens/inicio/PeriodFigures.tsx`.
- The front-exclude entries are removed, the panel view types are trimmed, the e2e is migrated and the docs are updated.
#### Risks
- design-capture-unverified
- blocked-by-1621
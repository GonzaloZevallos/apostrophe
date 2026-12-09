---
status: draft
---
## Goal

This part lays the groundwork the Collect Sheet needs to re-price a sale when its date changes (GH-496 part 9d, part 1 of GH-1311). It is for the seller who records yesterday's order today: she needs the lines priced at that day's prices and a plain line saying the prices changed, so she never prices from memory.

It is front only and purely additive, and nothing is routed:
- the reprice note in `collectViewOf` compares the goods total (the lines, without shipping);
- two new copy keys: `repriceNote` and `noPriceOnDate`;
- three optional props on `DateShippingNoteRow`: `repriceNote`, `noteLoading` and `shippingRefusal`.

No seller sees any of it until the GH-496 flip.

## Acceptance criteria

- In `web/src/sales/newSalePricing.ts`, `collectViewOf` compares the chosen date and `collectState.sale.totals.goods` against `snapshot.total`. `snapshot.total` is documented as the goods total, without shipping.
- `note {date, oldTotal, newTotal}` carries goods figures. The figure stays `totals.total`.
- A note exists only while the date differs from the snapshot date and the goods total differs from the snapshot total. It disappears when the date goes back or the goods total matches.
- `newSalePricing.test.ts`:
  - the existing cases use goods figures;
  - in a case with shipping above $0, the figure is `totals.total` and the note compares `totals.goods`;
  - a date change plus a shipping change at the same prices gives no note;
  - a price rise exactly cancelled by a shipping drop gives a note.
- `web/src/copy/sales.ts` has `noPriceOnDate` = '{name} has no price on {dd/mm}' and `repriceNote` = 'Prices updated for {dd/mm}'. Both are registered in `LIMITED_COPY` as kind 'notice' and filled with the existing `SAMPLES.name` and `SAMPLES.date`, with their args in `web/src/copy/baselineArgs.ts`.
- `web/src/copy/en.baseline.json` changes only through its script. `dateShippingLocked` is still present.
- `DateShippingNoteRow` accepts the optional props `repriceNote` (string | null), `noteLoading` (boolean) and `shippingRefusal` (string | null).
- The note's place is a `role=status` container that is always mounted.
  - Row collapsed: under the summary. Row open: under the date control.
  - It holds a `campo__ayuda` line with the note text, or `<Loading compacto />` when `noteLoading` is set. Otherwise it is empty.
  - The note text has no amounts. Neither the note nor the loading mark carries an icon.
- The shipping refusal is a `campo__error` span with `role=alert` and the Attention icon, reusing the existing treatment with no new style.
  - Row open: under the shipping field.
  - Row collapsed: under the title and summary.
- The shipping field's `aria-describedby` lists exactly the visible lines: the locked reason, the refusal, or both.
- The note and the refusal can be visible at the same time, each in its own place. The existing locked mode behaves exactly as before.
- `DateShippingNoteRow.test.tsx`, driven by props, covers the note, the loading mark and the refusal, each with the row open and collapsed.
- `CollectSheet`, `NewSaleSheetHost`, `NuevaVenta.tsx`, `parseShipping` and `web/scripts/docs/front-exclude.json` are unchanged. No money arithmetic is added outside `pricing.ts`.
- CI jobs web, vitest, docs and ci-ok pass.

## Out of scope

- Wiring the note, loading mark or refusal into `CollectSheet` or `NewSaleSheetHost`, and unlocking the date and shipping in the Collect Sheet.
- Retiring `dateShippingLocked`, which the next part does.
- Showing `oldTotal` and `newTotal` on any screen.
- Deciding where `noPriceOnDate` appears, or whether Collect blocks on a shipping refusal.
- Any route, navigation entry, WalkState entry or Design capture for the Collect Sheet or the row.
- Any server change.

## Decisions

- The reprice note compares the goods total only, never the full total with shipping.
  - Reason: shipping is typed by the seller and is not a price of the day. The note tells her about prices, so a price rise cancelled by a shipping drop still shows it, and a shipping edit alone never does.
- The note is worked out from the current state and never remembered.
  - Reason: a note that stayed after the date went back would tell the seller something false.
- The note shows only its sentence, with no amounts. `oldTotal` and `newTotal` stay in `note` for later parts.
  - Reason: a second pair of goods-only figures next to the Total row would put two different totals on one screen.
- The shipping refusal carries the Attention icon. The note and its loading mark carry none.
  - Reason: under the Icon and text rule, the one icon means something failed or needs the seller. The note is only information.
- The note and the shipping refusal can show at the same time, each in its own place.
  - Reason: they answer different questions, and hiding the note would leave the seller unaware that the goods were re-priced.
- The shipping field's `aria-describedby` points at exactly the visible lines, both when locked and when unlocked.
  - Reason: the Collect Sheet already follows this rule for its Selector, and the PRD left the locked-plus-refusal case open.

## Risks

`campo__error` may not draw the Attention icon on its own. Adding it without a new style may need the shared icon inside the span, and any new style or component goes to the owner as a deviation.
Invariants 1–4 describe the CollectSheet and host from the parent plan, and this part does not touch those files. If the code does not yet match them, that belongs to the part that wires the Sheet, not to this one.
The new markup cannot be captured or walked until the flip, so its look on the phone stays "not compared".

## Screens

The UI changes are in `DateShippingNoteRow`, which has no route yet. Its screens come from the design stage. This part has no Design capture or Screen image because nothing mounts the row on a route until the GH-496 flip.

## Slices

### collect-reprice-groundwork

#### Acceptance criteria

- `collectViewOf` compares `totals.goods` against `snapshot.total` (documented as the goods total), with `note {date, oldTotal, newTotal}` in goods figures while the figure stays `totals.total`. All four `newSalePricing.test.ts` cases (goods figures, shipping above $0, date plus shipping at the same prices gives no note, price rise cancelled by a shipping drop gives a note) pass.
- `repriceNote` and `noPriceOnDate` exist in `web/src/copy/sales.ts`, registered in `LIMITED_COPY` as 'notice' with `SAMPLES.name` and `SAMPLES.date`. `en.baseline.json` is regenerated by its script, and `dateShippingLocked` stays.
- `DateShippingNoteRow` renders the always-mounted `role=status` note place and the `role=alert` shipping refusal in the open and collapsed positions. The refusal carries the Attention icon and is linked by `aria-describedby` when the row is open. Locked mode is unchanged, and the prop-driven tests for the note, loading and refusal (open and collapsed) pass.
- `CollectSheet`, `NewSaleSheetHost`, `NuevaVenta.tsx`, `parseShipping` and `front-exclude.json` are unchanged. No money arithmetic is added outside `pricing.ts`, and web, vitest, docs and ci-ok pass.

#### Risks

- attention-icon-on-campo-error
- invariants-owned-by-next-part

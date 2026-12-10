---
status: draft
---
## Goal

On the sale detail, each line of `SaleDetailCard` reads in full on the phone, in two rows. Row 1 is the whole Product name with the stored line total. Row 2 is "{quantity} × {price}" with the word for the Pricing rule that set the price. A seller answering a Customer about a Sale can read every line without anything shortened and can see why a price is not the list price. `docs/product/sale-detail.md` is updated to match.

## Acceptance criteria

- Each `SaleDetailCard` line has two rows. Row 1 is the full Product name, wrapping as needed, with the stored line total on the right. The total never wraps inside itself and is never cut.
- Row 2 is "{quantity} × {price}" in muted text, followed by the pricing-rule word. "{quantity} × {price}" is never split.
- Row 2 shows the price per unit stored on the Sale line, exactly as saved, with no unit word, no "per gram" and no currency symbol other than the Business's Money format.
- No line total is recalculated. A gift line shows its stored $0 total and Gift. A Special price line shows its typed total and Special.
- The pricing-rule word is one reusable mark class in `app.css`, upper case through CSS, in the accent colour, with no background and no pill shape. It uses no state colour, so it has no `colorCensus.ts` entry (PM, round 1).
- A list-price line shows no word. Bulk, Gift, Special and VIP show their own words, kept as the Copy module already stores them (`bulk`, `gift`, `special`, `VIP`); CSS sets them upper case. VIP appears only on lines stored with the VIP rule.
- A Customer-type line shows the type name stored on the line, in upper case. It wraps under row 2, aligned left, and a long word with no spaces breaks at the edge. Nothing reads the Customer's current type.
- The payment chip and New sale's `ReglaInsignia` are unchanged.
- WalkStates in the same diff: lines with a 60-character name and nine-digit totals, one each for bulk, gift, special, VIP and a long Customer-type name, plus a list-price line.
- The `mobile` project passes at 320, 375 and 430 px, at 130 % text, in light and dark, with no name cut, no figure split and no sideways scroll. No offender entry is added. The mobile result and the compare.sh counts are attached.
- Tests use Testing Library through the visible text.
- `docs/product/sale-detail.md` says "nothing is shortened" instead of "only the name is shortened", and gives the reading order as Sale #N, what is owed (or Paid), Customer, date, lines, Total.

## Out of scope

- New sale and its `ReglaInsignia`.
- The payment chip.
- The payment-state block above the Customer card, the paid-against-owed bar and `SalePayment.paid`, which belong to the other parts of GH-1276.
- The Sales list.
- Comparing the new order and the two-row line with the drawings, which stays open for the owner.

## Decisions

- Row 2 shows the stored price even when it does not multiply to the total.
  - Reason: the glossary's Pricing rule and price are stored when the Sale is recorded and never recalculated; the word explains the difference.
- Only `SaleDetailCard` adopts the new mark; New sale keeps its badge.
  - Reason: the job is about reading a recorded Sale; changing New sale adds scope the job does not need.
- "What is owed (or Paid)" in the reading order is the payment-state block from the other GH-1276 parts, not the chip renamed.
  - Reason: the chip is not touched and this part builds nothing above the Customer card.
- A long Customer-type name wraps under row 2, aligned left, and breaks at the edge when it has no spaces.
  - Reason: nothing is shortened and nothing may cause sideways scroll at 320 px with 130 % text.

## Risks

The new reading order and the two-row line have not been checked against `VentaDetalle.dc.html` / `VentaDetalleOscuro.dc.html`; a departure goes to the owner.
A nine-digit total beside a wrapping 60-character name at 320 px and 130 % text may squeeze row 1; the total must keep its width while the name wraps.

## Screens

The screens come from the design stage.

## Slices

### sale-detail-two-row-lines

#### Acceptance criteria

- Each `SaleDetailCard` line shows row 1 (full name and stored total) and row 2 ("{quantity} × {price}" in muted text and the pricing-rule word), with nothing shortened.
- The pricing-rule word is one reusable mark class in `app.css`, with no `colorCensus.ts` entry (plain accent, no state colour), in upper case and the accent colour, with no background. List-price lines show no word. VIP appears only on VIP-rule lines. Customer-type lines show the stored type name.
- Gift lines show $0 and Gift, and Special price lines show their typed total and Special. Nothing is recalculated.
- WalkStates for all rule words and a list-price line, with 60-character names and nine-digit totals, land in the same diff. The `mobile` project passes at 320, 375 and 430 px, at 130 %, in light and dark, with no offender entry.
- `docs/product/sale-detail.md` carries "nothing is shortened" and the new reading order.

#### Risks

- drawing-order-unverified
- narrow-row-one-squeeze
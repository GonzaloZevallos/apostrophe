---
status: draft
---
## Goal

Add a read-only "Today's prices" card to the Product page (`VarietyPage.tsx`), built as drawn in `ProductoDetalle.dc.html` (lines 23-25) and `ProductoDetalleOscuro.dc.html`. It is for the seller who opens a Product to check it before a sale or before changing its price. The card shows today's List price and, when it applies, the Bulk price, so the seller can quote it without working out which history row applies. It is also the card #969 will add its Cost row and margin lines to.

## Acceptance criteria

- The Product page shows a card with the `h2` "Today's prices", placed after the header, the state block and the actions, and before the Prices section.
- The card shows a "Price per gram" row with today's List price, in the Business's Money format and in tabular figures.
- The card shows a "Bulk price" row with today's Bulk price only when the Bulk price option is on and today's Price entry has a Bulk price. The row never shows the Bulk minimum.
- When there is no Bulk price, or the Bulk price option is off, the List price row stands alone, with no "no bulk price" line.
- With no Current price today, the card stays and shows exactly one line, "No price for today.", with no digit, no $0 and no control.
- On an Archived product's read-only page, the card follows the same rules: it shows the Current price when there is one, and "No price for today." only when there is none.
- The card's figures equal the Current price for today that New sale uses for the list and bulk rules, and the card makes no API call of its own.
- The card contains no button or link, and no VIP, Customer-type, cost or margin row.
- New price, Price history and See all behave exactly as after #965: their existing tests pass without edits, and deleting today's Price entry updates the card immediately.
- `VarietyPage.structure.test.tsx` lists "Today's prices" as the first `h2`, and that is its only edit.
- The new texts are in the Copy module with en-XA twins, and the copy-limit and one-word sweeps stay green.
- No hex value in a component. Every state-colour selector has its colorCensus entry. No offender list, tolerance or mobile-check list is widened. Every e2e use of a changed landmark migrates in the same diff, and no element is kept to satisfy a locator (D-69509906).
- The e2e `productPage.spec.ts` still shows the header, state block and actions without scrolling on phone viewports, light and dark.
- CI `ci-ok` is green.

## Out of scope

- The Cost row and the margin line. #969 adds them inside this card, and no slot is reserved for them now.
- Any change to Price history, New price, See all, or the state block's price row.
- Any VIP or Customer-type price row.
- The Bulk minimum on the card.
- Dedicated computer polish. The computer shows the same card in its existing layout.

## Decisions

- The row labels are "Price per gram" and "Bulk price", not the drawing's "Minorista" and "Mayorista".
  - Reason: the written definition beats the drawing, and the glossary avoids "wholesale price". The owner settled this in the interview.
- The Bulk price row shows only the price, without the Bulk minimum.
  - Reason: the drawing doesn't show the minimum, it already appears in Price history, and the owner chose "exactly as drawn".
- The Bulk price row appears only when the Bulk price option is on and today's Price entry has a Bulk price. Otherwise the List price row stands alone.
  - Reason: a switched-off rule is hidden (Pricing settings), and the owner's rule is that an undrawn state adds nothing to read (Assume nothing).
- With no Current price today, the card stays with the single line "No price for today." and no control.
  - Reason: the owner's rule says a state the drawing does not show gets one line and no extra controls. Hiding the card would leave a gap where the seller looks.
- An Archived product's card shows its real Current price, and the no-price line only when it truly has none.
  - Reason: an Archived product keeps every figure as it was. Saying "No price" when a price exists would be false.
- The card is the first section, after the actions and before Prices, not between the name card and the attributes as in the drawing.
  - Reason: criterion 38 requires the header, state block and actions to fit on the phone screen without scrolling. Putting the card above the actions would push them down.
- The card has its own `h2`, and the page structure test gets one listed edit.
  - Reason: every section card on the page is a `<section>` with an `h2`, and the structure test guards the order of those headings.

## Risks

- The new first section could push existing e2e or mobile-check walks that depend on the page's first `h2` or section. Each such use must migrate in the same diff (D-69509906).
- The state block already shows today's List price, so the price appears twice on the page. The owner accepted this, but a reviewer may flag it.
- #969 will add rows to this card, so its markup must not lock in a two-row layout.

## Screens

The screens come from the design stage.

## Slices

### product-page-todays-prices-card

#### Acceptance criteria

- The "Today's prices" card renders as the first section of the active and archived Product page. It has a List price row, a Bulk price row shown only under its rule, and no Bulk minimum.
- With no Current price today, the card shows the single line "No price for today." with no figure or control.
- The card's figures match the Current price for today that New sale uses, in the Business's Money format.
- New price, Price history and See all keep their behaviour. The existing tests pass without edits, except the single listed edit to `VarietyPage.structure.test.tsx`.
- The invariants hold: no hex in components, colorCensus entries present, no offender list widened, e2e landmarks migrated, and CI `ci-ok` green.

#### Risks

- e2e-landmark-migration
- structure-test-edit
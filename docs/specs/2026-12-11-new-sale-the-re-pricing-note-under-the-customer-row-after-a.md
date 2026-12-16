---
status: draft
---
## Goal
In New sale, after the seller changes who the sale is for, the Sheet shows one plain muted line under the Customer row. It reads "Prices for {type} applied" or "List prices applied". It appears only when the change moved at least one line price. The seller can then quote and save the total without opening each line. The screen stays unrouted until the GH-496 flip.

## Acceptance criteria
- `isRealCustomerChange(prevId, nextId)` returns true for another id, including null to an id. It also returns true for null when an id was set. It returns false for the same id and for null to null.
- In `repricingLatchStep`, a real change always starts a new `waiting` that replaces `shown` or `none`.
- In `repricingLatchStep`, while waiting, a key other than the waiting key gives `none`.
- In `repricingLatchStep`, while waiting, once the Customer is `known` or none and pricing is `priced`, it decides once with `repricingNoteOf`: non-null gives `shown`, null gives `none`. A null `before` gives `none`.
- In `repricingLatchStep`, `shown` and `none` ignore key changes.
- On a real change, the host sets `waiting` with `before` taken from the current `priced` sale, or null, and `key` from `pricingKeyOf`.
- During render, the host applies the step as a state edge: setState only when the result differs, and no effect.
- The host passes `repricingNote` to `NuevaVentaSheet`.
- After a real change that moves a price, one `role="status"` line shows under the Customer row, below the row's price-source line.
- The note reads "Prices for {type} applied" for a typed Customer and "List prices applied" otherwise.
- No note shows when no price moved.
- No note shows when Customer types is off.
- No note shows when the previous Customer was pending.
- No note shows while the Customer types read is failed.
- While the note is waiting, a type that arrives late shows the note.
- While the note is waiting, a line edit cancels it.
- A shown note stays through line edits and through Collect opening or closing.
- The next real Customer change replaces a shown note.
- The note is plain muted text drawn with design tokens only. It has no pill, chip, icon, button or card, and it can't be tapped.
- When the note is absent, it leaves no placeholder or reserved gap.
- A long type name wraps and is never truncated.
- Special price and Gift lines keep their price through a Customer change.
- `SALES_TEXT.newSale.pricesForApplied(type)` and `SALES_TEXT.newSale.listPricesApplied` exist in English, with their `en.baseline.json` lines and any required copyLimits entries.
- `docs/product/sale-in-progress.md` "Lo que tiene" describes the note, and its metrics tests line is updated.
- No component does money arithmetic or comparison. Whether a price moved comes only from `linesRepriced`, through `repricingNoteOf`.
- No test-only route, flag or hook is added. `NewSaleSheetHost` and `NuevaVentaSheet` stay in `front-exclude.json`.

## Out of scope
- Per-line explanations of which rule priced each line.
- A failure message inside the note.
- Any change to the Customer row's own price-source line.
- Routing New sale (the GH-496 flip).

## Decisions
- The note wraps onto a second line for a long type name and is never truncated.
  - Reason: the type name is the content. A cut name could read as a different type, which would make the note wrong.
- While the Customer types read is failed there is no note. If the read recovers while the note is waiting and no line was edited, the note is decided then, against the pricing from before the change.
  - Reason: the screen never shows "List prices applied" as a guess. The row's failure state is already the signal, and the late decision still describes the last change.
- The note names the Customer's price source and does not claim that every line uses it.
  - Reason: it uses the same words as the row's price-source line. Per-line explanations are new scope this job doesn't need.
- Each real Customer change replaces the earlier note. A change that moves no price leaves no note.
  - Reason: a note left from an earlier change would describe a Customer who is no longer on the sale.
- A first pick, or a removal, while lines exist counts as a real change.
  - Reason: either one can move prices, and the seller needs to know when it does.

## Risks
The render-time state edge could loop if setState is called when the result has not changed.
Capturing `before` at the wrong moment, for example after the new Customer's pricing has landed, would hide real price moves.
The check of the wrapped note against the approved drawing is unverified until the flip.

## Screens
The note is a change to the unrouted New sale Sheet. Its screens come from the design stage.

## Slices
### repricing-note
#### Acceptance criteria
- `isRealCustomerChange` and `repricingLatchStep` are pure functions in `newSaleView.ts`, with the unit tests the request lists.
- The host wires the latch as a render-time state edge and passes `repricingNote` to `NuevaVentaSheet`.
- `NuevaVentaSheet` draws the note as one muted `role="status"` line under the Customer row that wraps and leaves no gap when absent.
- Host tests at `fetch` cover the note shown with a type and with List.
- Host tests at `fetch` cover no note when no price moved, when Customer types is off, and when the previous Customer was pending.
- Host tests at `fetch` cover a type that arrives late showing the note, and a line edit cancelling it.
- Host tests at `fetch` cover Special price and Gift kept through a Customer change.
- The copy keys, baseline lines and copyLimits entries are added, and `sale-in-progress.md` is updated.
#### Risks
- render-loop-state-edge
- before-captured-too-late
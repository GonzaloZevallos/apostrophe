---
status: draft
---
## Goal

When a seller is about to close a sale in New sale's Collect Sheet and there is no total, the Sheet tells them right away whether they only have to wait or have something to fix, and what it is. A refused quantity is named as a quantity problem instead of a missing price, every known problem shows at once, and fix shows as soon as a problem can be judged, without waiting for unrelated reads. It applies on the phone and on the computer.

## Acceptance criteria

- A refused quantity reads "{Product}: {sentence}", for example "Rosa: Enter a quantity above 0.", with the line's own sentence unchanged and the same box, Attention icon and announcement as the no-price warning.
- A refused quantity never produces a no-price warning by itself.
- All known line problems show at once, one warning per problem, in the order of the Sale's lines.
- A Product with a refused quantity that is also known to have no price shows both warnings, quantity first.
- With a refused quantity and the new date's Products pending or failed, the state is fix.
- With a refused quantity, no Products ever read and nothing else to fix, the state is waiting.
- With a gone Product or a line with no price, the chosen date's Products pending or failed and nothing else to fix, the state is waiting.
- With a gone Product and the chosen date's Products in, the state is fix, with or without a Gift or a Special price, and the warning is the no-price sentence.
- With a line with no price and the chosen date's Products in, the state is fix whatever the settings, Stock, suggestions and Customer type reads do.
- A line with a Gift or a Special price on an available Product with no price gives no no-price warning.
- After a date change where the previous date had no price for a line, the state is waiting until the new date's Products are in.
- With the Date, shipping and note row closed, the quantity, no-price and gone Product warnings are all visible.
- Every fix state has at least one visible explanation.
- The Collect label, `aria-disabled`, `aria-busy`, the warnings and the Total-row mark come from one `collectStateOf` result, and the sale is sent only when that result is ready.
- While a save is in flight, Collect reads "Saving…" and never carries `aria-disabled`, and no new native `disabled` is added to it.
- Once everything is fixed, the state that applies shows and nothing typed is lost.
- `docs/product/collect-total.md` has no pending mark on these rules, and `docs/product/sale-in-progress.md` does not contradict them.
- `ci-ok` is green.

## Out of scope

- A message for a failed read, and "Try again".
- Sending the sale by itself when the total arrives.
- The New sale bar's Collect button and the New sale register's own loading mark.
- The text of the Shipping charged refusal.

## Decisions

- A gone Product or a missing price stays waiting when the chosen date's Products failed, as it does when they are pending.
  - Reason: neither problem can be judged without that date's Products, and a false fix sends the seller after the wrong thing.
- A rejected Shipping charged shows in its own row together with any line problem.
  - Reason: one look has to show everything already known to need fixing.
- `lineProblemsOf` is the one named exception to the written rule that no helper reads Gift or Special price to decide that a line has no price.
  - Reason: the warnings have to be known before the sale can be priced, and the function never decides a price.
- The time the seller loses today is recorded as an assumption, with no figure.
  - Reason: nobody has observed it, and a different answer would not change what is built.

## Risks

- The approved drawing `NuevaVentaCobrar` was not compared with the quantity warning or with several warnings at once. Any visible difference goes to the owner to decide.
- Fix has no approved drawing and stays `unverified` until the owner sees it.

## Screens

The screens come from the design stage.

## Slices

### collect-line-problems

#### Acceptance criteria

- Every acceptance criterion of this Spec is met in this slice.

#### Risks

- none
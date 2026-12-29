---
status: draft
---
## Goal

A seller who voids a Sale opened from a Customer's Account lands back on that Customer's card, one step back in the history, with the Sale gone and the figures read again. Today they land on Sales and have to find the Customer again to see what they owe. The change serves the seller on the phone first; the computer behaves the same, with no dedicated polish.

## Acceptance criteria

- On a Sale page opened from a Customer's Account, a Void that succeeds steps back exactly one history entry to that card, with "Sale deleted" floating, even if the page's own read had failed for another reason.
- When the read before the question finds the Sale gone or with another Sale number, or the deletion finds it already gone, the page steps back the same way with the usual gone notice floating.
- Offline or on another failure, the Sale page stays with today's notices, nothing is removed, and the seller can try again.
- A reopened Account page in view when the deletion succeeds shows the "That is gone." screen with one "Sale deleted" floating over it, with no navigation and no second Void.
- An Account page reached after the deletion succeeded shows the "That is gone." screen with no notice.
- A reopened or later Account page whose own read failed for another reason keeps that error, shows no "Sale deleted", and drops the card's saved data once the deletion succeeded.
- The card never shows the voided row or its old figures after the step back; a loading state may show.
- A double confirm sends one DELETE, steps back once and is announced at most once.
- An answer that arrives after the seller left causes no navigation and no notice.
- An Account page never navigates to Sales because of a deletion, or because its Void read or deletion found the Sale gone.
- Sale pages opened from anywhere else, and Undo, behave exactly as before.
- The floating message has four results (deleted, gone, offline, failed), each with its existing text and role. Offline and failed last 5000 ms and are not replaced by a later message; deleted and gone last the default time and can be replaced.
- A phone end-to-end test voids a Sale opened from the Account and lands on the same card, with "Sale deleted" above "New sale to {name}", the row gone, the Balance equal to the one the confirmation announced, and the newest row's running balance equal to the card's Balance.
- Only the two existing tests named in the request change their expectation, and the new tests, the existing suites, `tsc`, `oxlint` and `ci-ok` pass with no check silenced.
- `docs/product/sale-detail.md` and `docs/product/back-arrow.md` describe what was built, in Rioplatense Spanish.

## Out of scope

- Any change for Sale pages opened from outside a Customer's Account, "Undo" after saving included.
- Telling a seller who left before the answer how the deletion ended: that is part 3 of GH-2062.
- Deleting a Sale from its row in the Account. The offline and failed message results are prepared for it, and no page raises them yet.
- Changing where assigning a Customer leads when the Sale is gone: it still goes to Sales.
- Changing what a Void deletes, or its confirmation question and lines.
- New copy, a new write route or new scroll code.

## Decisions

- When the read before the question finds the Sale gone, the page where Void was tapped steps back, even if it is a reopened page.
  - Reason: nothing has been sent at that point, so "the page that sent the deletion" does not cover it, and the seller who just tapped Void needs the answer there.
- On a reopened Account page, a deletion that does not succeed behaves as today: no notice on a failure, and one new read if the Sale was already gone.
  - Reason: the request changes only what happens when the deletion succeeds there, and today's behaviour already leaves the page truthful.
- A reopened or later page that keeps its own error does not show "Sale deleted".
  - Reason: it is today's behaviour, and the request asks only that the page keep its error.
- `docs/product/back-arrow.md` is corrected together with `docs/product/sale-detail.md`.
  - Reason: it says Void still goes to Sales when the Sale is gone, which stops being true for a page opened from the Account.

## Risks

- Pages opened from elsewhere share the same hook, so a change meant for the Account could alter them. The existing suites guard this, with only two expectations allowed to change.
- The router's state can move ahead of the page, so a wrong check could step back twice or drop an accepted tap. The double-confirm and leaving tests cover it.
- A seller who leaves before the answer still hears nothing until part 3 is delivered.

## Screens

The screens come from the design stage.

## Slices

### void-back-to-account

#### Acceptance criteria

- Voiding a Sale opened from a Customer's Account, or finding it already gone, steps back exactly one history entry to that card, with the matching notice floating and the card's old data never shown.
- Offline or another failure keeps the Sale page with today's notices and lets the seller try again.
- Reopened and later Account pages show "That is gone." without navigating, with "Sale deleted" at most once per deletion, or keep their own error.
- Pages opened from anywhere else, Undo included, behave exactly as before.
- The phone end-to-end test, the new unit tests, the existing suites, `tsc`, `oxlint` and `ci-ok` pass.
- `docs/product/sale-detail.md` and `docs/product/back-arrow.md` match what was built.

#### Risks

- none
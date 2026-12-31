---
status: draft
---
## Goal

A seller who voids a Sale opened from a Customer's Account and leaves that page before the app answers is told, wherever they are, that the Sale was deleted, and sees up-to-date figures there. They can carry on without going back to check, and can trust what the Customer owes and what Stock is left. This is part 3 of 3 of GH-2062 and completes the behaviour.

## Acceptance criteria

- After a late successful answer, exactly one "Sale deleted" appears where the seller is, with no navigation.
- After a late answer that the Sale was already gone, there is no notice and no navigation, and what is in view refreshes.
- After a late offline or failed answer, there is no notice and no navigation, and that answer refreshes nothing.
- With the Customer's card in view, the voided Sale's row goes and the figures change in place, with no loading state.
- After a late deleted or gone answer, the active Home, Analysis and payment-preview reads are read again. `sale-form`, `customer-form`, settings, onboarding and the deleted Sale's own read are not.
- When the answer lands in the same tick as the navigation, under StrictMode, there is one notice and no navigation.
- With the same Sale on two adjacent history entries and the answer after the second one commits, there is one notice and no navigation.
- When the deletion is sent while the router is ahead of the rendered entry, there is one DELETE, one notice and no navigation, with the answer before the commit and with the answer after it.
- When the deletion succeeds and the same Sale, reopened from the Sales list, is in view, that page goes to Sales and the one notice stays visible.
- When the deletion succeeds and the same Sale, reopened from the Account, is in view, that page does not navigate and shows one notice in total, also over its own read error.
- A page of the deleted Sale opened or returned to later does not announce the deletion again.
- Voiding from any other page, and waiting on the page for the answer, behave as before, and no existing test for Sales voided from other pages changes its expectations.
- `docs/product/sale-detail.md` matches what was built, in Rioplatense Spanish.
- The new tests, the existing suites, `tsc`, `oxlint` and `ci-ok` pass, with no type or lint check silenced and no name or amount logged.

## Out of scope

- Voiding a Sale opened from any page other than a Customer's Account.
- Any change to what a deletion removes.
- New text, a new notice style or a retry.
- Telling the seller that a late deletion failed or was offline.
- A late notice after a full reload of the app.

## Decisions

- When a reopened Account page is showing its own read error and the deletion succeeds, the error stays and "Sale deleted" floats over it.
  - Reason: the page that sent the deletion decides the notice, and the request gives one notice wherever the seller is.
- When another notice that cannot be replaced is showing, "Sale deleted" waits its turn.
  - Reason: these are the current notice rules, and the request does not change them.
- When the deletion succeeded but a re-read fails, the screen behaves as it does today on a failed re-read, and the notice still appears.
  - Reason: the Sale was deleted, so the notice is true, and no new text or retry is in scope.
- When the late answer is that the Sale was already gone, a reopened page of that Sale still re-reads it once by itself.
  - Reason: that is the page's existing behaviour, and only the shared refresh must not request the deleted Sale.
- After a full reload before the answer, there is no late notice.
  - Reason: the send record lives in memory, and nothing about the deletion is stored on the device.

## Risks

- Under StrictMode the effect order could make a closed record look open. If a test fails for this reason, the work stops and is reported; `closed` is not made reversible.
- A notice raised before the new location is in place would be dismissed at once, so the seller would never see it.
- Two pages of the same Sale could each announce the deletion if the told mark and the `announced` set disagree.
- A refresh that is too wide could re-read a form the seller is filling in.
- After a late failure the seller is not told that the Sale still exists. The request accepts this.

## Screens

The screens come from the design stage.

## Slices

### late-account-void-answer

#### Acceptance criteria

- A late successful answer to a Void sent from the Account gives exactly one "Sale deleted" where the seller is, with no navigation, in every timing case listed in the Spec.
- A late gone answer refreshes what is in view and says nothing; late offline and failed answers do neither.
- The Customer's card in view changes in place with no loading state, and active Home, Analysis and payment-preview reads are read again.
- The late refresh does not re-read open forms, settings, onboarding or the deleted Sale.
- The same Sale reopened from the Sales list goes to Sales with the notice visible; reopened from the Account, it stays with one notice in total.
- Voiding from any other page and waiting for the answer are unchanged, and the tests for Sales voided from other pages keep their expectations.
- `docs/product/sale-detail.md` matches what was built, and the new tests, existing suites, `tsc`, `oxlint` and `ci-ok` pass.

#### Risks

- strict-mode-effect-order
- notice-dismissed-by-navigation
- duplicate-notice
- refresh-too-wide
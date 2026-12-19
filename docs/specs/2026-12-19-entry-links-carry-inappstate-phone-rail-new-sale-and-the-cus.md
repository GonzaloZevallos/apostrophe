---
status: draft
---
## Goal
A seller who opens New sale from the phone +, the rail "+ New sale" or a Customer's file and then backs out without saving, by Close, "Yes, discard it" or the phone back gesture, lands back on the screen they started from. Before this part they always landed on Sales. The three entry links mark the starting place with `inAppState`, and the live New sale form already returns there in history. A saved sale still lands on its Sale detail. A New sale opened with no starting place still goes to Sales.

## Acceptance criteria
- BarPlus and the rail's "+ New sale" in `web/src/shell/Shell.tsx` pass `state={inAppState(location)}`.
- The New sale link in `web/src/screens/clientes/ClienteFicha.tsx` passes `state={inAppState(location, newSaleFor(customerId))}`.
- A Testing Library test clicks each real Shell link into a probe SALE_NEW route and asserts `isInApp` and `from`.
- A Testing Library test clicks the real Customer's file link into a probe SALE_NEW route and asserts `isInApp`, `from`, and that `readNewSaleState` equals the Customer's id.
- A NuevaVenta pin shows that with the marker in state, Close and "Yes, discard it" go back in history to the starting screen.
- A NuevaVenta pin shows that with no state, Close and "Yes, discard it" go to Sales.
- A NuevaVenta pin shows that a save lands on the Sale detail.
- Every e2e spec or helper that opens New sale from the +, the rail or a Customer's file and asserted Sales after Close or discard now asserts the starting place, in the same diff. The PR lists them, and no element is put back to satisfy a locator.
- No inApp literal is written by hand anywhere, test probes included: `findInAppLiterals` passes.
- A BackArrow pin on SALE_NEW exists only if that route draws a BackArrow, and the PR says which.
- NuevaVenta has no production change.
- NewSaleSheetHost stays unrouted and listed in `web/scripts/docs/front-exclude.json`.
- No new Copy module key and no changed wording.
- vitest, web and e2e checks pass.

## Out of scope
- Where back goes from a Sale detail.
- Any new memory of the starting screen's view, scroll position or other state.
- Any other entry into New sale. The Onboarding "Done" screen already passes the marker.
- Any new element, layout or wording.
- Mounting NewSaleSheetHost on a route. That belongs to the GH-496 flip.

## Decisions
- After a reload on New sale, Close still lands on the starting place.
  - Reason: the starting place is part of how the seller got there, not part of the Sale in progress, and the browser keeps the history state across a reload.
- The computer follows the same landing rule as the phone.
  - Reason: the computer keeps every capability, and one rule is simpler for the seller and is the same code path (Phone first).
- No starting place means Sales, the parent screen Navigation already gives New sale.
  - Reason: it keeps today's fallback and adds no new parent rule.
- The starting screen shows only what going back in history gives.
  - Reason: the job is to return to the starting screen without searching, and extra restore would add scope the job does not need.
- If the work must be cut, it is cut by entry: the + first, then the rail and the Customer's file, each cut with its own link change and specs.
  - Reason: the + is the most common entry on the phone, and each cut must stay self-contained under invariant 5.

## Risks
- An e2e spec or helper that asserts Sales after Close or discard could be missed by the grep. The test would then fail in the Gate, or a test would be loosened instead of migrated.
- The migrations could push the part past the cap, which forces a cut by entry.

## Screens
The screens come from the design stage. This part draws no new screen and changes no element, layout or wording. Only the screen the seller lands on after Close or discard changes.

## Slices
### entry-links-carry-starting-place
#### Acceptance criteria
- The phone +, the rail "+ New sale" and the Customer's file New sale link build their state with `inAppState(...)`, the file adding `newSaleFor(customerId)` as its extra.
- Link tests prove `isInApp`, `from` and, for the file, `readNewSaleState` on a probe SALE_NEW route.
- NuevaVenta pins prove: with the marker, Close and discard go back in history; with no state, they go to Sales; a save lands on the Sale detail.
- Every e2e assertion of the old Sales landing from these entries is migrated in the same diff and listed in the PR.
- vitest, web and e2e checks pass, with no new Copy module key.
#### Risks
- missed-e2e-landing-assertion
- migrations-exceed-cap
---
status: draft
---
## Goal

On a 409 `sale.key_already_used`, the Collect Sheet of the new New sale tells the seller the sale was already saved and to check it in Sales. Today that answer falls into the generic "not saved" text. The goal is that a seller never records the same Sale twice from one Sale in progress, and never loses what they typed. Sellers can't reach the notice until the New sale flip (#1683), because `NewSaleSheetHost` has no route.

## Acceptance criteria

- `isKeyAlreadyUsed(error)` in `web/src/sales/saleRefusal.ts` is pure and is true only for an `ApiError` with status 409 and code `sale.key_already_used` (`saleRefusal.test.ts`).
- The Collect Sheet's `failure` is `'offline' | 'notSaved' | 'alreadySaved' | null`.
- `send()` checks `isKeyAlreadyUsed` first, then `isMethodUnavailable`, then the existing branches.
- A 409 `sale.key_already_used` shows "This sale was already saved. Check it in Sales." and not the "not saved" text or the Offline notice. It renders with the Attention icon and `role="alert"`, in the same slot and style as `saleNotSaved`, at the end of the scrolling body just above the fixed Collect footer.
- After the 409 the lines stay, and Close and back still ask "Discard the sale?".
- The notice has no link and no "save as new" action.
- The next Collect attempt clears the notice, and the same 409 brings it back.
- A 422, `sale.save_key_invalid` included, shows the "not saved" text.
- `saleKeyAlreadyUsed: 'This sale was already saved. Check it in Sales.'` is in `web/src/copy/sales.ts` next to `saleNotSaved`, and `web/src/copy/en.baseline.json` is refreshed. If `measure()` puts the text over `REFUSAL_AIM`, it is in `LONG_REFUSALS`, unshortened.
- `web/src/mobile-standard/statesSales.ts` has a `WalkState` for the Collect Sheet with this notice. Its stub answers 409 `sale.key_already_used` and its text comes from the Copy key. It passes the Mobile check with no offender entry, and no route or `scripts/design/screens.json` row is added.
- `docs/product/sale-in-progress.md` (Rioplatense Spanish) no longer lists double recording as a known gap of New sale, and says the old form keeps it until #1683. It states that only the Sale in progress on screen is protected and that closing New sale or reloading starts a new key. It says #1683's route must mount the host fresh on every entry into New sale. It quotes the notice exactly in English.
- All the tests fake the API at fetch.

## Out of scope

- A link or a "save as new" action in the notice.
- A separate text for the deleted-Sale case.
- A route for `NewSaleSheetHost`, a `screens.json` row, or any change to the old New sale form.
- Any server change, and protection across New sale openings or reloads.
- Glossary and ADR changes.

## Decisions

- One text covers both causes of the 409: a key used for other content, or a key used for a deleted Sale.
  - Reason: The deleted case is rare from one Sale in progress, and Sales shows the seller the Sale is gone, so a second text adds scope without value.
- The notice offers no action; the way forward is to check Sales, or to close with the discard confirmation.
  - Reason: Any "save as new" path would reopen the double recording the Save key exists to prevent.
- The part is done on tests and the WalkState, with the check against the drawing left unverified.
  - Reason: The host has no route until #1683, and nothing visible departs from an approved drawing.
- The product definition is consolidated in `docs/product/save-key.md`, and `sale-in-progress.md` gets the three points the request lists.
  - Reason: Save key is the glossary concept the notice serves, and the request fixes what `sale-in-progress.md` must say.

## Risks

If the check order is wrong, a 409 could fall into `isMethodUnavailable` or the not-saved branch and tell the seller to retry a Sale that already exists.
If #1683 mounts the host once and keeps it across entries, the next Sale in progress inherits a used key and gets a false "already saved". The docs must state the requirement.
The text may go over `REFUSAL_AIM`. It goes into `LONG_REFUSALS`, never shortened.

## Screens

The task touches the UI: the Collect Sheet's already-saved notice. The screens come from the design stage. No route or screen registry row is added, and the check against the drawing stays unverified.

## Slices

### collect-sheet-already-saved-notice

#### Acceptance criteria

- `isKeyAlreadyUsed` is true only for 409 / `sale.key_already_used`, and `send()` checks it before `isMethodUnavailable` and the existing branches.
- A 409 `sale.key_already_used` shows "This sale was already saved. Check it in Sales." with the Attention icon and `role="alert"` in the not-saved slot. The lines stay, Close and back keep the discard confirmation, and there is no link or action.
- The next attempt clears the notice, the same 409 brings it back, and a 422 shows the "not saved" text.
- The Copy key and baseline are in place, the WalkState passes the Mobile check with no offender entry, and `sale-in-progress.md` states the limit, the mount-fresh requirement for #1683 and the exact notice.

#### Risks

- check-order-regression
- host-reused-across-entries
- copy-over-refusal-aim
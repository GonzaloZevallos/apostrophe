---
status: draft
---
## Goal

Before the GH-496 flip mounts the new New sale host, make Collect's save safe on the phone. While the save is in flight, no exit discards the Sale in progress. A save that fails on the network shows the existing Offline notice and keeps everything the seller typed. A successful save refreshes Sales, Customers, Payments, search, Stock and the New sale suggestions. It serves the seller recording an order from the phone in under a minute. NewSaleSheetHost and CollectSheet stay unrouted, and the old form is untouched.

## Acceptance criteria

- `useLeaveGuard` accepts an optional `hold: () => boolean`, read when a navigation is blocked. While it returns true, the blocked navigation is reset at once (`blocker.reset()`) and `useLeaveQuestion` shows no question.
- NewSaleSheetHost passes `() => savingRef.current` as `hold`. Callers of `useLeaveGuard` without `hold` behave exactly as before.
- With Collect's POST held, a system back leaves the location unchanged and shows no "Discard the sale?" dialog. On a 201 it lands on the origin with the "Sale to {name} saved" toast.
- A save that fails with `NetworkError` shows the existing Offline notice ("You're offline" / "apostrophe needs a connection.") with the Attention icon in the Collect Sheet's inline refusal place, and not `sales:saleNotSaved`.
- Any other non-method rejection (e.g. a 422 or a 5xx) shows `sales:saleNotSaved` and not the Offline notice. The method refusal is unchanged.
- Only one notice is on screen at a time, and it clears when Collect is tapped again.
- After a failed save, lines, Payment method, date, Shipping charged, Note and Received are kept. Collect can be tapped again, and the next back asks "Discard the sale?" exactly once.
- On success, CollectSheet's mutation calls `invalidateResource(qc, 'sales')`, `invalidateResource(qc, 'stock')` and `qc.invalidateQueries({ queryKey: keys.saleFormSuggestionsAll() })`. After a save from Sales, GET /sales is requested again and the new row shows.
- The save never invalidates `keys.panel()`, a failed save invalidates nothing, and Undo is unchanged.
- No Copy module key is added or changed.
- NewSaleSheetHost and CollectSheet remain listed in `web/scripts/docs/front-exclude.json`.
- vitest and web checks are green.

## Out of scope

- Mounting or routing the host and CollectSheet (the flip part).
- Any change to the old New sale form.
- Any new copy.
- Refreshing Home's Panel after a save.
- Telling the seller whether a save that lost its connection reached the server.
- Guaranteeing that a retry never creates a second Sale.

## Decisions

- Only a save with no server response (`NetworkError`) shows the Offline notice. Every other non-method rejection keeps "sale not saved".
  - Reason: "You're offline" would be false when the server answered, and the Offline notice is defined for network failures only.
- The previous failure notice clears the moment Collect is tapped again, and only one notice is ever shown.
  - Reason: a stale "You're offline" next to a save that is succeeding would mislead the seller.
- Back during a save shows nothing: no message, no question.
  - Reason: Collect's in-progress state already explains it and the hold is short. A message would need new copy.
- The refresh runs on success only, and a network failure is treated as not recorded.
  - Reason: the request asks for it on success, and the app cannot tell whether a lost save landed.
- Home's Panel is left stale after a save, as a known limit handed to the flip part.
  - Reason: the request excludes `keys.panel()`, and Undo already leaves an on-screen Home with its figures.

## Risks

- A retry after a lost connection can create a second Sale if the first save actually reached the server. This is stated, not prevented.
- Home's Today figures can be out of date right after a save until Home refreshes by its own rules.
- If `hold` were wired so it stayed true after a save settled, back would be blocked for good. The tests cover release on 201 and on a network failure.
- Drawing conformity of the Collect Sheet notice is unverified until the flip mounts the Sheet.

## Screens

The screens come from the design stage.

## Slices

### new-sale-save-hold-offline-refresh

#### Acceptance criteria

- `useLeaveGuard` gains an optional `hold`. NewSaleSheetHost passes `() => savingRef.current`, and while it is true a blocked navigation is reset with no question. Other callers are unchanged.
- With the POST held, back keeps the screen with no prompt. On 201 it lands on the origin with the toast.
- A `NetworkError` save shows the Offline notice and not `saleNotSaved`. A non-method 422 shows `saleNotSaved` and not the notice. One notice at a time, cleared when Collect is tapped again.
- After a network failure the draft is kept, Collect can be tapped again, and the next back asks "Discard the sale?" once.
- On success, sales, stock and New sale suggestions are invalidated, never `keys.panel()`. After a save from Sales, GET /sales is called again and the new row shows.
- The host and CollectSheet stay in `front-exclude.json`, no copy changes, and vitest and web are green.

#### Risks

- duplicate-sale-on-retry
- stale-home-panel
- hold-stuck-true

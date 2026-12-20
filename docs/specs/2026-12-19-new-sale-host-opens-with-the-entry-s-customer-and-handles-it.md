---
status: draft
---
## Goal

The unrouted New sale host (`web/src/screens/ventas/NewSaleSheetHost.tsx`) opens with the Customer handed over in the entry state. It also handles failed reads of that Customer, so a failed read never blocks or loses the Sale in progress and the seller always sees who is chosen. It serves a seller who is already looking at a Customer and wants to record a sale at the prices that apply to that Customer, without searching for them again.

On the computer, the New sale register draws the Customer read-failure notice under its Customer field, as the phone Sheet already does.

## Acceptance criteria

- The host reads `readNewSaleState(location.state)` once, at mount, and parses it to a positive integer that becomes `useSaleDraft`'s initial `customerId`.
- Any other entry value opens with no Customer and no read: missing, non-numeric, zero, negative or decimal.
- Opening with a Customer and no lines is not dirty, so Close leaves without asking.
- The opening read is `useQuery(customerQueryOptions(String(openingId)))`. It is enabled only while `draft.state.customerId === openingId` and no chosen record holds that id, and it is judged with `openingReadOf`.
- A single derived `known = chosen (when its id is the draft's) ?? openingRecord` feeds three things: `customerViewOf`, the types query's `enabled`, and the retry test inside `onChosen`.
- A failed opening read gives the view `{ kind: 'nameFailed', cause }`.
- While the name loads, lines can be added, the Customer field shows pending (never "No customer", never a stale name), and Collect is not offered (decided by `saleBarState`).
- When the name arrives, it shows and Collect is offered. Lines are priced by that Customer's pricing rule, and no Re-pricing note shows, because `committedRef` starts at the opening id.
- A 404 clears the Customer only through `onChosenRef.current(null)`, never during render and never through `draft.removeCustomer`.
- That call runs in a commit effect guarded by a `clearedFor` ref keyed on the opening id, declared after the effect that updates `committedRef`. The header comment states both ordering rules.
- `newSaleFor('7')`: the name shows, an added line is at the type price, no note shows, and Close leaves without asking.
- A 404 while pending, after a line: nobody is chosen, the line is at list price, no note shows, and Collect is reachable.
- Cached record with the line at the type price, and a refetch that answers 404: nobody is chosen, the line is at list price, and "List prices applied" shows.
- Both 404 cases also pass under StrictMode.
- Network failure: the Offline notice shows in the inline place, the Customer stays pending and Collect is unavailable. Change → No customer restores Collect.
- Server failure: the same as a network failure, with ErrorGenerico.
- Cached data wins over a non-404 failure, and lines are never touched by a failure.
- `NewSaleRegister.tsx` draws `customerNoticeOf`'s notice directly under its Customer field: SinConexion for network, ErrorGenerico for server, unwrapped, no button.
- Tests go through `web/src/test/newSaleHost.tsx`, extended to accept entry state, with fetch faked.
- No new Copy module key and no new wording.
- `NewSaleSheetHost` stays unrouted and listed in `web/scripts/docs/front-exclude.json`.
- vitest and the web checks pass.

## Out of scope

- Routing the host or removing its front-exclude entry (the GH-496 flip).
- Which entry links hand over a Customer.
- Any new Copy module key or new wording.
- Changes to the pricing rules, the Re-pricing note's own rules or the Customer search.
- Dedicated polish of the computer layout.

## Decisions

- Collect is not offered while the opening Customer's name is still loading.
  - Reason: the owner put "never price or charge for a Customer the seller can't see is chosen" ahead of speed. Collecting with no name visible could record a sale, or a debt, for someone the seller never saw.
- A 404 for a Customer already known from the cache, after a line was priced at the type price, shows "List prices applied".
  - Reason: confirmed by the PM on 2026-12-19. It is a real change from a known Customer that moved a price, exactly what the glossary's Re-pricing note covers.
- A Customer id from another Business is treated exactly like a deleted Customer (404), with no message of its own.
  - Reason: anything else would reveal that another Business's data exists (BRIEF constraints).
- A bad entry value opens with no Customer, no read and no message.
  - Reason: there is nothing for the seller to act on, and no new wording is allowed in this part.
- Only a 404 clears the opening Customer. A network or server failure leaves it pending, and cached data wins.
  - Reason: clearing on a passing failure would quietly change prices.
- The register's failure notice goes directly under its Customer field, with the same notice and wording as the Sheet.
  - Reason: parity with the phone. The computer gets no dedicated polish (Phone first), and no approved drawing exists to depart from.

## Risks

- Effect ordering under StrictMode: a wrong order between the `committedRef` update and the 404 clear could skip or double the Re-pricing note. The `clearedFor` guard and the two StrictMode tests cover it.
- None of the visible states has an approved drawing: the pending field, "No customer" after a 404, Collect hidden while loading, and the register notice. They stay unverified until the flip, and any difference from a later drawing goes to the owner.

## Screens

The touched screens come from the design stage. The host and the register stay unrouted, so this task adds no Screen image and no Design capture.

## Slices

### new-sale-opens-with-entry-customer

#### Acceptance criteria

- The host opens with the entry's positive-integer Customer id as the draft's initial `customerId`, reads it with `customerQueryOptions`, judges the read with `openingReadOf`, and shows no Re-pricing note on open.
- A 404 clears the Customer through `onChosenRef.current(null)` in a `clearedFor`-guarded commit effect declared after the `committedRef` update. Lines go to list price, and "List prices applied" shows only when a price moved, including the cached-record case.
- A network or server failure keeps the Customer pending (`nameFailed`) with lines untouched and Collect unavailable, and shows SinConexion or ErrorGenerico inline. Change → No customer restores Collect.
- `NewSaleRegister.tsx` draws `customerNoticeOf`'s notice under its Customer field, unwrapped and with no button.
- The tests listed in the request pass through `web/src/test/newSaleHost.tsx`, the two 404 cases also under StrictMode. vitest and the web checks pass.
- `NewSaleSheetHost` stays unrouted and in `front-exclude.json`, and no Copy module key is added.

#### Risks

- effect-ordering-under-strictmode
- visible-states-without-approved-drawing
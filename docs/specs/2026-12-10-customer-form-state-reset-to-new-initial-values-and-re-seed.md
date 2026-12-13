---
status: draft
---
## Goal

This part gives the Customer form state a way to start over from new stored values without remounting. The values can be a different Customer, or what the server just saved. It serves the seller editing Customers on the phone, and the developer who wires the next part of GH-866 delivers it to them. `useCustomerFormState` gets `reset(initial)`. `usePhoneCountryField` gets `reseed(text)`, which is backed by a new `seeded` action on `countryReducer`. Nothing visible changes.

## Acceptance criteria

- After `reset(initial)`, name, phone and type hold the new initial values.
- After `reset(initial)`, every refusal and the offline flag are cleared.
- After `reset(initial)`, `dirty` and `phoneChanged` read false until an edit. `phoneChanged` compares against the new initial phone.
- `reset(initial)` re-seeds the phone field with the new initial phone through `reseed`.
- After `reseed(text)` with text starting with a listed `+` code, the shown country is that code's country and it is locked.
- After `reseed(text)` with a `+` code that is off the list or incomplete, the shown country is Other and it is locked.
- After `reseed(text)` with text without `+`, the shown country is the Detected country again (Other when none is listed) and it is unlocked.
- After `reseed("")`, the field behaves as "no number": detection runs again and the field is unlocked.
- A country picked by hand before `reseed` is not kept. The `seeded` action clears the choice and sets `detectionDone: false`.
- The Phone number rules, the Phone country list and the Detected country rules are unchanged.
- No Copy module key, copy, screen or layout changes, and no screen calls `reset` or `reseed`.
- renderHook tests cover `reset` on `useCustomerFormState` and `reseed` on `usePhoneCountryField`.
- Reducer tests cover `seeded`, including a country picked before the reseed.
- The change stays within the 400 hand-written line cap.

## Out of scope

- Wiring `reset` or `reseed` into any screen. That belongs to a later part of GH-866.
- Any change to the Phone number rules, the Phone country list or the Detected country rules.
- Any copy, Copy module key, visible state or layout change.

## Decisions

- `reset(initial)` re-seeds the phone field by calling `reseed` with the new initial phone.
  - Reason: the request said the reset re-seeds the phone field but not with what. The new baseline's phone is the only value that keeps the shown country consistent with what is on screen.
- `phoneChanged` is measured against the new initial phone after a reset.
  - Reason: this keeps the edit form from sending `phone` and `phone_country` when the text did not change, as the untouched-number rule in customers.md requires.
- A blank phone reseeds as "no number" and goes back to detection, unlocked.
  - Reason: the PM decided this in the interview. It matches the Phone number rule that blank means no number.
- The capability definition goes in a new `docs/product/phone-country.md`, and `customers.md` is left as is.
  - Reason: the change is hook-level and invisible. The full Phone country rules stay in `customers.md`, and a pointer from there is a docs follow-up.

## Risks

`countryReducer` already has an `opened` action that is never dispatched. If `seeded` duplicates it, there will be two paths to the same state.

The re-seeded field must not drop `detectionDone: false` before detection runs. If it does, a stale country could show briefly.

## Screens

none

## Slices

### customer-form-reset-and-phone-reseed

#### Acceptance criteria

- `useCustomerFormState.reset(initial)` sets the new baseline, fills name, phone and type, clears every refusal and the offline flag, and calls `reseed` with the new phone.
- `dirty` and `phoneChanged` are false right after `reset` until an edit.
- `usePhoneCountryField.reseed(text)` dispatches `seeded`. Text with a `+` locks the country of its code, or Other for an off-list or incomplete code. Blank text or text without `+` goes back to the Detected country (or Other), unlocked.
- A country picked by hand before `reseed` is not remembered.
- renderHook tests for both hooks and reducer tests for `seeded` pass, and the change is within the 400 hand-written line cap.

#### Risks

- seeded-duplicates-opened
- stale-country-before-detection
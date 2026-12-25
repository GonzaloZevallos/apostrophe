---
status: draft
---
## Goal

Prepare the Sale's page and the shared back arrow so that a seller who opens a Sale from a Customer's Account can see that back returns to that Customer. This is part 1 of 2 of GH-2061: part 2 adds the link in the Account rows, and until then the Customer's name in the arrow cannot be reached. What the seller gets now is that a long name in any plain back arrow wraps whole instead of overlapping what is around it.

## Acceptance criteria

- In any plain back arrow, a long name wraps whole at 320 px, with no cut, ellipsis or overlap.
- A very long word in a plain back arrow breaks, with no sideways scroll at 320 px.
- The plain back arrow's target is at least 44 px, and a one-line arrow keeps its current size and place.
- The round back arrow is unchanged.
- A Sale opened from the Account reads `‹ {Customer's name}`, exactly as saved, once a loaded Sale gives a non-blank name.
- A Sale opened from the Account reads `‹ Sales` while no loaded Sale gives a non-blank name, and when the Sale is gone.
- After the Sale has loaded, a later read that fails with a network or server error keeps the Customer's name in the arrow.
- A Sale opened from anywhere else reads `‹ Sales` at every stage.
- A malformed or unknown entry state counts as opened from anywhere else and never throws.
- The Sale's arrow goes back through history, or to Sales when there is no earlier page of the app, and never shows a lone "‹" or a blank name.
- A gone Sale opened from the Account drops the saved data of that Customer's card and Account.
- A gone Sale opened from elsewhere, or a read that fails for another reason, leaves that saved data alone.
- The gone screen, "Back to Sales" and the gone exits of Void and Assign are unchanged.
- Labels and destinations of all other back arrows are unchanged.
- `sale` is not marked `backLabel: 'record'` and is not in `ENTRY_PARENTS`.
- Only `accountEntry.ts` interprets the `'customer'` value of `enteredFrom`, and no name is stored in history state.
- No new copy, scroll code or mobile-check offender entry is added.
- `ci-ok` is green.

## Out of scope

- The link in the Account rows, and how a linked row looks and behaves (part 2 of GH-2061).
- Updating `navigation.md`, `sale-detail.md` and `accounts.md` (part 2 of GH-2061).
- New copy, scroll behaviour and mobile-check offender entries.
- Any change to the computer layout made for its own sake.

## Decisions

- A malformed or unknown entry state is treated as a Sale opened from anywhere else.
  - Reason: history state is untrusted, and `‹ Sales` is always a correct answer.
- With no earlier page of the app to return to, the arrow goes to Sales even when it shows the Customer's name.
  - Reason: this is today's fallback for the Sale's page, and the request does not change destinations.
- The Customer's name and the dropping of saved data are judged by tests that write the entry state themselves.
  - Reason: nothing in the app writes that state until part 2 adds the row links.
- The product definition for this part is one new file, `back-arrow.md`, which states what cannot be reached yet.
  - Reason: an approval needs a written definition, while the existing product files change with part 2.

## Risks

- The arrow is shared by every card, so a mistake in its label logic or styles would show on many pages. Existing arrow tests must pass unchanged.
- The Customer's name in the arrow and the dropping of saved data stay unreachable until part 2 ships, so only tests cover them for now.

## Screens

The screens come from the design stage.

## Slices

### sale-back-arrow

#### Acceptance criteria

- A long name or a very long word in any plain back arrow shows in full at 320 px, with no overlap or sideways scroll, a target of at least 44 px, and one-line arrows unchanged.
- A Sale opened from the Account shows the Customer's name in its arrow once loaded, keeps it through network and server failures, and shows `‹ Sales` before that or when the Sale is gone.
- A Sale opened from anywhere else shows `‹ Sales` at every stage.
- Only a gone Sale opened from the Account drops the saved data of that Customer's card and Account.
- `ci-ok` is green, with no new copy, scroll code or mobile-check offender entry.

#### Risks

- none
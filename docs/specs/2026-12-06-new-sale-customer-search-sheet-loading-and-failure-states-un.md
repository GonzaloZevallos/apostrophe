---
status: draft
---
## Goal

Add loading and failure states to the New sale Customer search Sheet (`web/src/screens/ventas/CustomerSearchSheet.tsx`, still unrouted), for a seller recording a sale on the phone. With these states, a slow or failed customers read never looks like "no customers", so the seller doesn't create a second Customer for the same person. The seller can wait, retry, or carry on without a customer.

## Acceptance criteria

- With an empty query, `RECENT_ROWS` skeleton rows show under `aria-busy`, named "Loading customers", until both the customers read and `recent` are ready.
- With a typed query, the skeletons show only until the customers read is ready, and matches show while `recent` is still loading.
- No "Recent customers" heading shows above the skeleton rows, and none shows unless real recent rows exist.
- Skeletons appear only on the first load of each opening and on a retry the seller asked for, never on a background refetch.
- A failed customers read replaces only the rows with the notice "Customers did not load.", which has the Attention icon from the existing notice component and a "Try again" action. Only "Try again" is tappable.
- A failed customers read shows no "No customer matches «query»." line, and that line appears only after a successful read.
- "Try again" runs the customers read again and nothing else. It shows the skeletons while the retry runs and keeps the typed query. A second failure shows the same notice again.
- While the customers read is failed, "Create «query»" stays visible once something is typed and works as before, with no extra warning.
- A failed suggestions read shows no recent rows and no notice.
- The search field and "No customer" are present in the loading, failed and loaded states.
- The new texts live in `web/src/copy/sales.ts`, in English, registered and measured. The component has no literal text, no hex and no `aria-selected`, and the Sheet's level comes only from `SheetLevel`.
- `CustomerSearchSheet.test.tsx` (Testing Library, API faked at fetch) covers every criterion above and passes in the vitest job.

## Out of scope

- Routing the Sheet or adding a Navigation entry. That is the flip part of GH-496.
- Any new visual element. The states reuse the existing skeleton-row and notice patterns.
- A warning on "Create" while the customers read is failed.
- Any handling of a failed suggestions read beyond showing nothing.

## Decisions

- With a typed query, the skeletons wait only for the customers read, not for `recent`.
  - Reason: `recent` feeds only the empty-query list. Holding back matches the app already has would cost time on a sale and serve nothing in the job.
- No "Recent customers" heading shows above the skeleton rows.
  - Reason: a heading over a block that may end up empty makes a promise the screen can't keep.
- "Create «query»" stays usable while the customers read is failed.
  - Reason: hiding it would block a real new customer during an outage, and the notice above it already says the list is missing.
- "Try again" keeps the typed query and shows the skeletons while it retries.
  - Reason: a successful retry then lands straight on the matches, with no need to type again.
- The notice is not a Tappable notice. Only "Try again" can be tapped.
  - Reason: the notice reports a failure, and the action that fixes it is the one control to tap.

## Risks

No approved drawing was confirmed for these states. A phone Design capture may find a design file that differs in a way the seller would read or do differently, and then the owner decides. The capture reports "not compared" while the Sheet is unrouted.
The skeleton gate depends on the query. A gate that waited for both reads in every case would hide typed matches behind a slow suggestions read.

## Screens

The screens come from the design stage.

## Slices

### customer-search-loading-and-failure

#### Acceptance criteria

- With an empty query, skeleton rows named "Loading customers" show until both reads are ready. With a typed query, they show only until the customers read is ready.
- A failed customers read shows "Customers did not load." with the Attention icon and "Try again" in place of the rows. A retry keeps the query, and a second failure shows the notice again.
- A failed suggestions read shows no recent rows and no notice.
- "No customer" and the search field are present in every state.
- The texts live in `web/src/copy/sales.ts`, with tokens only, and the tests in `CustomerSearchSheet.test.tsx` pass in vitest.

#### Risks

- unconfirmed-drawing-for-states
- skeleton-gate-per-query

---
status: draft
---
## Goal

A seller who has just deleted a Sale from its own page, with "Void" or "Undo", and keeps moving on the phone never meets that Sale again. An older page of it goes to Sales, and no screen that was still loading for the first time shows the Sale or the figures from before the deletion. The seller can trust that the deletion worked and that Stock and Balances are current. "That Sale" always means the same id and the same Sale number.

## Acceptance criteria

- Going back to an older page of a Sale deleted from its own page shows `Loading` and then Sales, replacing that history entry, with no toast, gone notice or gone screen, while the app still has the Sale's data.
- A page of that Sale that saw the deletion running goes to Sales with exactly one toast, worded as today.
- One successful deletion gives at most one toast, also when effects run twice under `StrictMode`.
- A page of that Sale whose own read fails, offline or for any reason other than the Sale being gone, shows that error and does not go to Sales.
- A Sale with the same id and another Sale number opens normally after the deletion.
- A Sales list or a Stock read whose first load started before the deletion succeeded loads again by itself and never shows the deleted Sale or the old Stock.
- No mounted screen waiting on a read of `sales`, `stock`, `customers`, `payments`, `search` or `catalog` that started before the success settles on that read as fresh, except the read of the deleted Sale itself.
- Another Sale's Void read in flight when the deletion succeeds still opens its question.
- A failed deletion behaves as before this change.
- The diff adds no on-screen text, write route or mobile-check offender entry, and does not edit a generated doc.
- `useUndoSale` and `invalidateResource` are unchanged, and so are what a Customer assignment sends and what its answer does.
- `docs/product/sale-detail.md` describes the older page and the reads from before the deletion, no longer lists either as left for later, and says that returning to a page of a successfully deleted Sale goes to Sales without a toast.
- The check `ci-ok` is green.

## Out of scope

- The Undo in New sale's "Sale to {name} saved" notice, which has its own deletion.
- A reopened page whose own read finds the Sale gone before the deletion is answered (GH-2145).
- The reread when someone else deleted the Sale (GH-2145).
- Any check for a deletion when assigning a Customer (GH-2145).
- The section on voiding in `docs/architecture/flujos-clave.md` (GH-2145).
- Storing anything on the device: once the app no longer has the Sale's data, the usual gone screen appears.
- A read whose screen closed before the deletion was answered, which can still finish and be kept.

## Decisions

- Returning to a page of a successfully deleted Sale now goes to Sales, which replaces the GH-2166 rule that a seller who left gets no navigation even on returning.
  - Reason: the seller deleted that Sale, so showing it as missing makes them doubt the deletion. They still get no toast.
- The guarantee against old figures names a Customer's Balance and the other affected reads, not only Sales and Stock.
  - Reason: deleting a Sale also changes what its Customer owes, and acting on an old Balance harms the same job.
- The work is presented as a known gap left by GH-2166, not as a reported complaint.
  - Reason: neither the request nor the product knowledge includes a seller report or a frequency.
- The computer behaves the same as the phone, with no work of its own.
  - Reason: the phone is the main case, and the computer keeps every capability without dedicated polish.

## Risks

- cancelled-read-not-refetched: a first load that is cancelled and not fetched again would leave a screen on `Loading` or empty.
- wrong-read-cancelled: cancelling too widely could stop another Sale's Void read or the page's own read of the Sale.
- toast-lost-or-repeated: an effect that runs twice could drop the toast or show it twice.
- deletion-record-expires-first: if the app forgets the deletion before it drops the Sale's data, an older page would show the gone screen again.

## Screens

The screens come from the design stage. No new element, layout or text is expected.

## Slices

### deleted-sale-stays-gone

#### Acceptance criteria

- An older page of a Sale deleted from its own page goes to Sales through `Loading`, with no toast, gone notice or gone screen.
- A page that saw the deletion running goes to Sales with exactly one toast.
- An older page whose own read fails for a reason other than the Sale being gone shows that error.
- A Sale with the same id and another Sale number opens normally.
- A Sales list and a Stock read loading for the first time at the success load again and never show the Sale or the old Stock.
- Another Sale's Void read in flight at the success still opens its question.
- `docs/product/sale-detail.md` describes the new behaviour and drops both limits.
- The check `ci-ok` is green.

#### Risks

- cancelled-read-not-refetched
- wrong-read-cancelled
- toast-lost-or-repeated
- deletion-record-expires-first
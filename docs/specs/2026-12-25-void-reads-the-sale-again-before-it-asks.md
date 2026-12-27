---
status: draft
---
## Goal

A seller about to void a Sale, on a page that may have been open for a while, is asked about the Sale as it is now, and never about one that is already gone. Tapping "Void" on the Sale's page reads the Sale again and opens today's question with that fresh answer. The check adds no tap and no decision. It is also the base that the later Void parts build on.

## Acceptance criteria

- Tapping "Void" sends one new read of the Sale, and the question's total, date and stock figures come from that answer, not from the page's earlier copy.
- The question's words, its two choices and their order are the same as before the change.
- While reading, "Void" looks as before, carries `aria-busy` and is never `disabled`.
- More taps while reading, or while a deletion is running, send no request and open no second question.
- "No, keep it" closes the question without touching the Sale, and focus returns to "Void".
- When the read finds the Sale gone, or returns a different Sale number, no question opens. The seller lands in Sales with today's gone notice and an up-to-date list, and Back does not return to that page.
- When the read fails offline, no question opens and the page stays on screen with the Offline notice. No request is sent on reconnect.
- When the read fails for any other reason, no question opens and the page stays on screen with the general error notice.
- A new tap on "Void" clears the earlier notice and reads again.
- When the read answers 401, this page shows no notice and does not navigate; the app's usual session handling applies.
- "Undo", opening "Assign customer" (even if closed without choosing) and leaving the page drop a pending or open question for good. The dropped read shows nothing, however it ends.
- After a drop, the next tap on "Void" sends a new read.
- Share and Copy do not drop the question.
- "Undo" is still one tap, with no question and no extra read.
- The deletion, its destinations and its toasts are unchanged.
- No Sale data goes to a log or a URL.
- The e2e specs and mobile-check walks that use "Void" pass with the second read, and no mobile-check offender entry is added.
- `docs/product/sale-detail.md`, section "La confirmación de Void", describes in Rioplatense Spanish the read, the outcome of each failure, what drops the question and the two accepted limits.
- The check `ci-ok` is green.

## Out of scope

- The payment and Balance lines in the question, which belong to a later part.
- Any change to how a Sale is deleted, including the keyed deletion and deletion records named in the request's invariants.
- Any loading text or spinner while the Sale is read.

## Decisions

- The invariants about the deletion apply to later parts; here only their half about the read applies.
  - Reason: The request says the deletion itself stays as it is, so those invariants describe work that comes after this change.
- The question stays dropped even when "Undo" fails.
  - Reason: The seller moved on from the question, so it must not appear later; one tap on "Void" asks again.
- The read does not update the page behind the question.
  - Reason: The read is kept apart from the page's own data so that a failed read can never replace the page with an error screen.

## Risks

- On a slow connection nothing visible changes between the tap and the question or notice, so a seller may think the tap was missed. This is an accepted limit, and extra taps do nothing.
- The figures are a snapshot: a change made while the question is open is not shown. This is an accepted limit.
- Existing tests that count requests or answer a single read of the Sale break with the second read, and must be updated in this change.

## Screens

The screens come from the design stage. No element is added or restyled.

## Slices

### void-reads-sale-again

#### Acceptance criteria

- Tapping "Void" reads the Sale once and opens today's question with the fresh figures.
- A Sale that is gone, or has a different Sale number, gets no question, and the seller lands in Sales with today's gone notice.
- A failed read keeps the page on screen with the offline or general error notice, deletes nothing, and runs nothing on reconnect.
- "Undo", opening "Assign customer" and leaving the page drop the question for good, and the next tap on "Void" reads again.
- While reading, "Void" is marked busy and never disabled, and extra taps do nothing.
- The question's words, the deletion, its destinations and its toasts are unchanged.
- The section "La confirmación de Void" of `docs/product/sale-detail.md` describes the new behaviour, and `ci-ok` is green.

#### Risks

- none

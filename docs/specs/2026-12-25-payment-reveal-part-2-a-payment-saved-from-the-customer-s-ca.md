---
status: draft
---
## Goal

After saving a Payment opened from a Customer's card, the seller returns to that card with the new Account row in view, whatever its date and however long the history. They can confirm the date and amount without looking for the row. This is part 2 of 2 of GH-2074 and completes issue 1981. Every other way back keeps the place as today.

## Acceptance criteria

- On the return to a Customer's card after a successful save of a Payment opened from that card, the page goes to the top at once and waits for the new Payment's row.
- Once the row is present and the card's Customer and account reads have both settled, the whole row is visible without scrolling or tapping, for a Payment dated today, one dated earlier, and an earlier-dated one that clears the whole debt.
- If the row is already clear with the card at the top, the page does not move; otherwise the row is centred in the clear space, within the page's scroll range.
- If the clear space is smaller than the row, the top of the row lines up with the top of that space, within the same range.
- When the row fits in the clear space, nothing pinned or floating covers it, both while "Payment saved" shows and after it goes.
- A touch, wheel or key during the wait cancels the reveal and the app does not move the page afterwards; any other scroll that leaves the page above offset 0 also stops it.
- If the row does not arrive within 5 seconds, or the Payment no longer exists, the card stays at the top with no message.
- The first change of pathname after the save uses up the reveal: another target drops it and a later visit does not reveal, while a change of state alone does not use it up.
- The reveal also runs between two computer panes.
- Close, Escape, the backdrop, discard (even if that save later succeeds), a failed save, a direct link, and a save opened from Customers or Home behave as today.
- Focus goes where it goes today, without moving the page.
- However the reveal's wait ends, the offset remembered for that visit is the page's real one.
- No text, highlight or message is added, and "Payment saved" is not moved, restyled or reworded.
- `ScrollSync.tsx` stays the only place that scrolls the page, and `navigationScroll.test.ts` gets no new exemption.
- The row is found only by `data-account-row`, and no test depends on the Account's order.
- The recorded ids stay in memory only, never in a URL, history state or browser storage.
- Existing `ScrollSync` tests pass unedited, except for any fake that still needs `reveal`, and the new cases listed in the request are covered in `ScrollSync.test.tsx`.
- `web/e2e/paymentReveal.spec.ts` exists, covers the three saves and closing without saving, uses no fixed sleep and no race with the toast's timer, and is listed in sorted order under `clientes` in `scripts/e2e_screen_specs.json`.
- In `web/e2e/cobroHoja.spec.ts`, the `card` origin asserts the new row in view after `partial` and `full` saves and keeps its offset assertions for `close`; `customers` and `home` are unchanged.
- No entry for `revealPlan` or `revealTarget` remains in `web/scripts/docs/front-exclude.json`.
- ADR-0069 has a dated addendum, and `docs/product/navigation.md` has the text given in the request.
- `docs/product/payments.md` has only the lines `50054f144` adds or changes, with exactly one "Descartar con el guardado en curso" bullet.
- `docs/product/payment-reveal.md` exists and the term Payment reveal appears exactly once in `CONTEXT.md`.
- The pull request says that "Payment saved" is in normal flow, so the `revealTarget` unit tests are what prove a floating notice is avoided.
- The checks declared in `.agentic/stack.yaml` pass and `ci-ok` is green.

## Out of scope

- A Sale saved from the card.
- The order of the Account.
- The "Payment saved" notice.
- Changes to `decideScroll`, `CobroRoute`, `ClienteFicha`, `useReturnToPlace`, `scripts/e2e_times.json` or generated docs.

## Decisions

- On this return only, seeing the new row wins over keeping the place.
  - Reason: the job is to confirm the Payment went in, and the old place can hide its row even for a Payment dated today.
- The definition and the tests promise the row in view whatever order the Account uses.
  - Reason: the order explains today's pain but is not part of the promise, and it can change without breaking this feature.
- The text approved in `0f1ed64f9` and `50054f144` prevails over any other wording of the definition, the term and the job story.
  - Reason: the request already approves those texts, and they could not be read while validating.
- The `navigation.md` text lands with "GH-1946, parte 2" as given; if that reference proves wrong, only the number is corrected and the pull request says so.
  - Reason: the request gives the text literally, while `web/src/justRecorded.ts` cites GH-1981, and neither changes behaviour.

## Risks

- If the reads take more than 5 seconds, the card stays at the top and the row is not shown; this limit is accepted.
- A seller who drags the page away and back to exactly the top before the row arrives still gets the reveal; this limit is accepted.
- The page gets shorter when "Payment saved" goes, which could move the row under something pinned; the e2e checks both moments.
- The `page.clock` approach for the e2e has not been tried and may need another way to avoid racing the toast's timer.
- `payments.md` has changed since `50054f144`, so porting the whole file would revert later work.

## Screens

The task touches the UI. The screens come from the design stage.

## Slices

### payment-reveal

#### Acceptance criteria

- After saving a Payment from a Customer's card, its Account row is wholly visible without scrolling, on phone and computer, whatever its date and when it clears the whole debt.
- A touch, wheel, key or other scroll away from the top during the wait leaves the page where the seller put it.
- With no row within 5 seconds, the card stays at the top with no message.
- Every other way back behaves as today, and the reveal happens only once.
- ADR-0069, `navigation.md`, `payments.md`, `payment-reveal.md`, the glossary term, both e2e specs and `scripts/e2e_screen_specs.json` are delivered with the behaviour.

#### Risks

- toast-timer-race
- page-shortens-after-toast
- payments-doc-port-reverts-later-work
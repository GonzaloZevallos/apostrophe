---
status: draft
---
## Goal

A seller who voids or undoes a Sale, moves on and opens it again before the app has answered sees the page wait for that answer and then show how it really ended. They never mistake their own action for someone else's or for a fault. If someone else had already deleted the Sale, the reopened page finds out by itself. A Customer assignment still in flight can no longer announce anything about a deleted Sale or read it again. It applies to phone and computer, and is part 3 of 3 of GH-2136.

## Acceptance criteria

- While a Void or Undo of a Sale (same id and Sale number) is pending and the app has the Sale's data, a page of that Sale whose own read answers gone keeps the Sale on screen, with no gone screen or notice, the same back title and the Customer's cached reads kept.
- While the deletion is pending, the page's own read failing offline or for another reason shows that error as today.
- When the deletion succeeds, a page that saw it running goes to Sales with the toast of the action that deleted the Sale, shown once.
- When the deletion fails or is offline and the reopened page's own read had not found the Sale gone, the Sale stays with no notice and both actions work again.
- When the deletion ends in an error and the page's own read had found the Sale gone, the usual path for a missing Sale runs.
- When the deletion answers that the Sale was already gone, a reopened page reads the Sale again once and shows the usual gone screen.
- The page that started the deletion, and a page whose own read already answered gone, send no extra read of the Sale after a gone answer.
- After a deletion fails, leaving and reopening the Sale holds, notifies and rereads nothing because of the old attempt.
- An assignment that answers gone while the deletion is pending shows no notice, no failure message and no navigation; any other answer behaves as today.
- After a successful deletion, no assignment answer, success or failure, shows a notice, makes the page wait, navigates or reads the Sale again; the Sales list is only marked as out of date.
- `docs/product/sale-detail.md` describes this behaviour in Rioplatense Spanish, including that no assignment answer shows anything after a successful deletion, and no longer lists the three closed gaps as pending.
- `docs/architecture/flujos-clave.md` has a section in Rioplatense Spanish on voiding a Sale, with one Mermaid sequence diagram (page, `useVoidSale`, API, caches) and a "Fuentes" table.
- The change adds no on-screen text, write route, mobile-check offender entry, device storage or generated doc, and puts no personal data in logs or error messages.
- The check `ci-ok` is green.

## Out of scope

- The New sale toast's Undo (`useUndoSale`) and its own deletion.
- An earlier Share or Copy failure notice that stays under the loading state while the page leaves for Sales.
- Telling a seller who left and never came back how the deletion ended.
- Holding a gone answer once the app no longer has the Sale's data, for example after a full reload: the usual gone screen appears.

## Decisions

- When the deletion ends in an error and the page's own read had already found the Sale gone, the usual gone path runs instead of keeping the Sale on screen.
  - Reason: the Sale really is gone, so keeping it on screen would be false.
- The hold on a gone answer also applies to the page that started the deletion.
  - Reason: that seller also needs the real ending of their own action, not an early message without its cause.
- If an assignment answers that the chosen Customer is gone while the deletion is pending and the deletion then fails, the Sale stays without a Customer and no notice explains it.
  - Reason: the request says a gone answer does nothing on screen while the deletion is pending, and this case is accepted as a limit.
- The behaviour is documented under a new section, "Volver a una Sale que se está anulando o ya se anuló", inside "El borrado compartido".
  - Reason: the request names that section but the file does not have it, and the related rules already live there.
- Success is judged by tests only, and no frequency is claimed.
  - Reason: there is no usage data or complaint on record; this is a known limit left by the earlier parts.

## Risks

- A record seen pending could be handled twice, sending a stray read of a deleted Sale that answers 404.
- An assignment judged with the state of an old render, instead of the mutation cache when it answers, could still announce or reread a deleted Sale.
- A held gone answer that is not released when the deletion fails would leave a missing Sale on screen.
- While the deletion is pending, a read of the Sale may log a 404 in the browser; this is accepted.

## Screens

The screens come from the design stage. This task adds no new element, text or layout to the Sale page.

## Slices

### reopened-sale-waits

#### Acceptance criteria

- While the deletion is pending, a gone answer to the page's own read changes neither the screen, the back title nor the Customer's cached reads, and other read errors show as today.
- Each ending of the deletion shows its true result on a reopened page without reloading, with at most one toast per deletion.
- A reopened page reads the Sale again once when someone else had already deleted it; the starting page and a page that already knew do not.
- An assignment that answers gone during the deletion, or gives any answer after it succeeded, shows nothing, moves nobody and causes no further read of the Sale.
- A failed deletion leaves nothing behind for a later opening of the Sale.
- The tests in `useVoidSale.test.tsx` and `VentaDetalle.deletion.test.tsx` cover these cases, both docs are updated in Rioplatense Spanish, and `ci-ok` is green.

#### Risks

- none
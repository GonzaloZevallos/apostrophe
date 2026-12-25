---
status: draft
---
## Goal
This part (3 of 3 of GH-2043) keeps a Customer's card on screen when the app fails to read it again, and says so on the account's heading line. It is for a seller with a Customer's card open on the phone, or who has just deleted one of their Payments. They keep the Balance, the rows and "New sale to <name>", and are told the read failed, so they do not take old figures as current. Saving a Sale still needs a connection. The computer behaves the same way.

## Acceptance criteria
- With account rows loaded, a dropped account re-read and a 500 each show the matching message with the rows still visible. The message stays during the next attempt and leaves when a read succeeds.
- With rows, "Account" stays and the message replaces "running balance" beside it, with the Attention icon. It reads "You're offline" with no detail line for a dropped request, and "Something went wrong. Try again." or "Something went wrong." for any other failure.
- After deleting a Payment with both re-reads failing, the Balance, the rows, "New sale to <name>" and exactly one message are on screen. The front end calculates no Balance.
- When only the Customer re-read fails, the card stays and shows the message once: on the heading line with rows, under the heading without rows.
- When both reads fail, the account read's failure is the one shown.
- A gone answer from the Customer read shows "That is gone.", even over cached data.
- A failed Customer read with no Customer data looks exactly as it does today, and so does a failed first account read.
- On return to the app with `me`, the Customer and the account all failing, the Balance, the rows, "New sale to <name>" and exactly one message remain. A failed `me` alone never causes the message.
- `CustomerCardBehind` uses `<AccountHeading live={false} />` and never shows the message.
- The failure is derived in render only from the two queries' `error` values, with no `useState`, effect or ref holding it.
- At 390, 320 and 246 px and at one computer width, for a dropped request and for a 500, the heading takes one line at the same height with and without the message. The first row moves 0 px before, during and after recovery, there is no horizontal scroll, and text is at least 12px.
- For a 500, exactly one of the two generic sentences is visible at each of those widths.
- At 320 px with large text, the message stays on one line, with an ellipsis and no overflow.
- The `@container` step that swaps the long sentence for the short one is in `em`, comes from a measurement in a real browser, and its comment states the measured width.
- The order of the account rows and which rows offer "Delete payment" do not change.
- Existing assertions on "Account · running balance" and on a failed first load pass unedited.
- `newest-first.md`, `customers.md`, `offline-notice.md` and the "Offline notice" entry in `CONTEXT.md` carry this behaviour in Rioplatense Spanish. None of them claims that a form or typed text survives when that screen's own reads fail.
- The pull request says the Mobile check does not walk this state and mentions the two follow-ups: "A failed refetch keeps the Customers list's rows on screen" and "A failed refetch keeps an open form and what was typed".

## Out of scope
- Keeping the Customers list's rows when its own re-read fails, including beside the card on the computer.
- Keeping an open form or typed text when that form's own reads fail.
- Any retry control, offline work or Balance calculated by the front end.
- Any change under `app/`, or to `networkMode`, `SinConexion`, `ErrorGenerico` or the app-wide offline notice.
- A shared helper for other screens, an extension of the Mobile check, or a new ADR.
- Changing the wording if the short sentence does not fit at 246 px. That is reported instead.

## Decisions
- The message stays during the next attempt whenever the read that failed already had data. A read that never loaded keeps today's behaviour while it retries.
  - Reason: a failed first load must look as it does today, and there are no old figures on screen to warn about.
- Without rows, today's notice under the heading also covers a failed Customer re-read, once.
  - Reason: the failure must always be said, and today only the account read shows that notice.
- The job is also listed in `newest-first.md`, with a pointer to its metrics.
  - Reason: that file now holds the full rule of the heading line, and a capability file lists every job it serves.
- `customers.md` is edited in place in the pull request and gains one metric line for criterion 73.
  - Reason: the file is very long and only a few passages change, so rewriting it whole would risk damaging unrelated text.

## Risks
- The measured container width could differ between the local browser and CI fonts, so the long sentence could be cut near the step.
- The short sentence may not fit at 246 px at normal text size. The task reports it and does not change the wording.
- Checking the gone answer after the cached-data check would leave a stale card on screen, so it must come first.
- The local commit with the final `offline-notice.md` may not be on the remote. The texts in the request govern.

## Screens
The screens come from the design stage.

## Slices
### customer-card-survives-failed-refetch
#### Acceptance criteria
- `ClienteFicha` replaces the card only when the Customer is gone, or when the Customer read failed with no Customer data.
- With rows, one message sits on the account's heading line until a read succeeds. Without rows, one notice sits under the heading.
- The Vitest cases cover the account re-read, the deleted Payment, the Customer re-read, the gone answer and the combined failure with the real `GatedLayout`.
- The Playwright cases in `web/e2e/customers.spec.ts` cover the four widths, both failures and the large-text case.
- The four documents are updated in the same pull request, and `ci-ok` is green.
#### Risks
- container-step-measurement
- short-sentence-at-246
- gone-check-order
- offline-notice-source-commit
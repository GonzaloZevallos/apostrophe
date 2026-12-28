---
status: draft
---
## Goal

A bug caught while a seller edits Customer types, Expense categories, Payment methods or Withdrawal reasons in Settings leaves an Error record, without personal data. It is for the Operator, who can then find where it broke and get it fixed without depending on the seller to notice, remember or describe it. The seller keeps seeing what they see today.

## Acceptance criteria

- With a Session and within the report limit, an unexpected error caught in `CustomerTypeForm`, `CustomerTypes`, `ExpenseCategoriesEditor`, `PaymentMethodForm`, `PaymentMethods`, `PaymentMethodsArchived` or `WithdrawalReasons` sends exactly one report.
- For a refusal the app explains, a lost connection, a cancellation, or a failure already recorded or reported elsewhere, these catches add no report.
- An unexpected error while moving a Payment method sends one report and shows what it shows today.
- A report that fails to go out changes nothing on screen and causes no further report.
- The catch architecture test passes, and its Settings lists pending block is gone.
- None of the seven files is pending or exempt in that test: their catches report.
- No report carries a name typed for a type, category, method or reason.
- Any action of the seller found to fail silently in these files shows the existing "Something went wrong. Try again."; every other message stays as it is.

## Out of scope

- Other Settings screens, including the "access and business" pending block.
- Fixing any bug these records reveal.
- New wording or layout.
- Changes to the Error record's fields, the report limit or the way the Operator reads records.

## Decisions

- Existing specific messages, such as the one for a failed Payment method move, are kept and not replaced by the generic one.
  - Reason: they already tell the seller that the action failed, and recording must not change what the seller sees.
- Deleting a Customer type that is already gone keeps refreshing the list and leaves no record.
  - Reason: it is a handled refusal, not an unexpected error.
- A silent failure the seller did not trigger stays silent on screen and is only reported.
  - Reason: a message about something the seller did not do would not help them.
- The seven files leave the pending list because their catches report, never by moving to the exempt list.
  - Reason: an exemption would leave the bug unrecorded, which is the problem this task solves.
- Recording applies wherever one of these lists or forms is shown, not only inside Settings.
  - Reason: the bug is the same one, and the Operator needs it whatever screen shows the form.

## Risks

- A catch could report a failure that the API client already reported; the existing reporter must keep it to one report.
- The task depends on #2219 and cannot be built before it lands.

## Screens

none

## Slices

### settings-lists-error-records

#### Acceptance criteria

- With a Session and within the report limit, an unexpected error caught in any of the seven Settings list files sends exactly one report.
- These catches add no report for a refusal the app explains, a lost connection, a cancellation, or a failure already recorded or reported elsewhere.
- An unexpected error while moving a Payment method sends one report and shows what it shows today.
- A report that fails to go out changes nothing on screen and causes no further report.
- The catch architecture test passes with no Settings lists block and with none of the seven files pending or exempt.
- No report carries a name typed for a type, category, method or reason.
- Any action of the seller found to fail silently in these files shows the existing "Something went wrong. Try again."; every other message stays as it is.

#### Risks

- none

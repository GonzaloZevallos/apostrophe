---
status: draft
---
## Goal

When something breaks unexpectedly while a User loads, saves or deletes a Stock entry or a Stock withdrawal, or publishes the Catalog, the Operator gets an Error record with the error type and the place in the code. They can then find and fix the bug without waiting for the User to report it. The User notices nothing new.

The change covers every catch in six front files: `EntriesList`, `StockEntryForm`, `WithdrawalDetail`, `WithdrawalForm`, `usePublishCatalog` and `usePublishFromProducts`. It is blocked by #2219.

## Acceptance criteria

- In every catch of the six files, `reportUnexpected(caught)` is the first statement, including the catch in `usePublishFromProducts` that returns silently once the User has left the screen.
- An unexpected error while deleting a Stock entry sends exactly one report, and the screen shows what it shows today.
- The catch adds no report for a lost connection, a cancellation, a refusal from the API or a failure the API already recorded.
- A failure also seen by the query layer is reported once, not twice.
- The catch architecture test passes with the stock block removed from the pending list and with none of the six files pending or exempt.
- A failure while reporting does not reach the screen's handling and does not create another report.
- No error text, request value, real id, Business or User reaches the report or the Error record.
- No text, screen or action changes, except that a catch found to drop a failure of something the person just did shows the existing "Something went wrong. Try again."

## Out of scope

- Catches outside the six files, including those still pending for other parts of GH-1905.
- New or changed messages, screens or actions, apart from the dropped-failure case.
- Changes to what a Front report or an Error record carries, or to which errors count as expected.
- The first load of these screens, which goes through queries that already report.

## Decisions

- The catch in `usePublishFromProducts` reports even when the User has already left Products, and stays silent on screen.
  - Reason: the Operator needs the bug recorded whether or not anyone is there to see it.
- `StockEntryForm` reports wherever it is hosted, the Onboarding's stock step included.
  - Reason: the catches belong to the form, and a bug in it matters equally in every place that shows it.
- An answer the front cannot handle keeps its one existing report from the API client, and the catch adds none.
  - Reason: one failure counts once, and the client already judges answers.
- The sender's existing limits stay: nothing is sent without a Session or for an error it judges to come from outside the app.
  - Reason: this part extends where errors are reported, not what counts as reportable.

## Risks

none

## Screens

none

## Slices

### stock-and-publish-catches-report

#### Acceptance criteria

- Every catch in `EntriesList`, `StockEntryForm`, `WithdrawalDetail`, `WithdrawalForm`, `usePublishCatalog` and `usePublishFromProducts` calls `reportUnexpected(caught)` as its first statement.
- An unexpected error while deleting a Stock entry sends exactly one report, and the screen shows what it shows today.
- The catch architecture test passes with the stock block removed from the pending list and none of the six files pending or exempt.
- A failure while reporting changes nothing the User sees and creates no other report.

#### Risks

- none
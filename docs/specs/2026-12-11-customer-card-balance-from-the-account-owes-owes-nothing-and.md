---
status: draft
---
## Goal

On the phone, the Customer card's balance block becomes a group named "Balance" (`BalanceCard`). It reads only from `GET /api/customers/{id}/account`, so the card and the account screen always show the same figure. When the seller opens a Customer's card, they see at once one of these:
- "Owes" with the amount and the age of the oldest debt;
- "Owes nothing";
- "In your favor" with the amount.

The block also has honest loading, offline and failure states. It serves the job of knowing who owes what and since when, when a customer asks, comes to pay, or asks for more on credit. The computer renders the same component and gets no dedicated polish.

## Acceptance criteria

- With an account whose standing is owes, the card shows "Owes {amount}", the age line and "Record payment". Record payment opens exactly as today, through `paymentLink(customerId, 'card')`, with no prefill.
- With standing nothing, the card shows "Owes nothing", with no age line and no action.
- With standing credit, the card shows "In your favor {amount}" in the credit style, with no age line and no action.
- The state is decided by the account's standing, never by the sign of the balance.
- While loading, the block:
  - keeps its height and has `aria-busy`;
  - shows no digit, no currency symbol, no "Owes nothing" and no "In your favor".
- When the read fails because the network is down, the block is an empty shell the same height as loading. It adds no notice: the global Offline notice is the only message.
- On any other failure, a tappable notice with the Attention icon reads "The balance did not load: tap to try again", and a tap reloads the account.
- While a refetch is in flight, the block keeps showing its data.
- A failed refetch never leaves the earlier figure on screen:
  - a network failure falls to the offline shell;
  - any other failure falls to the failed notice.
- The age line:
  - reads "Oldest debt {date} · Today" at 0 days, "· 1 day" at 1 day and "· N days" otherwise;
  - is absent when `age_days` or `owing_since` is null.
- One `dayCountForm` selector serves the age line and `debtorAge`. `debtorAge`'s output is unchanged.
- In `drawn` mode (`CustomerCardBehind`), the block:
  - shows the same figures and age line as aria-hidden spans, with no interactive element;
  - shows an empty shell on any failure.
- After a payment is recorded through "Record payment" and the seller returns, the card shows the account's new balance, or "Owes nothing", without a manual reload.
- No browser code computes a balance or an age, and no component on the card reads `customer.balance` for a debt figure.
- The copy lives in `web/src/copy/customers.ts`, with the en and en-XA locale files and `en.baseline.json` updated:
  - "Owes";
  - "Owes nothing";
  - "In your favor {amount}", the reused `creditAmount`;
  - the three age-line forms;
  - the failed notice;
  - the group name "Balance".
- New CSS uses design tokens only. The `ficha-deuda`, `monto-deuda` and `monto-credito` classes are kept.
- The e2e specs move to `getByRole('group', {name: 'Balance'})` and the new text in the same diff, and no element is kept for a locator (D-69509906). The specs are `customers.spec.ts`, `payments.spec.ts` and `panel.spec.ts`. Header assertions of "Credit" become "In your favor".
- WalkState (next to `ClienteFichaConTipo`) and `scripts/design/screens.json` gain the Owes, Owes nothing and Credit states, with any offender-count change.
- Unit tests cover `balanceCardState`, and the age line at 0, 1 and N days and with no age.
- Testing Library tests on ClienteFicha cover:
  - the three states;
  - loading with no figure;
  - offline with no notice of its own;
  - failure, then a tap reloading;
  - a failed refetch dropping the figure;
  - the drawn card with no control.
- The three e2e specs and the mobile project pass locally. The result and the Design capture are attached.
- No file under `docs/api/**` or `docs/architecture/**` is edited.

## Out of scope

- Remind on the card (a later part of GH-833).
- Prefilling the amount in Record payment (a later part of GH-833).
- Changing the word "Credit" outside the card's Balance block, for example in the "All" view of Customers.
- Showing `still_owing`, `sales_by_month` or `average_sale`.
- Any API change.
- Dedicated polish for the computer.

## Decisions

- A failed refetch drops the earlier figure: the block falls to the offline shell or to the failed notice. It never keeps the old figure.
  - Reason: customers.md criterion 44 already says the app never shows a stale figure. Right after Record payment, the old figure would be wrong.
- The offline shell has the same height as the loading state.
  - Reason: nothing below the block should move when the connection returns, which matches the card's existing 0 px promise (customers.md criterion 65).
- "Owes nothing" and "In your favor" have no "Record payment" button.
  - Reason: payments.md already rejects a Payment for a customer at $0 or in credit, so the button would lead only to a rejection.
- The age line keeps "· Today" for a debt from today.
  - Reason: it answers "since when" from the job. Leaving it out would make a new debt look like one with no age.
- The age line ships with the date, a departure from the drawing that the owner accepted (Drawing 1: accept).
  - Reason: the date is the Owing since the seller quotes to the customer, and it matches the "Since" of the debtor rows.
- States with no drawing are built from the request's description with design tokens, and the Design capture reports them as "not compared". These are Owes nothing, In your favor, loading, offline and failed.
  - Reason: a state with no drawing is not a departure, so the owner judges it by eye.

## Risks

- The request says "while data exists, a refetch keeps showing it". Read literally against TanStack Query, it could keep data on error. The state function must check the error before the data.
- The "In your favor" count assertions in `payments.spec.ts` were written for account rows. The card now also renders "In your favor", so they must be scoped to the account list or the group.
- `dayCountForm` could change the debtor rows' age wording. The existing `debtorAge` tests must pass unedited.

## Screens

The screens come from the design stage.

## Slices

### balance-card-from-account

#### Acceptance criteria

- With standing owes, the card shows "Owes {amount}", the age line and "Record payment", which opens exactly as today. With standing nothing, it shows "Owes nothing". With standing credit, it shows "In your favor {amount}" in the credit style. The last two have no age line and no action.
- Loading keeps the block's height with `aria-busy` and no digit, symbol, "Owes nothing" or "In your favor".
- Offline shows an empty shell the same height as loading, with no notice of its own.
- Any other failure shows the tappable Attention notice "The balance did not load: tap to try again", and a tap refetches.
- A failed refetch never leaves an earlier figure on screen.
- The age line reads "· Today", "· 1 day" and "· N days", and is absent when `age_days` or `owing_since` is null. `debtorAge`'s output is unchanged.
- The drawn card behind the edit sheet shows the same figures with no control, and an empty shell on failure.
- The e2e specs are migrated to the "Balance" group with nothing kept for a locator.
- The WalkState and `screens.json` rows are added.
- Unit and Testing Library tests pass, and the three e2e specs and the mobile project pass locally.

#### Risks

- refetch-error-keeps-stale-data
- e2e-in-your-favor-count-scope
- debtor-age-wording-drift

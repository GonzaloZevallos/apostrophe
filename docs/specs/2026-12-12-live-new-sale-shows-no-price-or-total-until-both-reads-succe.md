---
status: draft
---
## Goal

The live New sale form (`web/src/screens/ventas/NuevaVenta.tsx`) stops showing prices or totals it can't stand behind. It shows no price, badge, line total or sale total until both the Products read and the Pricing settings read have succeeded. When one of them fails, it names the failure once with the app's existing notice: the Offline notice for a lost connection, the generic error otherwise. Saving is unchanged, so the seller can still record the sale on the phone and the server decides it. This serves the seller recording an order in under a minute who must never quote a wrong figure.

## Acceptance criteria

- `pricesKnown` is `varietiesQuery.isSuccess && settingsQuery.isSuccess && !varietiesQuery.isPlaceholderData && !settingsQuery.isPlaceholderData`. While it is false, `priceLines` is not called, line previews are null and no total is computed.
- While `!pricesKnown`, `validateSale` gets `lines: []` and its total-reading rule (the method rule) is skipped, never judged against 0. `combinedLineError` and `fieldForError` give no no-price message or field: one `!pricesKnown` condition replaces `repricing ? null :`.
- While `!pricesKnown`, the invalid Special price, bad quantity, missing Product and Shipping charged checks still run.
- While `!pricesKnown`, the nothing-to-sell hint is not shown and "<product> has no price for that date" never appears.
- `NO_RULES` no longer exists in the code.
- While no read has failed, the existing loading look (`Loading compacto` on the total, `figuresLoading` on the lines, `aria-busy`) is keyed on `!pricesKnown`, and the total row keeps its height.
- Save keeps its existing loading behaviour while the reads load, and nothing new disables it.
- `readFailure` is the first read with `isError && !isFetching`; a paused read counts as a NetworkError.
- A NetworkError or a paused read renders `<SinConexion />` once in the existing slot after the Note, even if a failed save also set offline.
- Any other read error renders `ERROR_GENERICO_MENSAJE` once in the existing `campo__error` alert span.
- With a failed read, no price, badge, line total or sale total shows, and the "Sale in progress" strip shows no amount.
- With a failed read, Save reaches `POST /sales`, and `sale.payment_required` shows at the method field as today.
- A later successful read removes the notice and shows the figures. Everything the seller typed stays as typed.
- No new Copy module key and no retry control are added.
- Vitest cases are in the form's test file, with fetch faked and a QueryClient with `defaultOptions.queries.retry: false`:
  - (a) on load, no price or total until both reads answer;
  - (b) the same on a date change;
  - (c) the settings read fails: no figure, and the notice shows;
  - (d) the products read fails after a date change with one filled line: no "no price that day", and Save reaches `POST /sales`, also with no Customer and with Paid with no method;
  - (e) a later success removes the notice.
- The existing tests for criteria 44–50 (nothing-to-sell hint) and the existing sales and navigation tests pass unedited.
- `web/src/mobile-standard/statesSales.ts` has `new-sale/pricing-read-offline`:
  - route `SALE_NEW`, no steps;
  - `/api/products` 200 `TWELVE_PRODUCTS`;
  - `/api/pricing-settings` `{ status: 0, offline: true }`;
  - visible `common('common:offline')`;
  - `offendersAs: 'NuevaVenta'`.

  It is listed in `states.test.ts`'s NuevaVenta list and passes the mobile check with no offender list or tolerance grown.
- CI is green on ci-ok (vitest plus the mobile e2e project).

## Out of scope

- New copy keys or a retry button.
- Any behaviour change when both reads succeed.
- Changing what the server accepts.
- Adding or removing a loading lock on Save.
- The unmounted New sale Sheet, the Collect Sheet and `useNewSalePricing` (their Received, Change, Re-pricing note and Collect label do not exist in the live form).
- Desktop polish or desktop-specific tests.
- Drawing a failed-read state.

## Decisions

- The task covers only the live form `NuevaVenta.tsx`. Received, Change, the Re-pricing note and the Collect label from the PRD are read as "no figure anywhere", since the live form has none of them.
  - Reason: those elements belong to the unmounted Sheet and Collect Sheet (sale-in-progress.md); touching them would widen a part already planned as the third of three.
- "Save is unchanged" means a failed read never disables or blocks Save, while Save's existing loading behaviour during a pending read stays as it is.
  - Reason: it reconciles the PM ruling in the request with the interview's "never blocked by a failed or pending read" without adding or removing a lock the request did not ask for.
- The nothing-to-sell hint also requires `pricesKnown`, so a failed Pricing settings read hides it.
  - Reason: settled in round 2 of the interview; the app must not claim anything about prices for a day it could not fully read.
- "No figure" means money figures (price, badge, line and sale totals); typed quantities stay visible.
  - Reason: quantities are what the seller entered, not something built from the failed reads.
- The failed-read state has no approved drawing; its Design capture is reported as "not compared".
  - Reason: the notice and its slot already exist in the form; any drawing that turns out to cover the state goes to the owner (Drawing as guide).

## Risks

Keying the loading look on `!pricesKnown` could leave Save disabled after a failed read if Save's lock reads the same condition. Test (d) guards against this.
Adding `pricesKnown` to the nothing-to-sell hint could break the existing hint tests if their fixtures don't answer the Pricing settings read. They must pass unedited.
The new walk state inherits NuevaVenta's offenders. A new finding must be fixed, never listed.

## Screens

The task touches the live New sale screen on the phone. Its screens come from the design stage.

## Slices

### new-sale-prices-known

#### Acceptance criteria

- With either read pending or failed, New sale shows no price, rule badge, line total or sale total, and never "<product> has no price for that date". `NO_RULES` is gone.
- A network or paused read failure shows the Offline notice once after the Note. Any other failure shows the generic error once. A later success removes it and shows the figures.
- With a failed read, Save reaches `POST /sales` (also with no Customer, and with Paid and no method). The price-independent checks still run.
- Vitest cases (a)–(e) pass in the form's test file. The existing hint, sales and navigation tests pass unedited.
- `new-sale/pricing-read-offline` is in `statesSales.ts` and in `states.test.ts`'s NuevaVenta list, and passes the mobile check with no offender list grown. CI is green on ci-ok.

#### Risks

- save-lock-keyed-on-prices-known
- hint-tests-depend-on-settings-read
- walk-state-inherits-nuevaventa-offenders
---
status: draft
---
## Goal

The Customer account (`GET /api/customers/{id}/account`) learns to read an Order's Deposit, which is a partial on-the-spot amount.

- A Deposit Sale shows at its full total.
- Its own Deposit row follows it on the same date and subtracts the amount.
- The API schema declares the new row kind and the `deposit` value of `how_paid`.

It serves sellers who will take Orders with a Deposit and the later GH-1083 parts that record and show them. Nothing records a Deposit yet, no screen reads the new row, and every existing Sale reads exactly as before.

## Acceptance criteria

- `HowPaid` is `paid` when the Sale has a method and an on-the-spot amount equal to its total, `deposit` when the method's amount is below the total, and otherwise `owing` or `none`, as before.
- In `account_of`, a Sale row adds its total minus a full on-the-spot amount: 0 for a Sale paid in full on the spot, the full total for a Deposit Sale.
- For a Deposit Sale, a frozen `DepositRow` is appended right after its Sale row (at i+1). It carries `kind` `deposit`, the Sale's date, `running_balance`, `standing`, `sale_id`, `amount`, `method` and `is_partial`, and it subtracts the amount.
- `DepositRow.is_partial` is true exactly when the `running_balance` after it is above 0.
- A `DepositRow` is never in `entries`, has no payment id, and `ledger_key` is unchanged.
- For any ledger with Deposits, the last `running_balance` equals sum(Sale totals) − sum(Deposit amounts) − sum(later Payments), and equals `settle().balance`.
- New `tests/payments/test_account_ledger_shape.py` holds the oracle in the file itself and uses fixed stdlib `random` seeds. It always runs four named ledgers:
  - a Deposit fully covered later;
  - a Payment dated before its Deposit's Sale;
  - two Sales with equal (date, `recorded_at`);
  - $0 Sales paid on the spot and owing.
- `test_account.py` and `builders.py` gain Deposit cases, and `test_account_deposit_out.py` uses no `typing.Any`.
- Every Sale whose on-the-spot amount equals its total reads exactly as before (rows, `how_paid`, running balances). The only exception is the ledger at `tests/payments/test_account.py:313`: its balances become [100, 70, 50], with its name and docstring updated. No other existing assertion changes.
- `SaleRefOut.how_paid` gains `deposit`, and a new `DepositAccountRowOut` (no `payment_id`) joins the account rows union.
- `tests/fixtures/openapi_snapshot.json` is regenerated from the same `create_app(...).openapi()` call `tests/test_static_spa.py` makes, written with `json.dumps(indent=2, sort_keys=True)` plus a trailing newline.
- The PR body has a line that starts with `Breaking-API:` at the very start of a line (no bullet, bold or backticks), plus the reachability facts:
  - `Sale._payment` writes only `amount=total`;
  - no use case re-prices a Sale;
  - `sql_payments.py` writes later Payments with a null `sale_id`.
- The `docs` job passes with that declaration, and CI reports `ci-ok`.
- No file under `web/**` (`contract.json` and `payments.ts` included), nor `method_usage.py`, `payments_ledger.py` or `sql_payments.py`, changes. Nothing under `docs/architecture/**` or `docs/api/**` is committed.

## Out of scope

- Recording a Deposit or an Order.
- Showing the Deposit row or a `deposit` chip on any screen.
- Any front-end type that reads the new row or value.
- Settlement and ledger changes (#1091).
- `last_paid_method` skipping Deposits.
- Moving Deposit and Order from "Planned in GH-1063" into the glossary proper.
- Changing the schema (for example `x-extensible-enum`) to avoid the oasdiff ERR.

## Decisions

- The Sale row adds its total minus a *full* on-the-spot amount, so a Deposit Sale adds its full total and its Deposit row subtracts the amount.
  - Reason: this is how the account shows the Sale at its full total followed by a Deposit row, as #1091's ADR and the planned glossary entry say. A Sale paid in full keeps adding 0, so existing Sales read the same.
- The `Breaking-API:` line must start a line of the PR body, with the reachability facts next to it. If it is added after CI has run, push a new commit or re-run the `docs` job.
  - Reason: the earlier run failed only because the body lacked this line. oasdiff always reports a new union member and a new enum value as breaking, and editing the PR body alone does not re-run CI.
- The ADR line "the account shows the Sale at its full total followed by a Deposit row" is added only if #1091's ADR left it out.
  - Reason: the request says so, and the ADR (20261125-an-on-the-spot-payment-may-be-partial-…) already records that shape, so a duplicate would split the source of truth.
- The glossary does not change in this task.
  - Reason: CONTEXT.md keeps Deposit and Order under "Planned in GH-1063" until the part that records a Deposit ships, and this part records nothing.

## Risks

The `docs` job fails again if the PR body lacks the `Breaking-API:` line at the start of a line, or if the line is added after CI ran and nothing re-triggers the job.
Changing the Sale row's contribution could shift running balances of existing ledgers. Criterion 3 and the unchanged existing suite guard this, with the one approved exception at `test_account.py:313`.

## Screens

none

## Slices

### account-deposit-row

#### Acceptance criteria

- `HowPaid` gains `deposit` (method with amount below the total), while `paid`, `owing` and `none` keep their meaning.
- A Deposit Sale's row adds its full total. Its frozen `DepositRow` follows at i+1 with the Sale's date, the amount, the method, `standing`, `sale_id` and `is_partial == (running_balance > 0)`. It subtracts the amount, is never in `entries`, and leaves `ledger_key` unchanged.
- `tests/payments/test_account_ledger_shape.py` (fixed stdlib `random` seeds, oracle in the file) passes, including the four named ledgers: a Deposit fully covered later, a Payment dated before its Deposit's Sale, two Sales with equal (date, `recorded_at`), and $0 Sales paid on the spot and owing.
- Existing Sales read exactly as before. Only `tests/payments/test_account.py:313` changes, to [100, 70, 50], with its name and docstring, and `test_account_deposit_out.py` has no `typing.Any`.
- `SaleRefOut.how_paid` includes `deposit`, `DepositAccountRowOut` (no `payment_id`) is in the account rows union, and the OpenAPI snapshot is regenerated as specified.
- The PR body carries a `Breaking-API:` line at the start of a line with the reachability facts, the `docs` job passes, and CI reports `ci-ok`.
- Nothing in `web/**`, `method_usage.py`, `payments_ledger.py`, `sql_payments.py`, `docs/architecture/**` or `docs/api/**` changes.

#### Risks

- missing-breaking-api-declaration
- existing-ledger-balance-drift

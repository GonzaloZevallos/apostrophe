---
status: draft
---
## Goal

`GET /sales/{id}` also answers `void_effect`: the On-the-spot payment that would be deleted with the Sale, and the Customer's Balance afterwards. It serves a seller about to Void a Sale who wants to confirm or back out without being surprised by who owes whom. This task delivers only the API answer. No screen reads it yet, so the seller benefits when the later Void confirmation task shows it.

## Acceptance criteria

- Reading a Sale always includes `void_effect`, with `on_the_spot` (`amount`, `method`) or null and `balance_after` (`balance`, `standing`) or null.
- The Sales list and the write answers do not carry `void_effect`.
- For a Customer who ends up owing, one at zero and one with a Credit left by a later Payment that had covered the Sale, `balance_after` equals the Balance and standing the Customer's Account answers after the Sale is really deleted.
- A real zero Balance is answered as 0 with `settled`, never as null.
- For a Sale paid in full on the spot, `balance_after` is answered and equals the unchanged Balance.
- `on_the_spot` gives the amount paid on the spot and its Payment method's name; a partial payment answers the partial amount, never the Sale's total.
- A Sale left owing answers `on_the_spot` null, even when later Payments covered it.
- A Sale without a customer answers `balance_after` null with no ledger read, and still announces its On-the-spot payment.
- A Sale whose payment facts cannot be reconciled answers both figures as null, whatever else applies.
- A Sale missing from the Customer's ledger whose payment facts are still reconcilable answers `balance_after` null.
- Reading a Sale with a Customer makes exactly one ledger read.
- Another Business's Sale answers 404 as today, with no ledger read.
- Amounts in `void_effect` use the same money type as the rest of the answer.
- `app/sales` does not import `app.payments`, and no code in `app/sales` or `web/` computes a Balance or tests its sign.
- The front type, both sale detail fixtures, the detail stub, the nullable contract and the OpenAPI snapshot include `void_effect`.
- No file under `docs/api/**` or `docs/architecture/generated/**`, nor `docs/architecture/decisiones.md`, is in the diff.
- The check `ci-ok` is green.

## Out of scope

- The Void confirmation, its wording and anything else a seller sees.
- Any change to how a Sale is deleted, and any new route.
- Saying how later Payments are reapplied to other Sales, beyond the resulting Balance.
- Any change to persisted data.

## Decisions

- The missing `docs/product/void-effect.md` is written with this approval, not by the build.
  - Reason: the request names it as the product definition, and it was absent from the worktree.
- `void_effect` depends on the payment facts, not on whether the Sale bill could be built.
  - Reason: the bill can be missing for an unrelated reason, and the payment and Balance would still be known.
- The answer describes the records as they are when the Sale is read, with no guarantee against later changes.
  - Reason: anything recorded before the seller confirms can change the result, and holding the records still is not part of this job.
- What sellers do today is recorded as an assumption.
  - Reason: it is inferred from how the product behaves, not observed, and a different answer would not change the scope.

## Risks

- A record added between reading the Sale and voiding it makes the announced Balance differ from the real one.
- The field has no reader until the Void confirmation task ships, so its value to the seller is not proven by this task alone.

## Screens

none

## Slices

### void-effect-in-sale-detail

#### Acceptance criteria

- `GET /sales/{id}` always answers `void_effect`, following the acceptance criteria above for every case.
- Unit tests cover each case of the effect with no infrastructure, including irreconcilable facts winning and a Sale missing from the ledger.
- Endpoint tests compare `balance_after` with the Customer's Account after a real deletion for the owing, zero, Credit and unchanged outcomes.
- Tests on the port confirm one ledger read for a Sale with a Customer, and none without one or for another Business's Sale.
- The check `ci-ok` is green.

#### Risks

- none
---
status: draft
---
## Goal

`POST /api/sales` accepts an optional `save_key`. A seller who retries a save (after a dropped connection, a lost answer or a double tap on Collect) gets back the same single Sale and the same answer as the first success. Sales, Stock, Profit and Customer Balances are never double-counted. This is the server contract only. Requests without a key behave exactly as today.

## Acceptance criteria

- Two POSTs with the same key and content leave one Sale and one Sale number, and both answer bodies are byte-equal with status 201.
- The same key with different content answers 409 `sale.key_already_used` and records nothing.
- A different line order or number spelling (10 against 10.00) replays instead of refusing.
- A refused request (an unknown product, owing with no customer) leaves no key row, and a corrected save with the same key records.
- POST, then DELETE the Sale, then POST with the same key answers 409 and records nothing.
- An invalid key (empty, spaces, 129 characters, non-ASCII) answers 422 `sale.save_key_invalid` and records nothing.
- The same key in two Businesses records independently, and no answer reveals the other Business.
- A replay after a day rollover with the movable clock returns the original body.
- A request with no key behaves exactly as before. `record_sale` keeps its signature and return type, and `import_port.py` and the existing tests do not change.
- A lost answer followed by a retry with the same key replays.
- The stored `first_answer` parses with `SaleOut.model_validate_json`.
- In a race on a file database, the request whose `hold` loses rolls back and replays the winner's body.
- A replay reads only the `sale_save_key` row and writes nothing.
- No log line or error detail carries the key, the fingerprint or the body.
- The `POST /api/sales` body in the isolation sweep in `tests/test_business_isolation.py` carries a `save_key`.
- The **Save key** entry in `CONTEXT.md` says that `POST /api/sales` takes the key.

## Out of scope

- Creating, holding or sending the key from the Sale in progress, and any on-screen wording for a replay or a 409.
- A replay marker, header or field.
- Expiring or releasing a used key.
- A Save key on any endpoint other than `POST /api/sales`.

## Decisions

- An invalid key is refused with 422 before any lookup, pricing or write.
  - Reason: the router builds `SaveKey` before calling the use case, and an invalid request must record nothing.
- A replay uses up no new Sale number. The Sale number is the one inside the stored first answer.
  - Reason: a replay writes nothing (invariant 7), and success criterion 1 asks for exactly one Sale number.
- The new 409 and 422 codes get no screen text in this part.
  - Reason: an API `detail` is an English diagnostic that is never shown, and the screen wording belongs to the later part.

## Risks

- Extracting `add_sale` could change the `ReferenceRefused` rollback or the `UnknownVariety` handling for requests without a key. The unchanged existing tests guard against this.
- The keyed branch must return the raw stored string. Re-serializing it would break byte-equality.
- In the race path, the rollback after `SaveKeyTaken` must discard the losing Sale before the second `find`.

## Screens

none

## Slices

### sales-save-key-endpoint

#### Acceptance criteria

- `add_sale` is extracted without a commit, and `record_sale` is `add_sale` plus commit, with its signature unchanged.
- `record_sale_once` runs: fingerprint, `find`, `add_sale`, `render_answer`, `hold` (on `SaveKeyTaken`: rollback, `find` again, replay or 409), then a single commit.
- `SaleIn` gains `save_key: str | None = None`. The router picks the keyed branch only when `save_key` is set, and that branch returns `Response(answer, 201, application/json)` for the first success and for a replay alike.
- `as_http` maps `SaveKeyAlreadyUsed` to 409 `sale.key_already_used` and `SaveKeyInvalid` to 422 `sale.save_key_invalid`, and each detail names only the rule.
- Every behaviour test listed in the Spec acceptance criteria passes through `TestClient` with `client` and `other_client`, the file-database race test included.
- The isolation sweep sends a `save_key`, and the **Save key** entry in `CONTEXT.md` is updated.

#### Risks

- add-sale-extraction-regression
- replay-byte-equality
- race-rollback-ordering

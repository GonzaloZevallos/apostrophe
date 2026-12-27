---
status: draft
---
## Goal

With a signed-in seller, the Operator gets one Error record when the front receives an answer it cannot handle, or when a bug is thrown inside a query or a mutation. The record has no personal data and says where the failure happened, so the Operator can get it fixed without depending on the seller to notice or describe it. A failure the API already recorded gets no second record, and the seller sees nothing new. This is part 2 of 2 of GH-1995.

## Acceptance criteria

- With a Session, an accepted answer whose body cannot be parsed sends one report of kind `UnreadableAnswer`.
- With a Session, a 5xx with no marker header and no known code sends one report of kind `ServerErrorNotFromApi`; a 5xx with the marker, or with a known code, sends none.
- With a Session, a 4xx other than 401 with no code or an unknown one sends one report of kind `UnknownRefusal`.
- With a Session, `RequestInvalid` sends one `UnknownRefusal` report on any method except GET, and none on a GET.
- A 401 with any body, any other known refusal, a connection lost at any point (a body that fails halfway included) and a cancellation (`CancelledError` included) send no report.
- With a Session, an error thrown inside a query or a mutation sends one report with the kind of what was thrown.
- One failure that reaches both the API client and a query cache sends one report in total.
- A refused answer whose body cannot be parsed is judged by its status, as an answer without a code, and is never reported as `SyntaxError` or `UnreadableAnswer`.
- Without a Session nothing is reported.
- Failures from functions in two different `api/*.ts` files report different caller frames, each with a frame of its own file, with one test case each for `send`, `getBlob` and `putBody`.
- A report carries only a kind from the closed list, a route template, the release and frames: no error text, request value, real id, Business or User.
- What a caller of the API client receives does not change, also when reporting fails, and a failed report causes no other.
- Every front report leaves through the one send path of `web/src/errorReports/report.ts`, and that file reads no binding at module load from a module that imports it, directly or indirectly.
- `FRONT_HEADER` is declared only in `web/src/api/frontHeader.ts`, which imports nothing, and it moves in its own first commit; `tests/test_front_header.py` points at that file and keeps the exactly-once assertion and the three refusal cases.
- No file under `web/e2e/` or `scripts/` imports `web/src/api/client.ts`, and `scripts/design/comparisons.mjs` loads under plain Node after the move and again after `client.ts` imports `report.ts`, with the result reported.
- A test checks that the marker name in `client.ts` equals `marker` in `web/src/api/errorReports.json`.
- `docs/product/error-records.md` has the table and the three new limits, and drops the "Planned in GH-1905" mark only for answers the front cannot handle, a failure counting once and a phone without signal.
- The "Front report" term in `CONTEXT.md` covers failures the front catches, and "Error records" in `docs/architecture/contenedores.md` names `reportAnswer`, the API client and the query caches with their files and symbols.
- No existing assertion is loosened, there is no `any` and no silenced check, generated docs are neither edited nor committed, and `ci-ok` is green.

## Out of scope

- The architecture test over every catch.
- Bugs in a screen's own code outside queries and mutations.
- New text, actions or screens for the seller.
- Changes to the endpoint, the report limit or the Operator's command.

## Decisions

- "One record" means one per failure that happened; a later repetition is another failure.
  - Reason: the Operator's count should say how often something fails, without counting twice a failure that passes through two places in the front.
- The definition states three limits: bugs in the own code of a save made without a mutation, unreadable rows in a list that still shows, and bugs a screen catches in its own code.
  - Reason: the Operator must not read an absence of records as an absence of errors.
- An answer the API client cannot handle is reported even when the save does not use a mutation.
  - Reason: the client judges every answer, so the limit covers only bugs thrown in that save's own code.
- `docs/product/error-records.md` and `CONTEXT.md` change although the request's "Done when" list does not name them.
  - Reason: step 6 of the request requires both, and without them the definition would contradict the behaviour.

## Risks

- Import cycle: `client.ts` and `queryClient.ts` will import `report.ts`, which already imports from both, so a binding read at load could crash the app or the plain Node script.
- Duplicate or noisy reports: a failure counted twice, or an expected one reported, would spend the report limit and hide real errors.
- Wrong place: frames captured after an `await` could name the wrong caller, so failures from different functions would be grouped together.
- Changed behaviour for callers: judging answers in the client touches every request the app makes.

## Screens

none

## Slices

### report-failures-the-front-catches

#### Acceptance criteria

- Every row of the request's table is tested both ways at `fetch`, and each sends exactly the reports the table gives.
- One failure that reaches both the API client and a query cache sends one report, and nothing is sent without a Session.
- Failures from different API functions carry different caller frames, and no report carries personal data or error text.
- Callers of the API client receive the same as before, also when reporting fails.
- `FRONT_HEADER` lives in `web/src/api/frontHeader.ts`, moved in its own first commit, and `scripts/design/comparisons.mjs` loads under plain Node at the end.
- `docs/product/error-records.md`, `CONTEXT.md` and `docs/architecture/contenedores.md` describe the delivered behaviour in Spanish.

#### Risks

- import-cycle
- duplicate-or-noisy-reports
- wrong-caller-frame
- changed-caller-behaviour
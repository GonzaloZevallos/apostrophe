---
status: draft
---
## Goal

When the database cannot take the Onboarding first-run stamp, `GET /first-run` also leaves one Error record. The Operator then has the failure stored with the other unexpected errors and can get its cause fixed without a seller having to notice it or reproduce it. Nothing the User sees changes.

## Acceptance criteria

- A `GET /first-run` whose stamp fails with `OperationalError` leaves exactly one Error record with exactly five fields: when, release, kind, place and route.
- That record's kind is `OperationalError` and its route is the request's full route template, `/first-run`, never empty and never a literal in production code.
- A healthy read leaves no record.
- Status, body and the existing log line are the same when recording works, when the recorder's store fails and when the port raises.
- An exception other than `OperationalError` propagates as today and is not recorded at this call site.
- No exception message, repr, traceback text, SQL, parameter or request value appears in the record or in any log line this change adds.
- No module under `app/onboarding/` imports `app.error_records`; Onboarding declares the port `UnexpectedFailures` and `create_app` wires it.
- The port and the route are read only when there is a failure to record, inside the suppress guard and outside the `except` block that caught the failure.
- `app/route_template.py` holds the one route lookup, used by both `api_failures.record_failure` and the first-run call site, and it imports nothing from `app.error_records`.
- The new tests are in `tests/onboarding/test_first_run_error_record.py`, and `tests/onboarding/test_first_run_http.py` and `tests/error_records/test_api_failures.py` pass unedited.
- `docs/product/error-records.md` lists the first-run stamp failure as delivered, says that a failure already caught in Onboarding keeps its answer when it cannot be recorded, and leaves every other planned item marked.
- `docs/architecture/componentes.md` and `docs/architecture/contenedores.md` describe the new port and call site, in Spanish, and no generated docs are committed.

## Out of scope

- The unreconciled Sale ("Payment can't be shown") and anything under `app/sales/`.
- Front-end errors.
- A command to list Error records, which is still planned in GH-1905.
- Any new screen, alert or visible text.
- A new ADR or glossary term.

## Decisions

- If the record cannot be written, none is left and nothing else reports it to the User.
  - Reason: recording must never make things worse for the person using the app.
- The count of these records means failed requests, not affected Businesses or Users.
  - Reason: a failed stamp stays due, so a later read tries again, and a record never identifies a Business or a User.
- In this part, "the Operator can see it" means the record is stored on the installation's machine.
  - Reason: the command that lists Error records does not exist yet.

## Risks

- Moving the route lookup could change how other API failures are recorded; the unedited `tests/error_records/test_api_failures.py` guards against it.
- A database that stays unable to write can leave one record per read; the fixed size cap on Error records limits the disk used, but older records may be dropped sooner.

## Screens

none

## Slices

### first-run-stamp-error-record

#### Acceptance criteria

- A failed first-run stamp leaves exactly one Error record with the five allowed fields, kind `OperationalError` and route `/first-run`, and a healthy read leaves none.
- `GET /first-run` keeps its status, body and log line whether recording works, its store fails or the port raises, and any other exception propagates as today.
- No exception message, SQL, parameter or request value reaches the record or a new log line.
- The route lookup is shared from `app/route_template.py`, Onboarding uses its own port, and the two existing test files pass unedited.
- The product and architecture docs describe the delivered behaviour in Spanish.

#### Risks

- none
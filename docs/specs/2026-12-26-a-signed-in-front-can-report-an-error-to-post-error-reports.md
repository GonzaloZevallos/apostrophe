---
status: draft
---
## Goal

Give the Operator's installation a safe way to receive front errors. A signed-in front can send a Front report to `POST /error-reports`, and it becomes one Error record with the kind of error, the screen and the front's release, with no personal data. The endpoint cannot be used to fill the disk or to store free text.

This delivers only the receiving side. No front code calls it until part 10 of the parent task, so nothing changes yet for sellers or for the Operator.

## Acceptance criteria

- A valid report sent with a Session, within the limits and with a working store, answers 204 with no body and leaves exactly one Error record with the report's kind, its route template, its own release (never the server's) and the place `unmapped`.
- A report without a Session answers 401 and leaves no record.
- A route outside the list is stored as empty and an invalid release as `unknown`; neither is stored as sent.
- All four report fields and all three frame fields are required; an empty list of frames is accepted and 11 frames are refused.
- A kind outside the list (`NetworkError` and `AbortError` included), a missing field, a value of the wrong type or broken JSON answers the existing 422 and leaves no record; invalid UTF-8 answers the existing 400 and leaves no record.
- Unknown fields in the body or in a frame are ignored: the report answers 204 and none of their content reaches the record or the log.
- At most 60 reports per Business in 10 minutes and 300 per hour for the installation are accepted; the rest answer 204 and are dropped, also under concurrent requests.
- One Business reaching its own limit does not stop another Business's report from being recorded.
- A report stops counting when it is exactly 10 minutes old for the Business limit or 1 hour old for the installation limit.
- Dropped and refused reports do not count toward a limit; an accepted one counts even if it could not be stored.
- When the store fails, the answer is still 204, with no other record and no new log line.
- No request body makes the endpoint answer 500, a lone surrogate in any field or key included, and no error answer repeats a key or value the client chose.
- No free text, marked sample data, frame value or Business id reaches an Error record or a log line.
- The example in `web/src/api/errorReports.json` has exactly the fields of the schema, and posting it answers 204 and leaves the expected record.
- In `docs/product/error-records.md`, the only Planned mark removed is the one on the rule that the endpoint requires a Session and has a limit.
- The **Front report** entry in `CONTEXT.md` no longer says that no route receives it.

## Out of scope

- Any front code that sends reports.
- Storing frames or mapping them to a place in the code.
- Any screen, message or action for the seller.
- Front errors before sign-in.
- Changes to how API failures are recorded or to how the Operator reads Error records.
- Committing `docs/api/**` or other generated documentation.

## Decisions

- An empty list of frames is a valid report.
  - Reason: an error without readable frames is still worth recording, and the existing `FrontReport` already accepts it.
- A lone surrogate in the route or release may end in 204 stored as empty or `unknown`, or in 422 with no record; a test pins the one observed.
  - Reason: both outcomes keep the value out of the records and avoid a 500, so the product has no preference.
- The Operator's command keeps its grouping, so front errors of one kind share one line until frames are mapped.
  - Reason: how the Operator reads Error records is outside this task, and a later part gives each error its place.
- The **Front report** glossary entry is corrected in this same change.
  - Reason: it says that no route receives the report, which this task makes false.

## Risks

- In a burst, the limit drops reports, so the count can be lower than the real one.
- The installation limit is shared, so several busy Businesses together can use it up for everyone for up to an hour.
- Until frames are mapped, the Operator learns the kind, screen and release of a front error but not its place in the code.

## Screens

none

## Slices

### front-error-report-endpoint

#### Acceptance criteria

- A signed-in valid report within the limits answers 204 and leaves one Error record with its own kind, route template and release and the place `unmapped`.
- Without a Session the endpoint answers 401 and leaves no record.
- Reports above 60 per 10 minutes per Business or 300 per hour for the installation answer 204 and are dropped, and both limits reopen as time passes.
- An invalid report gets the existing 422 or 400, leaves no record and does not count toward a limit.
- A failed store still answers 204 and creates no other record or log line, and no body produces a 500.
- No free text, marked sample data, frame value or Business id reaches a record or a log line, and no error answer repeats what the client chose.
- The product definition and the **Front report** glossary entry describe the endpoint as existing and the front as not sending reports yet.

#### Risks

- none
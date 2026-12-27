---
status: draft
---
## Goal

Give the Operator one terminal command, `scripts/list-errors.sh`, that lists the unexpected errors already recorded on the installation's computer: which ones, where, how many times and since when. With it, the Operator can get an error fixed without depending on a seller remembering or reproducing it. The command prints what the existing use case and reader already decide, and changes nothing in the records.

## Acceptance criteria

- `scripts/list-errors.sh` is executable, loads `.env` and passes its arguments unchanged to `app.error_records.adapters.cli`.
- With recorded errors, stdout shows `operator.errors.since` and then one `operator.errors.group_line` per group of the same kind and place, most recently seen first, with exit 0.
- When some records could not be read, `operator.errors.partial` comes before that list, with exit 0.
- With no errors, stdout shows only `operator.errors.none`, with exit 0.
- With only damaged lines and no errors, stdout shows only `operator.errors.partial_empty`, with exit 0.
- When the records cannot be read, including a missing or unconfigured directory, stderr shows only `operator.errors.unreadable`, with exit 1.
- An unexpected failure before anything is written gives `operator.errors.unreadable` on stderr, or `refused: <ClassName>` if that text cannot be rendered, with exit 1.
- Refused settings, or a failure to write stdout other than a closed pipe, give `refused: <ClassName>` on stderr with exit 1; a write failure is never reported as `operator.errors.unreadable`.
- A closed pipe on stdout keeps the outcome's own exit code and leaves stderr empty; a failed write to stderr is silent and keeps exit 1.
- `--help` prints the description on stdout with exit 0, and a usage error goes to stderr with exit 2, both also when settings are refused.
- An unknown start of the records shows `unknown`, an empty route shows `none`, and a stored release of `unknown` is printed as it is.
- Times are printed as `YYYY-MM-DD HH:MM` in Argentina time.
- No content of a damaged line, exception message or traceback reaches stdout or stderr; at most, an exception's class name does.
- A run leaves the records unchanged and does not create a missing records directory.
- The text of `operator.errors.help` is "list recorded errors, grouped by kind and place".
- The text of `operator.errors.since` is "Records go back to {oldest}. An error may have first happened before that. Times are in Argentina time."
- The text of `operator.errors.group_line` is "{kind} at {place} · times: {count} · first {first_seen} · last {last_seen} · release {release} · route {route}".
- The text of `operator.errors.no_route` is "none" and the text of `operator.errors.unknown_value` is "unknown".
- The text of `operator.errors.none` is "No errors recorded since {since}. Times are in Argentina time."
- The text of `operator.errors.unreadable` is "Could not read the error records. This does not mean there were no errors."
- The text of `operator.errors.partial` is "Some records could not be read, so the list and counts are incomplete."
- The text of `operator.errors.partial_empty` is "Some records could not be read. The rest hold no errors."
- The nine texts are in `en.baseline.json` and in the `.po` and `.mo` catalogs of `en` and `en-XA`, and the operator copy tests cover them.
- `README.md` and `README.es.md` list the command and warn that a successful run does not mean there are no errors.
- In `docs/product/error-records.md`, only the "Planned in GH-1905" mark under "Qué ve el Operator" is removed.
- The checks declared in `.agentic/stack.yaml` pass and `ci-ok` is green.

## Out of scope

- Front-end errors, which are still planned in GH-1905.
- A screen for viewing errors, notifications, and marking errors as fixed.
- Changes to the use case `list_errors` or to `FileErrorRecordsReader`.
- The hand-written files under `docs/architecture/`, which belong to part 2 of GH-2088.
- Glossary or ADR changes, and edits to generated docs.
- The exit code 120 that a usage error can give when stderr is closed; the accounts command has the same limit.

## Decisions

- The only person served is the Operator, at the terminal, so the task touches copy but not UI.
  - Reason: no app screen changes, and the Product language covers the output of the Operator's scripts.
- The baseline is stated without figures.
  - Reason: there is no data on how often the Operator looks for an error by hand or how long it takes.
- Seeing each group's release is a secondary job of this command.
  - Reason: it lets the Operator relate an error to a version, a job the capability already has.
- Metrics 1 and 2 of the capability keep their planned mark.
  - Reason: they also cover front-end errors, which this task does not deliver.

## Risks

- Personal data could leak through a damaged line or an exception message; tests with marked sample data cover both streams.
- The Operator could read exit 0 as "no errors"; the output and both READMEs say otherwise.
- Rotation discards old records, so "first seen" may not be the first time an error happened; the output says so.

## Screens

none

## Slices

### list-errors-command

#### Acceptance criteria

- `scripts/list-errors.sh` prints each outcome with the exact text, stream and exit code set in this Spec.
- The command reads only, and nothing from a damaged line or an exception message reaches its output.
- The nine texts ship in all four catalog files, and the operator copy tests cover them.
- Both READMEs and `docs/product/error-records.md` are updated as this Spec says.

#### Risks

- none
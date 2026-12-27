---
status: draft
---
## Goal

Give the Operator a clear verdict on whether a restored copy of the installation's database can be recovered, so they can trust it, get another copy, or fix their machine and run the drill again. This changes the readings, the report, the warning and the failure lines of `python scripts/drill.py <restored-copy.db> <scratch-path.db>`. The command keeps its arguments and its refusal of the live database, is run only by hand, and nothing appears in the app.

## Acceptance criteria

- A sound copy prints on stdout, in English, `integrity: ok`, then `row counts:` with one indented `table: count` line per table in alphabetical order, then `latest change:`. It writes nothing to stderr and exits 0.
- An unsound copy shows `integrity: not sound`, never SQLite's text, plus the other readings that succeeded.
- An unsound file, a truncated copy, a file that is not a database, a latest change that is not a date and text that is not UTF-8 each end with `check failed: the copy is damaged or cannot be read.` as the last line, on stderr, and exit 1.
- A reading that failed shows no label and no value, and never 0 or `none recorded`.
- A machine problem in the copy or the readings (FULL, CANTOPEN, READONLY, IOERR other than a short read, or `MemoryError`) prints no report, only `drill could not run on this machine: this says nothing about the copy.` on stderr, and exits 1, even if another reading had found damage.
- Any other `Exception` outside the live-database refusal, printing included, ends with that same "could not run" line and exit status 1, never a traceback.
- Each reading catches only `sqlite3.Error`, `ValueError` and `TypeError`.
- The latest change is shown in UTC with `+00:00`, to the second; a stored time without an offset is read as UTC and one with an offset is converted.
- `latest change: none recorded` appears only when the copy was read and has no record.
- When the latest change is strictly more than 2 days old, the next line is `warning: the latest recorded change is more than 2 days old. This measures the last recorded change, not the age of the copy.` A recent change or no record shows no warning, and the warning never changes the exit status.
- Every printed table name goes through one helper that prints it as is when it is printable ASCII and as `ascii(name)` otherwise, so a name cannot add or forge a line.
- A sound copy with a table name that contains a double quote is not reported as damaged.
- A sound database with no tables shows `row counts:` with no lines under it and `latest change: none recorded`, and exits 0.
- Using the live database as the scratch path is refused as today, with neither failure line, and the live database is never written.
- Apart from that refusal, no output contains exception text, a configured URL, row data or a secret.
- `tests/deploy/test_drill.py` provokes FULL, READONLY, CANTOPEN and a truncated copy from real databases, never with a hand-built exception.
- IOERR and out of memory get one honest attempt each, and the delivery says so if either is untested.
- `row_counts` and `compare_counts` keep their signatures and stay importable with `--no-project`, without `pyrage`; `scripts/drill.py` does not import `app`.
- `deploy/README.md` section 6 describes the new report and verdict, says that exit status 0 with no failure line means the check passed and that no table lines means there is nothing to recover, and keeps its commands unchanged.
- `docs/product/restore-drill.md` describes the same behaviour in Spanish, only as this task leaves it.
- `ci-ok` is green and nothing silences `mypy` or `ruff`.

## Out of scope

- Replacing the command, or changing its arguments or its refusal of the live database.
- Signal handling and usage-error messages, which belong to later parts of GH-2014.
- Comparing row counts with those of a Sealed copy.
- Parsing SQLite's text.
- Editing `scripts/backup_copy.py`, any ADR or generated documents.

## Decisions

- The refusal of the live database keeps its traceback and file path, as the only exception to the rule about printed text.
  - Reason: the request says the refusal keeps working as today, and a later part replaces the command.
- A sound database with no tables passes.
  - Reason: it is neither unsound nor unreadable, and the documents tell the Operator that there is nothing to recover in it.
- A passing run prints no verdict line.
  - Reason: exit status 0 with no failure line already says it, and the request defines lines only for failures.
- The report layout, the warning and both failure lines have the exact wording given in the acceptance criteria.
  - Reason: the request left the wording open, and each failure line has to point to a different next step.
- When a copy is damaged, the readings that succeeded are still printed.
  - Reason: they are valid and help the Operator, while the last line gives the verdict.
- A machine problem wins over damage found in the same run.
  - Reason: readings taken on a failing machine cannot be trusted as a verdict on the copy.
- A failure while working out which database is live also gets the "could not run" line.
  - Reason: only the refusal may end in a traceback because of an `Exception`.
- A stored time that carries an offset is converted to UTC.
  - Reason: relabelling it would show a wrong time and could misplace the warning.
- `docs/product/restore-drill.md` is part of the diff.
  - Reason: the request's "Documents" section requires it, although its "Done when" line leaves it out.

## Risks

- A disk read error that `PRAGMA integrity_check` returns as a text row may show as `not sound`.
- IOERR and out of memory may prove impossible to provoke in tests and would then ship untested.
- The drill does not judge whether the copy holds the expected data, so an Operator who does not compare the row counts could trust an incomplete copy.
- A mistyped source path gets the "could not run on this machine" line, which does not name the path as the cause.

## Screens

none

## Slices

### honest-drill-report

#### Acceptance criteria

- A sound copy prints the full report and exits 0 with nothing on stderr.
- A damaged or unreadable copy prints only the readings that succeeded, then the "check failed" line, and exits 1.
- A machine problem in the copy or the readings prints only the "could not run" line and exits 1.
- The recency warning is in English, appears only for a change more than 2 days old and never changes the result.
- No output carries exception text apart from the live-database refusal, and no table name can forge a line.
- `deploy/README.md` section 6 and `docs/product/restore-drill.md` describe the delivered behaviour.

#### Risks

- none

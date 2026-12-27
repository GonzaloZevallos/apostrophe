---
status: draft
---
## Goal

The Operator runs the Restore drill by hand to learn whether a Sealed copy can be recovered. The drill decrypts every Business's data into a temporary directory of its own. This task makes a drill that is stopped with Ctrl+C, a closed terminal or an ordinary `kill` remove that directory and end as a run that did not pass. It also makes a drill that cannot write its output end properly. No Business's data then stays decrypted without the Operator knowing, and an unfinished run is never taken for a pass. Nothing in the app changes.

## Acceptance criteria

- On SIGTERM, SIGHUP or SIGINT, while the drill is catching them, the `apostrophe-drill-*` directory is removed, the last line on stderr is exactly `drill interrupted: this run gives no verdict on the copy.` and the exit status is `128 + signal`, even if the report was already printed.
- If the removal also fails, only the existing `decrypted data may remain: …` line is printed as the failure line, and the status stays `128 + signal`.
- An interruption wins over the line `drill could not run on this machine: this says nothing about the copy.`
- A run whose report cannot be written in full (stdout closed, a full device, a pipe closed early) gives the `drill could not run on this machine: …` line and status 1, unless an interruption or a failed removal takes precedence.
- When a failure line cannot be written to stderr, the status is still 1 or `128 + signal`, never 0 or 120.
- Nothing the drill prints carries exception text, a path, a URL, row data or a secret, including when two signals arrive together or one arrives inside a finalizer.
- The signal handler records the signal number before it raises, the status and the interrupted line follow that record, and the exception it raises derives from `BaseException` and not from `Exception`.
- No reading in `scripts/drill.py` catches `Exception` or `BaseException`. Each catches only `sqlite3.Error`, `ValueError` and `TypeError`, and re-raises FULL, CANTOPEN, READONLY and IOERR, except `SQLITE_IOERR_SHORT_READ`.
- A usage error still prints no argument value that was typed, and table names are still printed only through the helper that escapes them.
- The previous signal handlers and `sys.unraisablehook` are back after `main` returns.
- Runs that are not interrupted and can write their output keep today's output, failure line and status.
- Every test in the request's list is in `tests/deploy/test_drill.py` and passes.
- `deploy/README.md` section 6, `docs/product/restore-drill.md` and the **Restore drill** entry of `CONTEXT.md` agree on what an interrupted run does, quote its line, give its exit status, and say what can still leave the directory behind and where to look, without saying "only".
- `scripts/drill.py` is the only production code changed, nothing silences `mypy` or `ruff`, and `ci-ok` is green.

## Out of scope

- Catching any signal other than SIGTERM, SIGHUP and SIGINT.
- Cleaning up after a SIGKILL, a power cut or `Ctrl+\`.
- A signal before the first handler is installed or after the handlers are restored, which gets Python's normal behaviour.
- Making a Sealed copy, or running the drill automatically.
- Any change to `scripts/backup_copy.py`, an ADR or a generated document.

## Decisions

- The interrupted line is exactly `drill interrupted: this run gives no verdict on the copy.`
  - Reason: the request gave no words. This says what the run is worth, and it claims no removal because a signal can arrive before the directory exists.
- A run that ends with the interrupted line gives no verdict, good or bad, even with a report above it, and the Operator runs the drill again.
  - Reason: a signal can arrive after the report is printed, so the last line and the exit status have to decide.
- The documents say that a forced end or a failed removal can still leave the directory, and never say "only".
  - Reason: other signals, such as the one `Ctrl+\` sends, also end the drill and leave decrypted data, and a false "only" would tell the Operator not to look. This replaces the request's wording.
- The product definition and the glossary entry change too, beyond the three files in the request's "Done when".
  - Reason: neither says this today, and the definition states that an interrupted run can leave data behind with no line.
- A signal that arrives once the drill is ignoring signals, with the report fully written, does not turn a finished run into an interrupted one.
  - Reason: by then the check is complete and the directory has been dealt with, so its result stands.

## Risks

- Signal timing: a signal in a gap between creating the directory and covering its removal would leave every Business's data decrypted. The request's order of steps and its tests cover the known gaps.
- A changed signal disposition: the drill catches SIGHUP even when it was started with that signal ignored, for example under `nohup`, so closing the terminal then interrupts it. It still cleans up and gives no false pass.
- Dependency: this part is blocked by #2042.

## Screens

none

## Slices

### restore-drill-interruption

#### Acceptance criteria

- A drill stopped by SIGTERM, SIGHUP or SIGINT while it is catching them removes its directory, or says that decrypted data may remain, and exits with `128 + signal`.
- A drill that cannot write its full report never exits 0, and one that cannot write its failure line keeps its non-zero status.
- No such run prints exception text, a path, a URL, row data or a secret.
- The request's tests pass in `tests/deploy/test_drill.py`, with the interrupted line checked against its exact text.
- `deploy/README.md` section 6, `docs/product/restore-drill.md` and the **Restore drill** glossary entry agree with the behaviour.

#### Risks

- signal-timing
- decrypted-data-left-on-disk

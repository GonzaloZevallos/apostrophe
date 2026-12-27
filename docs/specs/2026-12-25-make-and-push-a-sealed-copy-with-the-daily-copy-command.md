---
status: draft
---
## Goal

Give the Operator one command, `python -m scripts.daily_copy` with no arguments, that makes a Sealed copy of the live database and pushes it to the private backups repository. If the machine or the database is lost, every Business can be restored, losing at most what was recorded since that run. Today no command makes or pushes a copy. No User sees any of this, and nothing schedules the command yet.

## Acceptance criteria

- A successful run adds one encrypted copy to the repository, leaves no unencrypted file, leaves the source database unchanged, prints one stdout line with the database's full path and the new copy's name, and exits 0.
- The Restore drill passes on the pushed copy, and `--check` run right after a successful run passes.
- Exit 0 and the success line appear only when the repository confirmed the push and the temporary directory is confirmed gone.
- A damaged copy, a missing or empty database, a non-SQLite address, an encryption failure, a file over the size limit and a failed push each print one line, exit 1, delete nothing from the repository and leave no unencrypted file.
- An empty database with an unreachable repository fails at once with the line of the first step, and no database is ever created.
- A database lock released before the ten-minute deadline is waited for.
- A push is retried only with the same sealed file and the same name, and a failed push says it was not confirmed, never that no copy was made.
- SIGINT, SIGTERM and SIGHUP each remove the temporary directory, print the interruption line naming the step, and exit with 128 plus the signal number; no step starts after a signal is recorded.
- A temporary directory that cannot be confirmed gone gives its own line, which names the prefix and says to delete the data by hand, and never exit 0.
- If the success line cannot be written, the run exits 1 and says the copy was pushed.
- No line carries exception text, subprocess output, the configured address, business data or a secret, and the database path appears only in the success line.
- The live database is opened only read-only, and every unencrypted file is created inside a 0700 directory.
- `--check` is optional, behaves as before, opens no database and never loads the encryption library.
- `docs/architecture/contexto.md` and `docs/architecture/contenedores.md` show the new flow, no longer say that nothing calls `snapshot` and `seal`, and say that no copy is scheduled, that installing the schedule is the owner's step and that expired copies are not deleted yet.
- `mypy --strict` and `ruff` pass with nothing silenced, and `ci-ok` is green.

## Out of scope

- Deleting expired copies, and the flow diagram in `docs/architecture/flujos-clave.md`; both belong to the next part.
- Installing a schedule, which is the owner's step.
- Changes in the builder's diff to `deploy/README.md`, `docs/product/`, `CONTEXT.md`, `scripts/drill.py`, `scripts/newest_backup.py`, `scripts/backup_repository.py` or generated docs.

## Decisions

- When several outcomes overlap, one line is printed, in this order: directory not confirmed gone, interruption, copy pushed but success line not written, step failure.
  - Reason: unencrypted data left on disk is the most urgent thing to know, and the Restore drill already ranks its lines this way.
- If stderr cannot be written, the line is lost and the exit code stands.
  - Reason: `--check` and the Restore drill already behave this way, and the exit code is enough for an unattended run.
- The product definitions and glossary are updated by the approval of this task, not by the builder.
  - Reason: the request keeps those files out of the diff, but they would otherwise say that no command makes copies.
- The fixed lines are in English and their exact wording is settled in the technical design.
  - Reason: the Operator's script output follows the Product language, and the request already fixes what each line must and must not say.

## Risks

Expired copies accumulate until the next part lands; nothing is lost by that.
A forced kill or a power cut can leave unencrypted data in the temporary directory without a warning, the same limit the Restore drill has.
Until the owner installs a schedule, the data is only as protected as the last time the Operator ran the command.
This part is blocked by #2098.

## Screens

none

## Slices

### make-and-push-sealed-copy

#### Acceptance criteria

- `python -m scripts.daily_copy` with no arguments makes a Sealed copy of the live database, pushes it, confirms its temporary directory is gone and only then reports success with exit 0.
- The Restore drill passes on the pushed copy, and the source database is unchanged.
- Every failure and interruption gives one fixed line and a non-zero exit code, leaves no unencrypted file without saying so, and deletes nothing from the repository.
- `--check` behaves as before.
- The two architecture documents describe the new flow and what is still missing.

#### Risks

- none
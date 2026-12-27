---
status: draft
---
## Goal

Give the Operator one command, `python -m scripts.daily_copy --check`, that says whether the newest copy in the private backups repository is recent enough. They run it on a routine look or before something risky such as a deploy, so they find out that copies have stopped before they need one. It only answers that question: it makes no copy, changes nothing in the repository and shows nothing in the app.

## Acceptance criteria

- A fresh copy passes, and so does one exactly 26 hours old: one stdout line with the copy's name and when it was taken, with the time zone, and exit 0.
- A copy one second older than 26 hours fails with the fixed "too old" line on stderr and exit 1.
- An empty repository, or one with no copy dated up to now, gives the fixed "no copy" line on stderr and exit 1.
- An unreachable repository and a malformed listing each give the fixed "not reached" line on stderr and exit 1.
- A copy skipped as dated in the future neither makes the check pass nor fail, and is not named.
- A repository that appears before the ten-minute deadline is waited for; with a past deadline, exactly one attempt is made.
- A result line that cannot be written exits 1 with a fixed line of its own.
- SIGINT, SIGTERM and SIGHUP each give a fixed line with no verdict and exit 128 plus the signal number, and no step starts after the signal is recorded.
- Wrong arguments, including none, print the usage and one fixed line, repeat nothing typed, do nothing and exit 2; `--help` does nothing and exits 0.
- After a check the remote is unchanged, `pyrage` was not loaded, no database was opened and no copy was created.
- No message carries exception text, subprocess output, a URL, a key path, business data or a secret, and none suggests that a copy can be restored.
- `scripts/daily_copy.py` starts no subprocess, makes every git call through `BackupRepository`, imports no private name, and its interruption exception derives from `BaseException`, never `Exception`.
- `docs/architecture/contenedores.md` shows the backups repository as an external system the Operator's commands read and names `scripts/daily_copy.py` `main`; `docs/architecture/contexto.md` says the Operator can check the newest copy with this command.
- Both documents are in Rioplatense Spanish, cite only symbols that exist, and still say that no copy is scheduled and that nothing calls `snapshot` and `seal`.
- `mypy --strict` and `ruff` pass with nothing silenced, and `ci-ok` is green.

## Out of scope

- Making, uploading, repairing, deleting or scheduling a copy.
- A temporary directory, step names and the flow diagram, which belong to later parts.
- Checking that a copy can be restored, which stays with the Restore drill.
- Build changes to `deploy/README.md`, `docs/product/`, `CONTEXT.md`, `scripts/drill.py`, `scripts/newest_backup.py`, `scripts/backup_repository.py` or generated docs.

## Decisions

- The ten minutes limit when a new attempt may start; an attempt already running finishes within its own git timeouts.
  - Reason: the request sets a deadline for retries and a timeout per git call, not a hard cut of the whole run.
- Every listing that does not complete is treated the same, a rejected key included: it is retried and gives the "not reached" line, which claims no cause.
  - Reason: `BackupRepository` gives a single `Unreachable` answer, and changing it is out of scope.
- A copy dated up to 5 minutes ahead counts as dated up to now and passes.
  - Reason: the existing newest-copy rule already tolerates that clock difference, and the check must not define its own.
- The product definition of the daily copy gains `--check` with this approval, outside the build.
  - Reason: the request says the file already describes the finished command, but it did not mention it.

## Risks

- Until a later part makes copies, a real run will normally report no copy or one that is too old. That is a correct answer, but it could be read as a defect.
- A permanent problem, such as a rejected key, takes about ten minutes to be reported because it looks the same as a network failure.
- The signal mechanism is copied from `scripts/drill.py`, so a later fix to one does not reach the other.

## Screens

none

## Slices

### daily-copy-check

#### Acceptance criteria

- `python -m scripts.daily_copy --check` passes for a copy up to 26 hours old, inclusive, and gives a different fixed line for too old, no copy and not reached.
- Interrupted runs, unwritable results and wrong arguments each give their own fixed line and exit code, and none can be mistaken for a pass.
- A check leaves the remote unchanged, opens no database, creates no copy and does not load `pyrage`.
- `tests/deploy/test_daily_copy.py` covers these cases through `main`, using only a bare repository under `tmp_path`.
- `docs/architecture/contenedores.md` and `docs/architecture/contexto.md` describe the command and keep the statements about scheduling, `snapshot` and `seal`.

#### Risks

- none
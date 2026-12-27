---
status: draft
---
## Goal

A run of `python -m scripts.daily_copy` also deletes the copies more than 30 days old from the private backups repository, once the new Sealed copy is confirmed there. The architecture documents describe the daily copy and its check. This is for the Operator, who can still restore every Business from a recent copy, does not let old customer data pile up outside the machine, and can tell what a run or a check does without reading the code. No app screen changes.

## Acceptance criteria

- A successful run removes every copy more than 30 days old, keeps one exactly 30 days old and always keeps the newest.
- The expired names come only from `newest_backup.expired`, given the same clock reading that names the new copy, and are deleted in one atomic push that is never forced.
- A failed deletion, a failed second listing and a malformed second listing each keep the new copy and end with one fixed line, exit 1 and no success line, after a single attempt.
- The second listing and the deletion each allow 60 seconds per git call, outside the ten-minute deadline.
- A failed push deletes nothing, even with expired copies present, and neither does a signal recorded before the deletion step starts.
- A signal during the deletion step removes the temporary directory, prints that step's interruption line and exits with 128 plus the signal's number.
- Neither new line says or suggests that no copy was made, claims that nothing was deleted, or carries exception text, git output, a URL, business data or a secret.
- The success line is unchanged and gives no count of deleted copies, and `--check` behaves as before and deletes nothing.
- The docstring of `scripts/daily_copy.py` and the `--help` description say that a run also deletes the expired copies.
- `docs/architecture/flujos-clave.md` has a section on the daily copy and its check, with Mermaid sequence diagrams that use `autonumber`, a Fuentes table with one row per arrow (return arrows included), and an introduction that counts and lists six flows.
- `docs/architecture/README.md` lists all six flows in its `flujos-clave.md` entry.
- `docs/architecture/contenedores.md` and `docs/architecture/contexto.md` no longer say that expired copies are not deleted, and still say that no copy is scheduled and that installing the schedule is the owner's step.
- The new tests are in `tests/deploy/test_daily_copy.py`, push only to a bare repository under `tmp_path` and encrypt only for a throwaway identity generated at run time.
- `mypy --strict` and `ruff` pass with nothing silenced, and `ci-ok` is green.

## Out of scope

- Scheduling the copy, the real backups repository and the owner's deploy key.
- Changes by the implementation to `deploy/README.md`, `docs/product/`, `CONTEXT.md`, `scripts/drill.py`, `scripts/newest_backup.py`, `scripts/backup_repository.py` or generated docs.
- Extracting the signal and cleanup shell shared by `scripts/drill.py` and `scripts/daily_copy.py`, which is reported as a finding.
- Protecting the copies from a clock more than 30 days ahead, which is reported as a finding that needs an owner decision.
- Correcting the docstring of `scripts/newest_backup.py` that mentions a removed backup workflow, which is reported as a finding.

## Decisions

- Keeping a good copy wins over cleanup if the two ever conflict.
  - Reason: The Operator's first job is to restore every Business; removing old copies is secondary.
- "Deleted" means that the backups repository no longer offers the copy, with no promise of physical erasure.
  - Reason: The command cannot confirm what the hosting provider keeps after a branch is deleted.
- The failure and interruption lines of the deletion step never claim that nothing was deleted.
  - Reason: A deletion that git did not confirm may still have reached the repository.
- The command's docstring and `--help` say that a run deletes expired copies.
  - Reason: The docstring would otherwise be false, and the Operator should know about a deletion before running the command.
- The PM updates `docs/product/daily-copy.md` with this approval, and the implementation does not touch it.
  - Reason: The request forbids the change from editing `docs/product/`, and its statement that expired copies accumulate stops being true.

## Risks

- The first successful run against the real repository deletes every earlier-format copy more than 30 days old, and this is not meant to be undone. Anyone who wants to keep one must save it beforehand.
- With the Operator's clock more than 30 days ahead, a successful run deletes every real copy and keeps only the new one. This should be decided before the first run against the real repository, by hand or scheduled.
- A run can end later than it does today, because the deletion step is outside the ten-minute deadline.

## Screens

none

## Slices

### delete-expired-copies

#### Acceptance criteria

- After a confirmed push, a run deletes exactly the copies the 30-day rule counts as expired, all or none, and always keeps the newest.
- A failed or interrupted deletion step keeps the new copy, prints that step's one fixed line and no success line, and exits with 1 or with 128 plus the signal's number.
- Without a confirmed push, nothing is deleted.
- The four architecture documents, the module docstring and `--help` describe the command as it behaves after the change.

#### Risks

- data-loss

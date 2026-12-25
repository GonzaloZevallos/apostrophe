---
status: draft
---
## Goal

The Operator runs the Restore drill by hand to know whether an already decrypted copy of the installation's database can be recovered. This task makes the drill take only the copy's path, check it in a temporary directory of its own and remove that directory before printing. The Operator gets the same verdict as today without a second decrypted copy, holding every Business's Customer data, being left behind. If data may remain, the drill says so. Nothing appears in the app.

## Acceptance criteria

- `python -m scripts.drill <copy.db>`, run from the repository root, checks the copy in a new `apostrophe-drill-*` directory with permissions 0700 and removes it before printing anything.
- A sound copy prints the report and exits 0. What passes does not change: integrity `ok` and no failed reading, and a copy with no tables still passes.
- A damaged or unreadable copy prints the readings that succeeded, then `check failed: the copy is damaged or cannot be read.` on stderr, and exits 1.
- When the work cannot run, a failed `mkdtemp` or a mistyped path included, there is no report, the line is `drill could not run on this machine: this says nothing about the copy.` and the exit status is 1. The same line and status apply when the report cannot be written.
- When a created directory is not confirmed gone, the report is still printed if there is one. The last line is `decrypted data may remain: the temporary directory could not be removed. Delete the apostrophe-drill-* directory by hand.`, it replaces any other failure line, and the exit status is 1.
- Wrong usage, the old two-path form included, prints the usage and `error: wrong arguments; nothing was opened.` on stderr, repeats nothing typed, exits 2, and opens and creates nothing.
- `-h` and `--help` print the standard help with a short fixed description on stdout, exit 0, and open and create nothing.
- With stderr closed or on `/dev/full`, a failing copy exits 1 with exactly the report on stdout, and wrong usage exits 2 with stdout empty.
- Nothing printed carries exception text, a path, a URL, row data or a secret, and table names are printed only through `printable_name`.
- `restore_and_check`, `RestoreTargetIsTheLiveDatabase`, the target argument, `REPO_ROOT` and `DEFAULT_DOTENV_PATH` are gone from `scripts/drill.py`, and the drill no longer reads the configured database URL. The functions the request keeps are still there, and their docstrings do not mention the refusal.
- `tests/deploy/test_drill.py` covers the cases the request lists and asserts an empty temporary root after every case, except the ones that block the removal on purpose, which clean up what they leave.
- `deploy/README.md` section 6 gives the new command, also in the clone block, the third failure line and what to do about it, and where an interrupted run can leave decrypted data. It no longer mentions the scratch path or the refusal. The Turso block and section 7 are unchanged.
- `docs/architecture/contenedores.md`, `docs/architecture/contexto.md`, `docs/product/restore-drill.md` and the Restore drill entry in `CONTEXT.md` describe the new behaviour in Spanish. None says that the drill opens a Sealed copy.
- `ci-ok` is green, and the diff leaves `scripts/backup_copy.py`, ADR-0016, ADR-0017 and generated documents untouched.

## Out of scope

- Opening a Sealed copy, which is part 2 of GH-2019, and comparing with its recorded counts.
- Signal handling.
- Detecting or warning about a `-wal` or `-journal` file beside the copy.
- Changing, removing or giving advice on the copy the Operator passes in.
- Any change to `scripts/backup_copy.py`.
- Editing ADR-0016 or ADR-0017. That they describe the old drill is recorded as an outside finding.

## Decisions

- A run that ends in the "decrypted data may remain" line has not passed and gives no verdict on the copy. The documents say to delete the directory first, then fix what blocked the removal, then run the drill again.
  - Reason: that line replaces the one that would say the copy is bad, so the report above it cannot be trusted alone, and the decrypted data is the urgent part.
- A `-wal` or `-journal` beside the copy is documented as a known limit in `docs/product/restore-drill.md` only, with no detection or warning.
  - Reason: the drill judges only the file it is given, and detecting those files is scope the request does not ask for.
- `-h` and `--help` keep the standard help, with no special handling for closed streams.
  - Reason: the request asks for a short fixed description, which is only of use if help exists.
- `docs/product/restore-drill.md` and `CONTEXT.md` ship in this task although "Done when" does not list them.
  - Reason: the request's "Documents" section asks for both, and otherwise the definition would describe a command that no longer exists.
- The tests that block the removal on purpose are exempt from the empty temporary root check and clean up after themselves.
  - Reason: their purpose is to leave something behind, so the check cannot hold there.

## Risks

An interrupted drill, a SIGKILL or a power cut can leave the directory with decrypted data and no line that says so. It is documented, and signal handling is later work.
When stderr cannot be written, the exit status is the only sign that decrypted data may remain.
The old two-path command stops working. Anyone following an old note gets wrong usage, with nothing opened.

## Screens

none

## Slices

### drill-own-temporary-directory

#### Acceptance criteria

- The drill takes one path, checks the copy in its own 0700 directory and removes it before printing, with the verdict unchanged.
- Each failure ends in its one fixed line and exit status 1, and the "decrypted data may remain" line wins over the others.
- Wrong usage exits 2, repeats nothing typed, and opens and creates nothing.
- Output and exit status hold with stdout or stderr closed or on `/dev/full`.
- The tests the request lists pass, and `ci-ok` is green.
- The five documents describe the new behaviour, and none says that the drill opens a Sealed copy.

#### Risks

- decrypted-data-left-by-interrupted-run
- leftover-warning-lost-when-stderr-unwritable
- old-two-path-command-stops-working

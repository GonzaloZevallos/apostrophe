---
status: draft
---
## Goal

The Operator runs the Restore drill by hand to know whether an encrypted copy can bring the Businesses back. This task makes one command take a Sealed copy and an identity file, open the copy in a temporary directory of its own, compare every table with the row count recorded in it, and pass or fail. The Operator no longer decrypts by hand, judges counts by eye or leaves decrypted data behind. No command makes a Sealed copy yet, so the drill is proven on test copies and is not evidence that the real data can be recovered. Nothing appears in the app.

## Acceptance criteria

- `python -m scripts.drill <copy.age> --identity <file>` exits 0 with only the report when integrity is `ok`, no reading failed and every table matches its recorded count. A copy with no tables does not pass.
- An unsound copy, or one with a missing, extra or different table, prints the report and exits 1 with `check failed: the copy is damaged, cannot be read or does not match its recorded counts.` as the last line on stderr. When differing tables are known, the same line continues with ` Tables that differ: <name>, <name>.` and never shows counts.
- When the database inside is damaged, truncated or not a database, only what could be read is printed, followed by that same line, with exit status 1.
- `SealedCopyUnreadable`, a damaged or cut `.age` file and a mistyped path included, prints only `drill failed: the copy cannot be opened.` and exits 1.
- `RowCountsInvalid` prints only `drill failed: the row counts in the copy are absent or malformed.` and exits 1.
- `EncryptionLibraryMissing` prints only `drill could not run: the encryption library is not installed.` and exits 1. Importing `scripts.drill` works without `pyrage`.
- A machine problem, or any other `Exception`, prints only the existing "could not run on this machine" line and exits 1.
- When the directory is not confirmed gone, the existing "decrypted data may remain" line replaces any other failure line and the exit status is 1. Only `FileNotFoundError` from `os.lstat` confirms the removal.
- Wrong usage, with the two-path form, a missing `--identity` and `--ident` included, exits 2, repeats nothing typed and creates no directory.
- Nothing printed carries exception text, a path, a URL, row data or a secret, and table names are printed only through `printable_name`.
- While the readings run, the database is 0600 and its directory 0700. The drill never opens the live database or compares with it.
- `tests/deploy/test_drill.py` covers every case the request lists, with exact output and status and an empty temporary root afterwards. The shared key helpers live in `tests/deploy/age_keys.py`, no assertion of `test_sealed_copy.py` changes, and no test skips when `pyrage` is missing.
- `deploy/README.md` sections 3, 6 and 8 carry the changes the request lists. Section 6 says what to do for each of the six failure lines and names the causes of "cannot be opened", a copy in the earlier format included. The two reworded items in section 8 are unticked, and the Turso block and section 7 are unchanged.
- `deploy/README.md` section 6 says that no command makes a Sealed copy and no daily copy runs, so the monthly and go-live drills cannot be met, and that an interrupted drill can leave decrypted data behind.
- `docs/product/accounts.md` has exactly the request's four replacements and no other change.
- `docs/architecture/contenedores.md`, `docs/architecture/contexto.md`, `docs/product/restore-drill.md`, `docs/product/sealed-copy.md` and the Restore drill and Sealed copy entries in `CONTEXT.md` describe the new behaviour in Spanish.
- Two checks by hand are reported with commands and results: the drill passes with an identity written by the official v1.4.0 `age-keygen -pq=false`, checksum verified, and `uv run --locked` puts `pyrage` back in a throwaway environment and keeps `pytest` and `mypy`. Without network they are reported as not done and escalated.
- `ci-ok` is green, and the diff leaves `scripts/backup_copy.py`, ADR-0016, ADR-0017 and generated documents untouched.

## Out of scope

- Making real Sealed copies, or running a daily copy.
- Signal handling, or any handling of an interrupted drill.
- Any change to `scripts/backup_copy.py`.
- Comparing the copy with the live database, or judging how recent it is.
- The Turso point-in-time check, which stays separate and by hand.
- A new recovery procedure.
- Editing ADR-0016 or ADR-0017. That they describe the old drill is recorded as an outside finding.

## Decisions

- The README names more causes for "the copy cannot be opened" than the request lists: an unreadable file, a damaged or cut `.age` file, and an identity that is not a plain X25519 one.
  - Reason: `open_sealed` gives the same error for all of them, and the Operator needs a clear next step from a line that does not tell them apart.
- The "decrypted data may remain" line wins over every other line, and the machine line wins over the "check failed" one, as today.
  - Reason: decrypted data is the urgent part, and readings made on a failing machine cannot be trusted to condemn a copy.
- In `docs/product/restore-drill.md` the job that starts from an already decrypted copy is replaced by the one settled in the interview.
  - Reason: the drill no longer accepts a decrypted database, so the old job describes something it does not do.
- `docs/product/accounts.md` is edited in place with the request's exact texts instead of being rewritten whole.
  - Reason: the request forbids any other change to that file, and a full rewrite puts that at risk.
- Success is judged on test Sealed copies and the two checks by hand.
  - Reason: no command makes a Sealed copy yet, so there is no real one to run the drill on.

## Risks

An interrupted drill, a SIGKILL or a power cut can leave the directory with decrypted data and no line that says so. It is documented, and signal handling is later work.
A pass on test copies could be read as proof that the real data can be recovered. The documents say that it is not.
The copies already in the backups repository are in the earlier format and give "cannot be opened". The Operator could take them for lost; the README says that they are not.
The old command on a decrypted database stops working. Anyone following an old note gets wrong usage, with nothing opened.
The checks by hand need network. Without it they are not done and the task escalates.

## Screens

none

## Slices

### drill-opens-sealed-copy

#### Acceptance criteria

- One command takes a Sealed copy and an identity file, and exits 0 only when the copy is sound, was read whole and matches its recorded counts.
- Each failure ends in its one fixed line with exit status 1, and differing tables are named without counts.
- Wrong usage exits 2, repeats nothing typed, and opens and creates nothing.
- The decrypted database is removed before anything is printed, and a run that cannot confirm it does not pass and says so.
- The tests the request lists pass, and `ci-ok` is green.
- The README, the architecture and product documents and the glossary describe the new drill and say that no command makes a Sealed copy yet.
- The two checks by hand are reported with their results, or reported as not done and escalated.

#### Risks

- decrypted-data-left-by-interrupted-run
- test-copies-read-as-proof-of-recovery
- earlier-format-copies-taken-for-lost
- old-decrypted-copy-command-stops-working
- hand-checks-need-network
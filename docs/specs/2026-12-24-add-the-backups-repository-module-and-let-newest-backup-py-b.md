---
status: draft
---
## Goal

Give the Operator the pieces the daily encrypted copy needs to be trusted: a module that lists, pushes and deletes copies in the private backups repository without ever replacing an earlier one, and a newest-copy query that can leave out copies dated in the future. This is part 3 of 5 of GH-1900. Nothing calls the new module yet, and the current backup workflow keeps running unchanged.

## Acceptance criteria

- `scripts/backup_repository.py` exists, uses only the standard library, takes the remote URL, the SSH key path and a timeout, and holds the real remote as a constant.
- Listing returns the text of `git ls-remote --heads`; an empty repository returns an empty listing.
- A listing that does not complete, a timeout included, raises the unreachable error and never reads as empty.
- Pushing a file adds one branch named like the file, with one parentless commit that holds only that file.
- Repeating the same prepared push sends the same commit, changes nothing and succeeds.
- A push is never forced: a branch of that name with other content stays as it was and the push raises the operation-failed error.
- A file over 94371840 bytes raises the too-large error before anything is sent; one of exactly that size is accepted; the limit is an argument with that default.
- Deletion is one atomic push of exactly the names given: a set that includes a missing branch deletes nothing and raises the operation-failed error, and an empty set runs nothing.
- A push or deletion returns as success only when git confirmed it.
- The built SSH command is `ssh -F /dev/null -i <key>` with `BatchMode=yes`, `ConnectTimeout`, `IdentitiesOnly=yes`, `StrictHostKeyChecking=yes` and `UserKnownHostsFile` set to the absolute path of `deploy/github_known_hosts`, with paths that contain spaces quoted.
- Every git call has a timeout and an environment built from named variables, with no global or system configuration, no prompt and no signing; `APOSTROPHE_SECRET_KEY` in the process environment does not reach git.
- The temporary repository lives in a 0700 directory that is always removed.
- No error carries subprocess output, the remote URL, the key path or a secret.
- `scripts/newest_backup.py` has a function that builds a copy's name in the existing format, and the name parses back to the same time, to the second, and the same run id; a time with no zone or a non-numeric run id is rejected.
- With `now`, the newest query counts only copies dated no later than `now` plus 5 minutes and also returns the skipped ones: exactly 5 minutes ahead counts, one second further is skipped.
- `newest_backup.py --now <YYYYmmddTHHMMSSZ>` prints the same `name:`, `run_id:` and `created_at:` lines, and on stderr `skipped, dated in the future: <name>` per skipped copy, oldest first.
- When every copy is ahead of `--now`, those lines come first, then today's "no valid copy" error, with exit 1.
- A malformed `--now` gives the message `expired --now` gives today, with exit 2, and no valid `--now` value makes the command raise.
- With no arguments the command behaves as today, and `expired` does not change.
- The module docstring of `scripts/newest_backup.py` and its usage line describe the new behaviour.
- `ci-ok` is green, and no test uses the network or a real key.

## Out of scope

- Calling the new module from anywhere, or naming it in any document.
- Changing `.github/workflows/backup.yml`, or moving it or the Restore drill to `--now`.
- Changing `expired`, the 30-day rule or the name format.
- Editing `tests/deploy/test_backup_restore_path.py`, which another part edits.
- Any screen of the app.

## Decisions

- A caller can tell three outcomes apart: unreachable for a listing, too large for a push, and operation failed for any push or deletion that git did not confirm.
  - Reason: after an unconfirmed push or deletion the caller's position is the same whatever the cause, so telling causes apart adds scope without value.
- A local failure while preparing the commit counts as operation failed.
  - Reason: nothing was confirmed, so it needs no fourth outcome.
- The skipped line reads `skipped, dated in the future: <name>`, one per copy, oldest first.
  - Reason: a bare name would not tell the Operator what happened to that copy.
- Deletion does not check which names it is given; the caller passes only names that come from `scripts/newest_backup.py`.
  - Reason: the name, newest and expiry rules must live in one place only.
- The name builder rejects a time with no zone or a non-numeric run id.
  - Reason: it must never build a name that the same module cannot read back.
- A malformed `--now` is rejected exactly as `expired --now` rejects it.
  - Reason: the same mistake should get the same answer in both modes.
- The product definition `docs/product/daily-copy.md` is created with this part and does not name the new module's file.
  - Reason: the request cites that file and it did not exist, and the request's guard says no document mentions the module.

## Risks

- `expired` still counts a future-dated copy as the newest, so the real latest copy loses its protection and would be listed once it is more than 30 days old. It takes a future-dated copy and no good copy for over 30 days. This part records it and does not fix it.
- The future-date protection reaches only callers that pass `--now`; the Restore drill commands do not pass it yet.
- A push that times out may still have landed; repeating the same prepared push settles it.
- No test reaches the real repository, so the first real connection happens in a later part.

## Screens

none

## Slices

### backup-repository-and-newest-now

#### Acceptance criteria

- The three operations of `scripts/backup_repository.py` and its SSH command builder meet the criteria above, proven in `tests/deploy/test_backup_repository.py` against a bare repository under `tmp_path`.
- The name builder, the optional `now` and the `--now` command line of `scripts/newest_backup.py` meet the criteria above, proven in `tests/deploy/test_newest_backup.py`.
- `newest_backup.py` with no arguments and `expired` behave as before, and `ci-ok` is green.

#### Risks

- expired-ignores-future-dates
- protection-only-with-now
- timed-out-push-may-have-landed
- real-remote-untested
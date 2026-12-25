---
status: draft
---
## Goal

Each new Error record made by the API names the git commit that was running, instead of always saying `unknown`. It is for the Operator: after finding an error, especially after an update, they can compare that commit with the commit of the fix and tell whether the error is already fixed. No User sees anything of this.

## Acceptance criteria

- With a valid commit in `APOSTROPHE_RELEASE`, a record stored through the app's recorder carries that commit.
- With no release, the app starts and the stored record says `unknown`.
- With a malformed or empty release, the app starts, the record is still stored and it says `unknown`.
- With `scripts/serve.sh` and git able to answer, the release is git's full commit, even when `.env` or the environment holds a different value.
- With `scripts/serve.sh` and git missing or failing, the app starts with no new message, and the release is the valid value given by hand or `unknown`.
- The release is read once at start-up, so updating the code without a restart does not change what new records say.
- `.env.example` and `README.md` document `APOSTROPHE_RELEASE`, shown unset, with why it is normally left that way; `README.md` explains what `unknown` means and how it comes about.
- `.env.example` and `README.md` document `APOSTROPHE_ERROR_RECORDS_DIR`: what it holds, its default, and that only one running app may use a directory.
- Tests cover a valid, a missing and a malformed release and a stored record that carries the value, and none writes Error records outside its own temporary directory.

## Out of scope

- The release of front errors.
- Comparing versions or marking errors as fixed.
- Anything specific to Render, including its own commit value.
- Filling in the release of records already stored with `unknown`.
- Recording API failures, the command that lists Error records, and any other part of GH-1905.

## Decisions

- Git wins over a value in `.env` or the environment when the app starts with `scripts/serve.sh`.
  - Reason: a commit left by hand goes stale at the next update and would name the wrong version without any sign of it.
- A value given by hand counts only when git can't answer or the app is started another way, and it passes the same check.
  - Reason: it still helps where git is not available, and whoever sets it is the one who can keep it current.
- A valid release is 7 to 40 lowercase hex characters; anything else is `unknown`.
  - Reason: it is the shape an Error record already accepts, and a value outside it would make the whole record be refused.
- There is no new notice at start-up when the release is `unknown`, and git's own error is not shown.
  - Reason: `unknown` is a valid value that the record already shows, and a warning would also appear on valid starts.
- Records already stored with `unknown` stay as they are.
  - Reason: their release cannot be known, and filling it in would be a guess.

## Risks

- The commit does not show uncommitted local changes, so the running code can differ from the commit named.
- Whether git can answer on the published install (Render) is unverified; records there may say `unknown`.
- A value given by hand can go stale where git can't answer.

## Screens

none

## Slices

### api-release-in-error-records

#### Acceptance criteria

- A record stored through the app's recorder carries the valid commit given at start-up, and `unknown` when the value is missing, empty or malformed.
- `scripts/serve.sh` gives the app git's full commit over any other value, and still starts with no new message when git is missing or fails.
- `.env.example` and `README.md` document `APOSTROPHE_RELEASE` and `APOSTROPHE_ERROR_RECORDS_DIR`.

#### Risks

- none
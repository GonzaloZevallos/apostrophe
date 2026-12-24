"""Builds the names of the daily backup copies, and chooses the newest one and lists
the expired ones from the text `git ls-remote --heads <repo>` prints (lines
`<sha>\\t<ref>`). Every copy is its own branch, named exactly like its file:
`backup-<UTC %Y%m%dT%H%M%SZ>-<run_id>.db.age`.

This module is the only place that knows the name format, the newest rule and the
30-day expiry rule. `copy_name` builds a name and only returns one that reads back to
the same time, to the second, and the same run id. The backup workflow does not call it
yet: it still builds names with its own `date` command, in this same format. Only refs
`refs/heads/<name>` whose name fully matches the format, with a real calendar date, are
copies; `main`, tags, foreign branches and impossible dates are ignored silently. A line
that is not `<sha>\\t<ref>` is a malformed listing.

Newest means the latest timestamp in the name, then the greater run_id, then the name
itself; the commit time is never read and the listing's order never matters. Run_ids
are ordered numerically from their digits and never through `int()`: leading zeros are
dropped, then the shorter number is the smaller, then the digits compare as text. When
a `now` is given to the newest query, only copies dated no later than 5 minutes after it
count, and the others are reported as skipped.

A copy is expired when it is more than 30 days older than `--now`; the newest copy is
never listed, and the 5-minute rule does not apply there. The clock is never read:
`--now` is always given.

CLI: no argument prints `name:`, `run_id:` and `created_at:` of the newest copy;
`--now <YYYYmmddTHHMMSSZ>` prints the same for the newest copy that counts, and names
each skipped one on stderr, oldest first; `expired --now <YYYYmmddTHHMMSSZ>` prints the
expired names, oldest first. Exit 0 on success, 1 when the listing holds no valid copy
(in every mode, so an empty or failed listing never reads as "nothing to delete"), 2 on
a malformed listing, undecodable stdin or bad arguments. Error messages are fixed and
name no line content.

Standard library only: no import from `app`, no network call, no subprocess.
"""

from __future__ import annotations

import re
import sys
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from typing import Protocol

# `backup-<UTC %Y%m%dT%H%M%SZ>-<run_id>.db.age` -- the one format `copy_name` writes and
# this filter reads; the workflow's names follow it too.
_NAME_PATTERN = re.compile(r"backup-(\d{8})T(\d{6})Z-(\d+)\.db\.age", re.ASCII)
_LINE_PATTERN = re.compile(r"[0-9a-f]{40}(?:[0-9a-f]{24})?\t(\S+)", re.ASCII)
_NOW_PATTERN = re.compile(r"(\d{8})T(\d{6})Z", re.ASCII)
_HEADS_PREFIX = "refs/heads/"
_RETENTION = timedelta(days=30)
_CLOCK_SKEW = timedelta(minutes=5)

_BAD_LISTING = "error: the listing is not lines of '<sha><TAB><ref>'"
_NO_VALID_COPY = "error: no valid backup copy found in the listing"
_BAD_NOW = "error: --now must be a UTC time like 20261031T040000Z"
_BAD_COPY = "a copy name needs a time with a zone and a numeric run id"
_SKIPPED = "skipped, dated in the future: "
_USAGE = "usage: newest_backup.py [[expired] --now <YYYYmmddTHHMMSSZ>] < listing"


class _Readable(Protocol):
    """Everything `main` needs from `stdin`: `sys.stdin` satisfies it, and so does a
    plain `io.StringIO` in a test -- no test needs a real file or terminal."""

    def read(self) -> str: ...


class MalformedListing(ValueError):
    """A line of the listing is not `<sha>\\t<ref>`."""


@dataclass(frozen=True)
class BackupCopy:
    name: str
    run_id: str  # the digits exactly as written in the name
    run_order: tuple[int, str]  # (length, digits) once leading zeros are dropped
    created_at: datetime


@dataclass(frozen=True)
class NewestAsOf:
    latest: BackupCopy | None
    skipped: tuple[BackupCopy, ...]  # dated in the future, oldest first


def _order_key(copy: BackupCopy) -> tuple[datetime, tuple[int, str], str]:
    return (copy.created_at, copy.run_order, copy.name)


def _utc_time(date_digits: str, time_digits: str) -> datetime:
    """Builds the UTC time from `YYYYmmdd` and `HHMMSS`; `ValueError` when it is not a
    real calendar time."""
    return datetime(
        int(date_digits[0:4]),
        int(date_digits[4:6]),
        int(date_digits[6:8]),
        int(time_digits[0:2]),
        int(time_digits[2:4]),
        int(time_digits[4:6]),
        tzinfo=UTC,
    )


def _copy_from_name(name: str) -> BackupCopy | None:
    matched = _NAME_PATTERN.fullmatch(name)
    if matched is None:
        return None
    try:
        created_at = _utc_time(matched.group(1), matched.group(2))
    except ValueError:
        return None
    run_id = matched.group(3)
    stripped = run_id.lstrip("0") or "0"
    return BackupCopy(
        name=name, run_id=run_id, run_order=(len(stripped), stripped), created_at=created_at
    )


def copy_name(taken_at: datetime, run_id: str) -> str:
    """The name of the copy taken at `taken_at` (any zone; fractions of a second are
    dropped) by run `run_id`. `ValueError` for a time with no zone, or when the name
    could not be read back."""
    if taken_at.utcoffset() is None:
        raise ValueError(_BAD_COPY)
    try:
        at = taken_at.astimezone(UTC)
    except OverflowError:
        raise ValueError(_BAD_COPY) from None
    # `%Y` does not pad years below 1000 on Linux.
    name = f"backup-{at.year:04d}{at:%m%dT%H%M%S}Z-{run_id}.db.age"
    # The reader is the only rule for what a name may hold.
    if _copy_from_name(name) is None:
        raise ValueError(_BAD_COPY)
    return name


def _parse(listing: str) -> list[BackupCopy]:
    """Every valid copy of `listing`, once per name. `MalformedListing` when a line is
    not `<sha>\\t<ref>`. The one parse behind `newest` and `expired`."""
    text = listing.removesuffix("\n")
    if text == "":
        return []
    copies: dict[str, BackupCopy] = {}
    for line in text.split("\n"):
        matched = _LINE_PATTERN.fullmatch(line)
        if matched is None:
            raise MalformedListing("a line is not '<sha><TAB><ref>'")
        ref = matched.group(1)
        if not ref.startswith(_HEADS_PREFIX):
            continue
        copy = _copy_from_name(ref.removeprefix(_HEADS_PREFIX))
        if copy is not None:
            copies[copy.name] = copy
    return list(copies.values())


def _newest_of(copies: list[BackupCopy]) -> BackupCopy | None:
    return max(copies, key=_order_key) if copies else None


def _as_of(copies: list[BackupCopy], now: datetime) -> NewestAsOf:
    counted: list[BackupCopy] = []
    skipped: list[BackupCopy] = []
    for copy in copies:
        # A difference, never `now + 5 minutes`, which overflows at the end of year 9999.
        (counted if copy.created_at - now <= _CLOCK_SKEW else skipped).append(copy)
    return NewestAsOf(_newest_of(counted), tuple(sorted(skipped, key=_order_key)))


def _expired_of(copies: list[BackupCopy], now: datetime) -> list[str]:
    latest = _newest_of(copies)
    old = [c for c in copies if c is not latest and now - c.created_at > _RETENTION]
    return [c.name for c in sorted(old, key=_order_key)]


def newest(listing: str) -> BackupCopy | None:
    """The newest valid copy of `listing`, or `None` when it holds none."""
    return _newest_of(_parse(listing))


def newest_as_of(listing: str, now: datetime) -> NewestAsOf:
    """The newest copy dated no later than 5 minutes after `now`, and every copy left
    out for being dated further ahead."""
    return _as_of(_parse(listing), now)


def expired(listing: str, now: datetime) -> list[str]:
    """Names of the copies more than 30 days older than `now`, oldest first, never the
    newest copy of the same parse. A copy exactly 30 days old is kept. `[]` when the
    listing holds no copy at all."""
    return _expired_of(_parse(listing), now)


def _parse_now(value: str) -> datetime | None:
    matched = _NOW_PATTERN.fullmatch(value)
    if matched is None:
        return None
    try:
        return _utc_time(matched.group(1), matched.group(2))
    except ValueError:
        return None


def main(argv: list[str], stdin: _Readable) -> int:
    """Reads the listing from `stdin` and prints the newest copy (no argument, or
    `--now <YYYYmmddTHHMMSSZ>`) or the expired names (`expired --now ...`). Never raises
    on any input."""
    list_expired = argv[:1] == ["expired"]
    options = argv[1:] if list_expired else argv
    now: datetime | None = None
    if len(options) == 2 and options[0] == "--now":
        now = _parse_now(options[1])
        if now is None:
            print(_BAD_NOW, file=sys.stderr)
            return 2
    elif argv:
        print(_USAGE, file=sys.stderr)
        return 2
    try:
        copies = _parse(stdin.read())
    except (UnicodeDecodeError, MalformedListing):
        print(_BAD_LISTING, file=sys.stderr)
        return 2
    latest = _newest_of(copies)
    if now is not None and not list_expired:
        found = _as_of(copies, now)
        latest = found.latest
        for copy in found.skipped:
            print(f"{_SKIPPED}{copy.name}", file=sys.stderr)
    if latest is None:
        print(_NO_VALID_COPY, file=sys.stderr)
        return 1
    if now is not None and list_expired:
        for name in _expired_of(copies, now):
            print(name)
        return 0
    print(f"name: {latest.name}")
    print(f"run_id: {latest.run_id}")
    print(f"created_at: {latest.created_at.isoformat()}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:], sys.stdin))

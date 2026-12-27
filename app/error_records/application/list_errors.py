"""Grouping the stored Error records by kind and place, and saying what can be said.

Every time the result holds is local to the zone the caller gives. Comparing and sorting
use `ErrorRecord.when`, which is in UTC: datetimes that share a `tzinfo` compare by wall
time, which is wrong in a repeated hour.
"""

from dataclasses import dataclass
from datetime import datetime, tzinfo
from typing import Protocol

from app.error_records.domain.record import ErrorRecord


@dataclass(frozen=True)
class StoredRecords:
    records: tuple[ErrorRecord, ...]
    """In file order."""
    since: datetime | None
    has_damaged_line: bool
    has_unopened_segment: bool


class ErrorRecordsReader(Protocol):
    def read(self) -> StoredRecords:
        """What is stored now. Raises `OSError` when the records cannot be listed."""
        ...


@dataclass(frozen=True)
class ErrorGroup:
    kind: str
    place: str
    count: int
    first_seen: datetime
    last_seen: datetime
    release: str
    """Of the most recent record, as `route` is."""
    route: str
    """Empty when there is none."""


@dataclass(frozen=True)
class ErrorList:
    groups: tuple[ErrorGroup, ...]
    since: datetime | None
    is_incomplete: bool


@dataclass(frozen=True)
class NoErrorsSince:
    since: datetime


@dataclass(frozen=True)
class OnlyDamagedLines:
    pass


@dataclass(frozen=True)
class Unreadable:
    pass


ListedErrors = ErrorList | NoErrorsSince | OnlyDamagedLines | Unreadable


def list_errors(reader: ErrorRecordsReader, zone: tzinfo) -> ListedErrors:
    try:
        stored = reader.read()
    except OSError:
        return Unreadable()
    # A record whose time does not convert is left out and counts as a damaged line.
    usable = [
        (record, local)
        for record in stored.records
        if (local := _local(record.when, zone)) is not None
    ]
    since = None if stored.since is None else _local(stored.since, zone)
    is_damaged = stored.has_damaged_line or len(usable) < len(stored.records)
    if usable:
        return ErrorList(_grouped(usable), since, is_damaged or stored.has_unopened_segment)
    if stored.has_unopened_segment:
        return Unreadable()
    if is_damaged:
        return OnlyDamagedLines()
    return Unreadable() if since is None else NoErrorsSince(since)


def _local(when: datetime, zone: tzinfo) -> datetime | None:
    """`when` in `zone`, or None when that leaves the calendar."""
    try:
        return when.astimezone(zone)
    except OverflowError:
        return None


def _grouped(usable: list[tuple[ErrorRecord, datetime]]) -> tuple[ErrorGroup, ...]:
    """The groups of records, each given in file order beside its local time."""
    members: dict[tuple[str, str], list[tuple[ErrorRecord, datetime]]] = {}
    for record, local in usable:
        members.setdefault((record.kind, record.place), []).append((record, local))
    # Both sorts are stable: at the same instant the later one in the file stays last, and
    # groups seen last at the same instant stay ordered by kind and place.
    by_key = [sorted(members[key], key=_instant) for key in sorted(members)]
    newest_first = sorted(by_key, key=lambda group: _instant(group[-1]), reverse=True)
    return tuple(_group(group) for group in newest_first)


def _instant(member: tuple[ErrorRecord, datetime]) -> datetime:
    """The UTC time, the one to compare: never the local one."""
    return member[0].when


def _group(members: list[tuple[ErrorRecord, datetime]]) -> ErrorGroup:
    """One group from its records, oldest first."""
    (_, first_seen), (latest, last_seen) = members[0], members[-1]
    return ErrorGroup(
        latest.kind,
        latest.place,
        len(members),
        first_seen,
        last_seen,
        latest.release,
        latest.route,
    )

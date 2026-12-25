"""Grouping the stored Error records, observed through `list_errors` with a fake reader."""

from dataclasses import dataclass
from datetime import UTC, datetime
from zoneinfo import ZoneInfo

import pytest

from app.error_records.application.list_errors import (
    ErrorGroup,
    ErrorList,
    NoErrorsSince,
    OnlyDamagedLines,
    StoredRecords,
    Unreadable,
    list_errors,
)
from app.error_records.domain.record import ErrorRecord

ARGENTINA = ZoneInfo("America/Argentina/Buenos_Aires")
SINCE = datetime(2026, 12, 1, 12, 0, tzinfo=UTC)


@dataclass
class FakeReader:
    stored: StoredRecords

    def read(self) -> StoredRecords:
        return self.stored


def stored(
    *records: ErrorRecord,
    since: datetime | None = SINCE,
    damaged: bool = False,
    unopened: bool = False,
) -> FakeReader:
    return FakeReader(StoredRecords(records, since, damaged, unopened))


def at(hour: int, minute: int = 0, day: int = 24) -> datetime:
    return datetime(2026, 12, day, hour, minute, tzinfo=UTC)


def record(
    when: datetime,
    kind: str = "ValueError",
    place: str = "app.main.run",
    release: str = "0123abc",
    route: str = "/sales",
) -> ErrorRecord:
    return ErrorRecord(when, release, kind, place, route)


@pytest.mark.parametrize(
    ("reader", "outcome"),
    [
        (stored(), NoErrorsSince(SINCE)),
        (stored(since=None), Unreadable()),
        (stored(damaged=True), OnlyDamagedLines()),
        (stored(since=None, damaged=True), OnlyDamagedLines()),
        (stored(unopened=True), Unreadable()),
        (stored(unopened=True, damaged=True), Unreadable()),
    ],
)
def test_what_is_said_when_there_is_no_record(reader: FakeReader, outcome: object) -> None:
    assert list_errors(reader, ARGENTINA) == outcome


class UnlistableReader:
    def __init__(self, failure: Exception) -> None:
        self.failure = failure

    def read(self) -> StoredRecords:
        raise self.failure


def test_a_directory_that_cannot_be_listed_is_unreadable() -> None:
    assert list_errors(UnlistableReader(PermissionError()), ARGENTINA) == Unreadable()


def test_a_failure_that_is_not_an_os_error_goes_out() -> None:
    with pytest.raises(RuntimeError):
        list_errors(UnlistableReader(RuntimeError()), ARGENTINA)


@pytest.mark.parametrize(
    ("damaged", "unopened", "incomplete"),
    [(False, False, False), (True, False, True), (False, True, True), (True, True, True)],
)
def test_any_record_gives_the_list(damaged: bool, unopened: bool, incomplete: bool) -> None:
    reader = stored(record(at(10)), damaged=damaged, unopened=unopened)

    listed = list_errors(reader, ARGENTINA)

    assert isinstance(listed, ErrorList)
    assert (len(listed.groups), listed.is_incomplete) == (1, incomplete)
    assert listed.since is not None
    assert (listed.since, listed.since.tzinfo) == (SINCE, ARGENTINA)


def test_the_list_may_have_no_since() -> None:
    listed = list_errors(stored(record(at(10)), since=None), ARGENTINA)

    assert isinstance(listed, ErrorList)
    assert listed.since is None


def groups(*records: ErrorRecord, zone: ZoneInfo = ARGENTINA) -> tuple[ErrorGroup, ...]:
    listed = list_errors(stored(*records), zone)
    assert isinstance(listed, ErrorList)
    return listed.groups


def test_records_of_a_kind_and_place_are_one_group_across_releases_and_routes() -> None:
    listed = groups(
        record(at(11), release="aaaaaaa", route="/sales"),
        record(at(12), release="bbbbbbb", route=""),
        record(at(10), release="ccccccc", route="/products"),
    )

    assert listed == (
        ErrorGroup("ValueError", "app.main.run", 3, at(10), at(12), "bbbbbbb", ""),
    )


def test_groups_go_newest_last_seen_first_then_by_kind_then_by_place() -> None:
    listed = groups(
        record(at(9), "Alpha", "a"),
        record(at(11), "Beta", "a"),
        record(at(11), "Alpha", "b"),
        record(at(11), "Alpha", "a"),
        record(at(12), "Zeta", "z"),
    )

    assert [(group.kind, group.place) for group in listed] == [
        ("Zeta", "z"),
        ("Alpha", "a"),
        ("Alpha", "b"),
        ("Beta", "a"),
    ]


def test_at_the_same_instant_the_later_record_in_the_file_is_the_most_recent() -> None:
    (group,) = groups(
        record(at(10), release="aaaaaaa", route="/sales"),
        record(at(10), release="bbbbbbb", route="/products"),
    )

    assert (group.release, group.route) == ("bbbbbbb", "/products")


def test_times_on_both_sides_of_midnight_utc_are_local_to_the_zone() -> None:
    (group,) = groups(record(at(23, 30, day=23)), record(at(0, 30, day=24)))

    assert (group.first_seen.isoformat(), group.last_seen.isoformat()) == (
        "2026-12-23T20:30:00-03:00",
        "2026-12-23T21:30:00-03:00",
    )


NEW_YORK = ZoneInfo("America/New_York")
# The clocks went back at 06:00 UTC: 05:50 is 01:50 local and 06:10 is 01:10 local.
BEFORE_THE_CHANGE = datetime(2026, 11, 1, 5, 50, tzinfo=UTC)
AFTER_THE_CHANGE = datetime(2026, 11, 1, 6, 10, tzinfo=UTC)


def test_in_a_repeated_hour_the_most_recent_record_is_decided_in_utc() -> None:
    (group,) = groups(
        record(AFTER_THE_CHANGE, release="bbbbbbb", route="/after"),
        record(BEFORE_THE_CHANGE, release="aaaaaaa", route="/before"),
        zone=NEW_YORK,
    )

    assert group.first_seen.astimezone(UTC) == BEFORE_THE_CHANGE
    assert group.last_seen.astimezone(UTC) == AFTER_THE_CHANGE
    assert (group.release, group.route) == ("bbbbbbb", "/after")


def test_in_a_repeated_hour_the_groups_are_ordered_in_utc() -> None:
    listed = groups(
        record(BEFORE_THE_CHANGE, "Alpha"),
        record(AFTER_THE_CHANGE, "Beta"),
        zone=NEW_YORK,
    )

    assert [group.kind for group in listed] == ["Beta", "Alpha"]


# Its conversion to a zone behind UTC leaves the calendar.
YEAR_ONE = datetime(1, 1, 1, 0, 0, tzinfo=UTC)


def test_a_record_that_cannot_be_converted_counts_as_a_damaged_line() -> None:
    listed = list_errors(stored(record(YEAR_ONE), record(at(10))), ARGENTINA)

    assert isinstance(listed, ErrorList)
    assert listed.groups == (
        ErrorGroup("ValueError", "app.main.run", 1, at(10), at(10), "0123abc", "/sales"),
    )
    assert listed.is_incomplete


@pytest.mark.parametrize("since", [SINCE, None])
def test_only_records_that_cannot_be_converted_are_only_damaged_lines(
    since: datetime | None,
) -> None:
    reader = stored(record(YEAR_ONE), since=since)

    assert list_errors(reader, ARGENTINA) == OnlyDamagedLines()


def test_a_since_that_cannot_be_converted_is_none() -> None:
    listed = list_errors(stored(record(at(10)), since=YEAR_ONE), ARGENTINA)

    assert isinstance(listed, ErrorList)
    assert (listed.since, listed.is_incomplete) == (None, False)
    assert list_errors(stored(since=YEAR_ONE), ARGENTINA) == Unreadable()

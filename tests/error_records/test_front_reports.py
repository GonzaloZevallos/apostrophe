"""The report limiter and `FrontReports` over a fake ErrorRecords."""

import logging
import sys
import threading
from collections.abc import Callable, Iterator
from datetime import UTC, datetime, timedelta

import pytest

from app.error_records.application.front_reports import (
    FrontReports,
    NoPlaceTables,
    PlaceTables,
    ReportLimiter,
)
from app.error_records.application.recorder import ErrorRecorder
from app.error_records.domain.front_report import Frame, FrontReport
from app.error_records.domain.place_table import PlaceTable
from app.error_records.domain.record import ErrorRecord

NOW = datetime(2026, 12, 26, 12, 0, tzinfo=UTC)
TEN_MINUTES = timedelta(minutes=10)
HOUR = timedelta(hours=1)
TICK = timedelta(microseconds=1)


def fill(limiter: ReportLimiter, business_id: int, times: int, now: datetime = NOW) -> None:
    assert all(limiter.admits(business_id, now) for _ in range(times))


def full_business() -> ReportLimiter:
    limiter = ReportLimiter()
    fill(limiter, 1, 60)
    return limiter


def full_installation() -> ReportLimiter:
    limiter = ReportLimiter()
    for business_id in range(1, 6):
        fill(limiter, business_id, 60)
    return limiter


def test_a_business_is_stopped_at_60_and_another_is_not() -> None:
    limiter = full_business()

    assert not limiter.admits(1, NOW)
    assert limiter.admits(2, NOW)


def test_the_installation_is_stopped_at_300() -> None:
    assert not full_installation().admits(6, NOW)


@pytest.mark.parametrize(
    ("full", "business_id", "window"),
    [(full_business, 1, TEN_MINUTES), (full_installation, 6, HOUR)],
    ids=["business", "installation"],
)
def test_an_entry_exactly_as_old_as_its_window_no_longer_counts(
    full: Callable[[], ReportLimiter], business_id: int, window: timedelta
) -> None:
    limiter = full()

    assert not limiter.admits(business_id, NOW + window - TICK)
    assert limiter.admits(business_id, NOW + window)


def test_a_dropped_report_consumes_nothing() -> None:
    limiter = ReportLimiter()
    fill(limiter, 1, 60)

    assert not any(limiter.admits(1, NOW + TEN_MINUTES - TICK) for _ in range(300))

    fill(limiter, 1, 60, NOW + TEN_MINUTES)


@pytest.mark.parametrize("business_id", [1, 6], ids=["same business", "another"])
def test_a_clock_that_steps_backwards_reopens_a_full_window(business_id: int) -> None:
    limiter = full_installation()

    assert limiter.admits(business_id, NOW - TICK)


REPORT = FrontReport("TypeError", "/sales/:id", "0123abc", (Frame("a.js", 1, 2),))


class FakeErrorRecords:
    def __init__(self, failing: bool = False) -> None:
        self.appended: list[ErrorRecord] = []
        self._failing = failing

    def start(self) -> None:
        pass

    def append(self, record: ErrorRecord) -> None:
        self.appended.append(record)
        if self._failing:
            raise OSError("disk full")


def front_reports(records: FakeErrorRecords, tables: PlaceTables | None = None) -> FrontReports:
    recorder = ErrorRecorder(records, "fedcba9", lambda: NOW)
    return FrontReports(recorder, lambda: NOW, tables or NoPlaceTables())


@pytest.fixture
def often_switching() -> Iterator[None]:
    """Threads take turns far more often, so an unguarded check-and-add is interleaved."""
    interval = sys.getswitchinterval()
    sys.setswitchinterval(1e-6)
    yield
    sys.setswitchinterval(interval)


@pytest.mark.usefixtures("often_switching")
def test_concurrent_reports_never_pass_the_cap() -> None:
    records = FakeErrorRecords()
    reports = front_reports(records)
    start = threading.Barrier(8)

    def send() -> None:
        start.wait()
        for _ in range(20):
            reports.report(1, REPORT)

    threads = [threading.Thread(target=send) for _ in range(8)]
    for thread in threads:
        thread.start()
    for thread in threads:
        thread.join()

    assert len(records.appended) == 60


def test_a_store_that_fails_raises_nothing_and_the_report_keeps_its_slot() -> None:
    records = FakeErrorRecords(failing=True)
    reports = front_reports(records)

    for _ in range(61):
        reports.report(1, REPORT)

    assert len(records.appended) == 60


STOCK = "src/api/stock.ts#getStock"
SALE = "src/sales/Sale.tsx#Sale"
CLIENT = "src/api/client.ts#request"


def placing(place: str) -> PlaceTable:
    """A table that gives `place` at line 1, from column 0."""
    return PlaceTable([place], {"1": [[0, 0]]})


class FakePlaceTables:
    """By chunk: a table, None for no table, or what asking for it raises."""

    def __init__(self, **tables: PlaceTable | Exception | None) -> None:
        self._tables = {f"{name}.js": table for name, table in tables.items()}
        self.asked: list[str] = []

    def table_for(self, frame: Frame) -> PlaceTable | None:
        self.asked.append(frame.chunk)
        table = self._tables.get(frame.chunk)
        if isinstance(table, Exception):
            raise table
        return table


def report_of(*chunks: str, line: int = 1) -> FrontReport:
    frames = tuple(Frame(f"{chunk}.js", line, 2) for chunk in chunks)
    return FrontReport("TypeError", "/sales/:id", "0123abc", frames)


def places(records: FakeErrorRecords) -> list[str]:
    return [record.place for record in records.appended]


@pytest.mark.parametrize(
    ("chunks", "expected", "asked"),
    [
        (["stock"], STOCK, ["stock"]),
        (["stock", "sale"], STOCK, ["stock"]),
        (["client", "stock", "sale"], STOCK, ["client", "stock"]),
        (["client", "nothing"], CLIENT, ["client", "nothing"]),
        (["nothing", "sale"], SALE, ["nothing", "sale"]),
        (["nothing"], "unmapped", ["nothing"]),
        ([], "unmapped", []),
    ],
)
def test_the_record_names_the_first_frame_outside_the_api_client(
    chunks: list[str], expected: str, asked: list[str]
) -> None:
    records = FakeErrorRecords()
    tables = FakePlaceTables(stock=placing(STOCK), sale=placing(SALE), client=placing(CLIENT))

    front_reports(records, tables).report(1, report_of(*chunks))

    assert places(records) == [expected]
    assert tables.asked == [f"{chunk}.js" for chunk in asked]


@pytest.mark.parametrize(
    "failure",
    [OSError("zz-marker"), ValueError("zz-marker"), RecursionError(), KeyError("places")],
    ids=["unreadable", "bad JSON", "too deep", "no places"],
)
def test_a_table_that_fails_costs_only_its_frames_and_leaves_no_log_line(
    failure: Exception, caplog: pytest.LogCaptureFixture
) -> None:
    caplog.set_level(logging.DEBUG)
    records = FakeErrorRecords()
    tables = FakePlaceTables(broken=failure, stock=placing(STOCK))

    front_reports(records, tables).report(1, report_of("broken", "broken", "stock"))
    front_reports(records, tables).report(1, report_of("broken"))

    assert places(records) == [STOCK, "unmapped"]
    assert tables.asked == ["broken.js", "stock.js", "broken.js"]
    assert caplog.records == []


def test_a_line_too_long_to_write_costs_only_its_frame(caplog: pytest.LogCaptureFixture) -> None:
    records = FakeErrorRecords()
    tables = FakePlaceTables(stock=placing(STOCK))
    huge = Frame("stock.js", 10**5000, 0)
    report = FrontReport("TypeError", "/", "0123abc", (huge, Frame("stock.js", 1, 0)))

    front_reports(records, tables).report(1, report)

    assert places(records) == [STOCK]
    assert caplog.records == []


@pytest.mark.parametrize("table", [placing(STOCK), None], ids=["table", "no table"])
def test_each_chunk_is_asked_for_once_a_report_and_again_the_next(
    table: PlaceTable | None,
) -> None:
    tables = FakePlaceTables(a=table, b=None)
    reports = front_reports(FakeErrorRecords(), tables)

    reports.report(1, report_of("a", "b", "a", "b", line=9))
    reports.report(1, report_of("a", line=9))

    assert tables.asked == ["a.js", "b.js", "a.js"]


def test_a_dropped_report_opens_no_table() -> None:
    tables = FakePlaceTables()
    reports = front_reports(FakeErrorRecords(), tables)

    for _ in range(61):
        reports.report(1, report_of("a"))

    assert len(tables.asked) == 60


def test_the_lock_is_not_held_while_a_table_is_read() -> None:
    reading = threading.Event()
    another_done = threading.Event()

    class SlowPlaceTables:
        def table_for(self, frame: Frame) -> PlaceTable | None:
            if frame.chunk == "slow.js":
                reading.set()
                another_done.wait(timeout=5)
            return None

    reports = front_reports(FakeErrorRecords(), SlowPlaceTables())
    slow = threading.Thread(target=reports.report, args=(1, report_of("slow")))
    slow.start()
    assert reading.wait(timeout=5)

    other = threading.Thread(target=reports.report, args=(2, report_of("quick")))
    other.start()
    other.join(timeout=2)
    finished_meanwhile = not other.is_alive()
    another_done.set()
    slow.join()
    other.join()

    assert finished_meanwhile

"""The report limiter and `FrontReports` over a fake ErrorRecords."""

import sys
import threading
from collections.abc import Callable, Iterator
from datetime import UTC, datetime, timedelta

import pytest

from app.error_records.application.front_reports import FrontReports, ReportLimiter
from app.error_records.application.recorder import ErrorRecorder
from app.error_records.domain.front_report import Frame, FrontReport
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
    limiter = ReportLimiter()
    fill(limiter, 1, 60)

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


def front_reports(records: FakeErrorRecords) -> FrontReports:
    return FrontReports(ErrorRecorder(records, "fedcba9", lambda: NOW), lambda: NOW)


def test_a_report_is_recorded_unmapped_with_its_own_release() -> None:
    records = FakeErrorRecords()

    front_reports(records).report(1, REPORT)

    assert records.appended == [
        ErrorRecord(NOW, "0123abc", "TypeError", "unmapped", "/sales/:id")
    ]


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

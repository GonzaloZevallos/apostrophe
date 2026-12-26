"""ErrorRecorder.start, record and record_failure over a fake ErrorRecords."""

import logging
from datetime import UTC, datetime

import pytest

from app.error_records.application.recorder import ErrorRecorder, NoErrorRecords
from app.error_records.domain.record import ErrorRecord

WHEN = datetime(2026, 12, 24, 10, 30, tzinfo=UTC)
LOGGER = "apostrophe.error_records"
NOT_STARTED = "the Error records store did not start"
NOT_KEPT = "an Error record was not kept"
SECRET = "secret /home/someone/records"


class FakeErrorRecords:
    def __init__(self) -> None:
        self.starts = 0
        self.appended: list[ErrorRecord] = []

    def start(self) -> None:
        self.starts += 1

    def append(self, record: ErrorRecord) -> None:
        self.appended.append(record)


def clock() -> datetime:
    return WHEN


def test_start_starts_the_store() -> None:
    records = FakeErrorRecords()

    ErrorRecorder(records, "0123abc", clock).start()

    assert records.starts == 1


def test_a_valid_call_appends_one_record_with_the_clock_time_and_the_release() -> None:
    records = FakeErrorRecords()

    ErrorRecorder(records, "0123abc", clock).record("ValueError", "app.main.run", "/sales")

    assert records.appended == [
        ErrorRecord(WHEN, "0123abc", "ValueError", "app.main.run", "/sales")
    ]


class FailingErrorRecords:
    def __init__(self) -> None:
        self.appends = 0

    def start(self) -> None:
        raise OSError(SECRET)

    def append(self, record: ErrorRecord) -> None:
        self.appends += 1
        raise OSError(SECRET)


def failing_clock() -> datetime:
    raise RuntimeError(SECRET)


def assert_only_the_fixed_line(caplog: pytest.LogCaptureFixture, line: str) -> None:
    (logged,) = caplog.records
    assert (logged.name, logged.levelno) == (LOGGER, logging.WARNING)
    assert logged.msg == line
    assert not logged.args
    assert logged.exc_info is None
    assert logged.stack_info is None
    assert "secret" not in caplog.text


def test_a_store_that_fails_to_start_raises_nothing_and_logs_the_fixed_line(
    caplog: pytest.LogCaptureFixture,
) -> None:
    ErrorRecorder(FailingErrorRecords(), "0123abc", clock).start()

    assert_only_the_fixed_line(caplog, NOT_STARTED)


def test_a_store_that_fails_to_append_is_called_once_and_logs_the_fixed_line(
    caplog: pytest.LogCaptureFixture,
) -> None:
    records = FailingErrorRecords()

    ErrorRecorder(records, "0123abc", clock).record("ValueError", "app.main.run", "/sales")

    assert records.appends == 1
    assert_only_the_fixed_line(caplog, NOT_KEPT)


def test_a_clock_that_fails_appends_nothing_and_logs_the_fixed_line(
    caplog: pytest.LogCaptureFixture,
) -> None:
    records = FakeErrorRecords()

    ErrorRecorder(records, "0123abc", failing_clock).record("ValueError", "app.main.run", "")

    assert records.appended == []
    assert_only_the_fixed_line(caplog, NOT_KEPT)


def test_a_rejected_record_appends_nothing_and_logs_the_fixed_line(
    caplog: pytest.LogCaptureFixture,
) -> None:
    records = FakeErrorRecords()

    ErrorRecorder(records, "0123abc", clock).record("ValueError", SECRET, "/sales")

    assert records.appended == []
    assert_only_the_fixed_line(caplog, NOT_KEPT)


class InterruptedErrorRecords:
    def start(self) -> None:
        raise KeyboardInterrupt

    def append(self, record: ErrorRecord) -> None:
        raise KeyboardInterrupt


def test_an_interrupt_is_not_swallowed() -> None:
    recorder = ErrorRecorder(InterruptedErrorRecords(), "0123abc", clock)

    with pytest.raises(KeyboardInterrupt):
        recorder.start()
    with pytest.raises(KeyboardInterrupt):
        recorder.record("ValueError", "app.main.run", "/sales")


def raising_filter(logged: logging.LogRecord) -> bool:
    raise RuntimeError(SECRET)


def test_a_log_that_fails_reaches_neither_caller() -> None:
    logger = logging.getLogger(LOGGER)
    logger.addFilter(raising_filter)
    try:
        recorder = ErrorRecorder(FailingErrorRecords(), "0123abc", clock)

        recorder.start()
        recorder.record("ValueError", "app.main.run", "/sales")
    finally:
        logger.removeFilter(raising_filter)


def test_no_error_records_accepts_both_calls_in_silence(
    caplog: pytest.LogCaptureFixture,
) -> None:
    recorder = ErrorRecorder(NoErrorRecords(), "unknown", clock)

    recorder.start()
    recorder.record("ValueError", "app.main.run", "/sales")

    assert caplog.records == []


def _a_failure() -> Exception:
    try:
        raise ValueError(SECRET)
    except ValueError as failure:
        return failure


def test_record_failure_keeps_the_class_and_the_place_with_an_empty_route(
    caplog: pytest.LogCaptureFixture,
) -> None:
    records = FakeErrorRecords()

    ErrorRecorder(records, "0123abc", clock).record_failure(_a_failure())

    assert records.appended == [ErrorRecord(WHEN, "0123abc", "ValueError", "outside-app", "")]
    assert "secret" not in repr(records.appended)
    assert caplog.records == []


def test_record_failure_over_a_store_that_fails_logs_one_line_without_the_message(
    caplog: pytest.LogCaptureFixture,
) -> None:
    records = FailingErrorRecords()

    ErrorRecorder(records, "0123abc", clock).record_failure(_a_failure())

    assert records.appends == 1
    assert_only_the_fixed_line(caplog, NOT_KEPT)


class UnreadableFailure(Exception):
    """A failure whose traceback cannot be read, so deriving its place raises."""

    def __getattribute__(self, name: str) -> object:
        if name == "__traceback__":
            raise RuntimeError(SECRET)
        return super().__getattribute__(name)


def test_record_failure_that_cannot_derive_the_place_raises_nothing_and_logs_one_line(
    caplog: pytest.LogCaptureFixture,
) -> None:
    records = FakeErrorRecords()

    ErrorRecorder(records, "0123abc", clock).record_failure(UnreadableFailure(SECRET))

    assert records.appended == []
    assert_only_the_fixed_line(caplog, NOT_KEPT)


@pytest.mark.parametrize(
    ("release", "stored"),
    [("fedcba9", "fedcba9"), (None, "0123abc")],
    ids=["its own", "the server's"],
)
def test_a_record_carries_the_release_given_or_the_server_s(
    release: str | None, stored: str
) -> None:
    records = FakeErrorRecords()

    ErrorRecorder(records, "0123abc", clock).record("TypeError", "unmapped", "", release)

    assert [record.release for record in records.appended] == [stored]

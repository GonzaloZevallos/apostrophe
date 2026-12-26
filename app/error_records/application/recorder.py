"""Recording an Error record without ever making an unexpected error worse.

`ErrorRecorder` never lets an `Exception` out. A store that does not start, or a record
that is not kept, leaves one constant `WARNING` line with nothing about the failure, and
is neither retried nor recorded. The line is logged after the `except` block, so a log
handler that fails has no store exception to print.
"""

import contextlib
import logging
from collections.abc import Callable
from datetime import datetime
from typing import Protocol

from app.error_records.application.place import place_of
from app.error_records.domain.record import ErrorRecord

Clock = Callable[[], datetime]

_LOG = logging.getLogger("apostrophe.error_records")
_NOT_STARTED = "the Error records store did not start"
_NOT_KEPT = "an Error record was not kept"


class ErrorRecords(Protocol):
    def start(self) -> None:
        """Makes the store ready to append to."""
        ...

    def append(self, record: ErrorRecord) -> None: ...


class NoErrorRecords:
    """For an app with no records directory configured: keeps nothing."""

    def start(self) -> None:
        pass

    def append(self, record: ErrorRecord) -> None:
        pass


class ErrorRecorder:
    def __init__(self, records: ErrorRecords, release: str, clock: Clock) -> None:
        self._records = records
        self._release = release
        self._clock = clock

    def start(self) -> None:
        try:
            self._records.start()
            return
        except Exception:
            pass
        with contextlib.suppress(Exception):
            _LOG.warning(_NOT_STARTED)

    def record(self, kind: str, place: str, route: str, release: str | None = None) -> None:
        """`release` is for an error of another build than this server's; None is ours."""
        try:
            when = self._clock()
            of = self._release if release is None else release
            self._records.append(ErrorRecord(when, of, kind, place, route))
            return
        except Exception:
            pass
        with contextlib.suppress(Exception):
            _LOG.warning(_NOT_KEPT)

    def record_failure(self, failure: Exception, route: str = "") -> None:
        """A record of an exception: its class name and its place, never its text."""
        try:
            kind, place = type(failure).__name__, place_of(failure)
        except Exception:
            pass
        else:
            self.record(kind, place, route)
            return
        with contextlib.suppress(Exception):
            _LOG.warning(_NOT_KEPT)

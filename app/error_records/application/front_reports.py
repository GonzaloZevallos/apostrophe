"""Turning a Front report into an Error record, within a limit, so the front can never
fill the disk. The limit is of the reports accepted, not of the records kept."""

import threading
from collections import deque
from datetime import datetime, timedelta

from app.error_records.application.recorder import Clock, ErrorRecorder
from app.error_records.domain.front_report import FrontReport

_PER_BUSINESS = 60
_PER_INSTALLATION = 300
_BUSINESS_WINDOW = timedelta(minutes=10)
_INSTALLATION_WINDOW = timedelta(hours=1)
# Nothing maps a frame to a place in the code, so every Front report has this one.
_PLACE = "unmapped"


class ReportLimiter:
    """A sliding window over one queue of the reports accepted in the last hour."""

    def __init__(self) -> None:
        self._accepted: deque[tuple[datetime, int]] = deque()

    def admits(self, business_id: int, now: datetime) -> bool:
        # An entry dated later than `now` means the clock stepped backwards: it is
        # forgotten, or it would hold the window shut until the clock caught up.
        self._accepted = deque(
            (instant, owner)
            for instant, owner in self._accepted
            if timedelta() <= now - instant < _INSTALLATION_WINDOW
        )
        of_business = sum(
            owner == business_id and now - instant < _BUSINESS_WINDOW
            for instant, owner in self._accepted
        )
        if len(self._accepted) >= _PER_INSTALLATION or of_business >= _PER_BUSINESS:
            return False
        self._accepted.append((now, business_id))
        return True


class FrontReports:
    """Records a checked Front report if the limit admits it. The Business is only the
    limit's key, and the frames are not stored."""

    def __init__(self, recorder: ErrorRecorder, clock: Clock) -> None:
        self._recorder = recorder
        self._clock = clock
        self._limiter = ReportLimiter()
        self._lock = threading.Lock()

    def report(self, business_id: int, front_report: FrontReport) -> None:
        # The lock never covers the write: a slow disk must not queue every report.
        with self._lock:
            admitted = self._limiter.admits(business_id, self._clock())
        if admitted:
            self._recorder.record(
                front_report.kind, _PLACE, front_report.route, front_report.release
            )

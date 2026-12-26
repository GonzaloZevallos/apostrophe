"""Turning a Front report into an Error record, within a limit, so the front can never
fill the disk. The limit is of the reports accepted, not of the records kept."""

import threading
from collections import deque
from datetime import datetime, timedelta
from typing import Protocol

from app.error_records.application.recorder import Clock, ErrorRecorder
from app.error_records.domain.front_report import Frame, FrontReport
from app.error_records.domain.place_table import PlaceTable, chosen_place, is_client_place

_PER_BUSINESS = 60
_PER_INSTALLATION = 300
_BUSINESS_WINDOW = timedelta(minutes=10)
_INSTALLATION_WINDOW = timedelta(hours=1)


class PlaceTables(Protocol):
    def table_for(self, frame: Frame) -> PlaceTable | None:
        """The place table of the frame's chunk, or None when there is none. It may
        raise on one that cannot be read."""
        ...


class NoPlaceTables:
    """For an app with no place tables directory configured: has none."""

    def table_for(self, frame: Frame) -> PlaceTable | None:
        return None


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
    limit's key. The frames are not stored: they only say which place the record names."""

    def __init__(self, recorder: ErrorRecorder, clock: Clock, place_tables: PlaceTables) -> None:
        self._recorder = recorder
        self._clock = clock
        self._place_tables = place_tables
        self._limiter = ReportLimiter()
        self._lock = threading.Lock()

    def report(self, business_id: int, front_report: FrontReport) -> None:
        # The lock never covers a read or the write: a slow disk must not queue every report.
        with self._lock:
            admitted = self._limiter.admits(business_id, self._clock())
        if admitted:
            place = self._place_of(front_report.frames)
            self._recorder.record(
                front_report.kind, place, front_report.route, front_report.release
            )

    def _place_of(self, frames: tuple[Frame, ...]) -> str:
        # By chunk, for this report only; None is also a chunk with no usable table.
        tables: dict[str, PlaceTable | None] = {}
        places: list[str] = []
        for frame in frames:
            try:
                if frame.chunk not in tables:
                    # Set first, so a table that fails is not asked for again.
                    tables[frame.chunk] = None
                    tables[frame.chunk] = self._place_tables.table_for(frame)
                table = tables[frame.chunk]
                place = None if table is None else table.place_at(frame.line, frame.column)
            except Exception:
                # Never the caller's problem, and no log line: it would carry the
                # request's values. The frame does not resolve.
                continue
            if place is not None:
                places.append(place)
                if not is_client_place(place):
                    break
        return chosen_place(places)

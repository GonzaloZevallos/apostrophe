"""The `ErrorRecords` port over capped files on the installation's machine
(docs/adr/20261224-error-records-live-in-capped-files-on-the-installations-machine-never-in-a-table.md).

A directory holds segments `errors-000001.jsonl`, ..., one record per line, and `since`,
the time from which the records are kept. Segments are never renamed. The lock covers
threads only, so one process uses a directory. Nothing is `fsync`ed. The store raises on
an I/O failure; `ErrorRecorder` is what never does.

`FileErrorRecordsReader` is the `ErrorRecordsReader` port over the same files: it only reads,
so it takes no lock and creates or changes nothing.
"""

import json
import os
import re
import threading
from dataclasses import dataclass
from datetime import datetime, timedelta
from pathlib import Path

from app.error_records.application.list_errors import StoredRecords
from app.error_records.application.recorder import Clock
from app.error_records.domain.record import ErrorRecord

_SINCE = "since"
# Canonical names only, so a number names exactly one file.
_SEGMENT = re.compile(r"errors-([0-9]{6}|[1-9][0-9]{6,})\.jsonl")


def _encode(record: ErrorRecord) -> bytes:
    fields = {
        "when": record.when.isoformat(),
        "release": record.release,
        "kind": record.kind,
        "place": record.place,
        "route": record.route,
    }
    return (json.dumps(fields) + "\n").encode("ascii")


def _decode(line: bytes) -> ErrorRecord | None:
    """The record a line holds, or None when it is unreadable."""
    try:
        fields = json.loads(line)
        return ErrorRecord(
            datetime.fromisoformat(fields["when"]),
            fields["release"],
            fields["kind"],
            fields["place"],
            fields["route"],
        )
    except Exception:
        return None


def _segments(directory: Path) -> list[tuple[int, Path]]:
    """Each segment with its number, lowest first. A missing directory raises."""
    return sorted(
        (int(named[1]), path)
        for path in directory.iterdir()
        if (named := _SEGMENT.fullmatch(path.name))
    )


def _oldest_time(segments: list[tuple[int, Path]]) -> datetime | None:
    """The earliest time in the lowest segment that has a readable record."""
    for _, path in segments:
        records = (_decode(line) for line in path.read_bytes().split(b"\n"))
        times = [record.when for record in records if record is not None]
        if times:
            return min(times)
    return None


def _end_the_last_line(segments: list[tuple[int, Path]]) -> None:
    """Gives a line torn by a crash or a short write its newline, so the next one is whole."""
    if not segments:
        return
    _, last = segments[-1]
    content = last.read_bytes()
    if content and not content.endswith(b"\n"):
        _write(last, os.O_APPEND, b"\n")


def _write(path: Path, flags: int, data: bytes) -> None:
    """One `os.write` of the whole of `data`, into a file made 0600."""
    descriptor = os.open(path, os.O_WRONLY | os.O_CREAT | flags, 0o600)
    try:
        if os.write(descriptor, data) != len(data):
            raise OSError("short write")
    finally:
        os.close(descriptor)


def _read_since(directory: Path) -> datetime | None:
    """The time `since` holds; None when it cannot be read or does not hold a UTC one."""
    try:
        when = datetime.fromisoformat((directory / _SINCE).read_text(encoding="ascii").strip())
    except Exception:
        return None
    # No offset (`None`) and any other offset are both unreadable: nothing is converted.
    return when if when.utcoffset() == timedelta(0) else None


def _write_since(directory: Path, when: datetime) -> None:
    temporary = directory / "since.tmp"
    _write(temporary, os.O_TRUNC, when.isoformat().encode("ascii"))
    os.replace(temporary, directory / _SINCE)


class FileErrorRecords:
    def __init__(
        self,
        directory: Path,
        clock: Clock,
        max_segment_bytes: int = 1_000_000,
        max_segments: int = 10,
    ) -> None:
        self._directory = directory
        self._clock = clock
        self._max_segment_bytes = max_segment_bytes
        self._max_segments = max_segments
        self._lock = threading.Lock()
        self._opened = False

    def start(self) -> None:
        with self._lock:
            self._opened = False
            self._open(self._directory.expanduser())
            self._opened = True

    def append(self, record: ErrorRecord) -> None:
        line = _encode(record)
        with self._lock:
            # Set again only on success: after any failure the next append reopens.
            opened, self._opened = self._opened, False
            directory = self._directory.expanduser()
            if not opened:
                self._open(directory)
            self._write_line(directory, line)
            self._opened = True

    def _open(self, directory: Path) -> None:
        if not directory.is_dir():
            directory.mkdir(mode=0o700, parents=True)
            os.chmod(directory, 0o700)
        segments = self._drop_oldest(directory, _segments(directory), self._max_segments)
        _end_the_last_line(segments)
        if _read_since(directory) is None:
            _write_since(directory, _oldest_time(segments) or self._clock())

    def _drop_oldest(
        self, directory: Path, segments: list[tuple[int, Path]], keep: int
    ) -> list[tuple[int, Path]]:
        """Deletes all but the last `keep` segments and answers those. `since` is written
        before the first deletion, so a crash in between understates coverage."""
        excess = len(segments) - keep
        if excess <= 0:
            return segments
        dropped, kept = segments[:excess], segments[excess:]
        covered = _oldest_time(kept) or self._clock()
        current = _read_since(directory)
        _write_since(directory, covered if current is None else max(current, covered))
        for _, path in dropped:
            path.unlink()
        return kept

    def _write_line(self, directory: Path, line: bytes) -> None:
        if len(line) > self._max_segment_bytes:
            raise ValueError("an Error record line is larger than a segment")
        segments = _segments(directory)
        number = segments[-1][0] if segments else 1
        if segments and segments[-1][1].stat().st_size + len(line) > self._max_segment_bytes:
            self._drop_oldest(directory, segments, self._max_segments - 1)
            number += 1
        _write(directory / f"errors-{number:06d}.jsonl", os.O_APPEND, line)


@dataclass(frozen=True)
class _SegmentRead:
    """What one attempt to read a segment gave."""

    records: tuple[ErrorRecord, ...] = ()
    has_damaged_line: bool = False
    is_unopened: bool = False
    has_torn_tail: bool = False
    """The last line has no newline and does not decode."""


def _read_segment(path: Path) -> _SegmentRead:
    try:
        content = path.read_bytes()
    except FileNotFoundError:
        return _SegmentRead()  # Rotated away since the listing.
    except OSError:
        return _SegmentRead(is_unopened=True)
    lines = content.split(b"\n")
    if not lines[-1]:
        lines.pop()  # After the final newline, or all there is in an empty segment.
    decoded = [_decode(line) for line in lines]
    return _SegmentRead(
        tuple(record for record in decoded if record is not None),
        has_damaged_line=None in decoded,
        has_torn_tail=bool(decoded) and decoded[-1] is None and not content.endswith(b"\n"),
    )


class FileErrorRecordsReader:
    def __init__(self, directory: Path) -> None:
        self._directory = directory

    def read(self) -> StoredRecords:
        directory = self._directory.expanduser()
        paths = [path for _, path in _segments(directory)]
        reads = [_read_segment(path) for path in paths]
        if reads and reads[-1].has_torn_tail:
            # An append may be in flight: the second attempt replaces the first whole.
            reads[-1] = _read_segment(paths[-1])
        # `since` last: read earlier, it could claim older coverage than the records.
        return StoredRecords(
            tuple(record for read in reads for record in read.records),
            _read_since(directory),
            any(read.has_damaged_line for read in reads),
            any(read.is_unopened for read in reads),
        )

"""The file reader's `read`, over the files the store writes."""

import json
import stat
from datetime import UTC, datetime, timedelta
from pathlib import Path

import pytest

from app.error_records.adapters.file_store import FileErrorRecords, FileErrorRecordsReader
from app.error_records.application.list_errors import StoredRecords
from app.error_records.domain.record import ErrorRecord

NOW = datetime(2026, 12, 24, 10, 30, tzinfo=UTC)
FIRST = "errors-000001.jsonl"
SECOND = "errors-000002.jsonl"


def record(minute: int = 0) -> ErrorRecord:
    when = NOW + timedelta(minutes=minute)
    return ErrorRecord(when, "0123abc", "ValueError", "app.main.run", "/sales")


def line(minute: int = 0) -> bytes:
    """`record(minute)` as the store writes it, without its newline."""
    fields = {
        "when": record(minute).when.isoformat(),
        "release": "0123abc",
        "kind": "ValueError",
        "place": "app.main.run",
        "route": "/sales",
    }
    return json.dumps(fields).encode("ascii")


TORN = line(9)[:20]


def store(directory: Path, **segments: bytes) -> None:
    """A store of the given segments, as `one=...`, `two=...`, kept since `NOW`."""
    numbers = {"one": FIRST, "two": SECOND}
    (directory / "since").write_text(NOW.isoformat(), encoding="ascii")
    for number, content in segments.items():
        (directory / numbers[number]).write_bytes(content)


def read(directory: Path) -> StoredRecords:
    return FileErrorRecordsReader(directory).read()


def answer_reads(
    monkeypatch: pytest.MonkeyPatch, name: str, *answers: bytes | OSError
) -> list[str]:
    """Makes the first reads of the segment `name` give `answers`, one each. Returns the
    list that fills with the name of every file read as bytes."""
    real = Path.read_bytes
    pending = list(answers)
    names: list[str] = []

    def read_bytes(path: Path) -> bytes:
        names.append(path.name)
        if path.name != name or not pending:
            return real(path)
        answer = pending.pop(0)
        if isinstance(answer, OSError):
            raise answer
        return answer

    monkeypatch.setattr(Path, "read_bytes", read_bytes)
    return names


def test_records_kept_before_a_second_start_are_read_in_file_order(tmp_path: Path) -> None:
    written = [record(minute) for minute in (3, 1, 2)]
    first = FileErrorRecords(tmp_path, lambda: NOW, max_segment_bytes=len(line()) * 2 + 2)
    first.start()
    for each in written:
        first.append(each)
    FileErrorRecords(tmp_path, lambda: NOW + timedelta(days=1)).start()

    assert read(tmp_path) == StoredRecords(tuple(written), NOW, False, False)
    assert (tmp_path / SECOND).exists()


@pytest.mark.parametrize(
    "damaged",
    [
        b"",
        b"not a record",
        b"\xff\xfe",
        b'{"when": "2026-12-24T10:30:00+00:00"}',
        line().replace(b"/sales", b"/sales/17"),
    ],
)
def test_a_line_that_does_not_decode_is_damage(tmp_path: Path, damaged: bytes) -> None:
    store(tmp_path, one=b"\n".join([line(1), damaged, line(2), b""]))

    assert read(tmp_path) == StoredRecords((record(1), record(2)), NOW, True, False)


def test_an_unterminated_tail_that_decodes_is_a_record(tmp_path: Path) -> None:
    store(tmp_path, one=line(1) + b"\n" + line(2))

    assert read(tmp_path) == StoredRecords((record(1), record(2)), NOW, False, False)


def test_a_torn_tail_in_the_highest_segment_is_read_once_more_then_is_damage(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    store(tmp_path, one=line(1) + b"\n", two=line(2) + b"\n" + TORN)
    names = answer_reads(monkeypatch, SECOND)

    assert read(tmp_path) == StoredRecords((record(1), record(2)), NOW, True, False)
    assert names == [FIRST, SECOND, SECOND]


def test_a_torn_tail_in_a_lower_segment_is_damage_at_once(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    store(tmp_path, one=line(1) + b"\n" + TORN, two=line(2) + b"\n")
    names = answer_reads(monkeypatch, FIRST)

    assert read(tmp_path) == StoredRecords((record(1), record(2)), NOW, True, False)
    assert names == [FIRST, SECOND]


def test_a_second_read_that_completes_the_tail_replaces_the_first(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    store(tmp_path, one=line(1) + b"\n" + line(9) + b"\n")
    answer_reads(monkeypatch, FIRST, line(1) + b"\n" + TORN)

    assert read(tmp_path) == StoredRecords((record(1), record(9)), NOW, False, False)


@pytest.mark.parametrize(
    ("failure", "is_unopened"), [(FileNotFoundError(), False), (PermissionError(), True)]
)
def test_a_second_read_that_fails_leaves_nothing_of_the_first(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, failure: OSError, is_unopened: bool
) -> None:
    store(tmp_path, one=b"")
    answer_reads(monkeypatch, FIRST, line(1) + b"\n" + TORN, failure)

    assert read(tmp_path) == StoredRecords((), NOW, False, is_unopened)


def test_a_segment_that_vanishes_is_skipped(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    store(tmp_path, one=line(1) + b"\n", two=line(2) + b"\n")
    answer_reads(monkeypatch, FIRST, FileNotFoundError())

    assert read(tmp_path) == StoredRecords((record(2),), NOW, False, False)


def test_a_segment_that_cannot_be_opened_is_marked_and_the_rest_are_read(
    tmp_path: Path,
) -> None:
    store(tmp_path, two=line(2) + b"\n")
    (tmp_path / FIRST).mkdir()

    assert read(tmp_path) == StoredRecords((record(2),), NOW, False, True)


@pytest.mark.parametrize(("lower", "records"), [(None, ()), (line(1) + b"\n", (record(1),))])
def test_an_empty_highest_segment_is_not_damage(
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
    lower: bytes | None,
    records: tuple[ErrorRecord, ...],
) -> None:
    store(tmp_path, two=b"")
    if lower is not None:
        store(tmp_path, one=lower)
    names = answer_reads(monkeypatch, SECOND)

    assert read(tmp_path) == StoredRecords(records, NOW, False, False)
    assert names.count(SECOND) == 1


@pytest.mark.parametrize("content", [None, b"", b"yesterday", b"2026-12-24T10:30:00", b"\xff"])
def test_a_missing_or_unusable_since_is_none(tmp_path: Path, content: bytes | None) -> None:
    if content is not None:
        (tmp_path / "since").write_bytes(content)

    assert read(tmp_path) == StoredRecords((), None, False, False)


def test_since_is_read_after_every_segment_the_second_read_included(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    store(tmp_path, one=line(1) + b"\n" + TORN)
    real = Path.read_bytes
    reads: list[str] = []

    def read_bytes(path: Path) -> bytes:
        reads.append(path.name)
        later = NOW + timedelta(hours=len(reads))
        (tmp_path / "since").write_text(later.isoformat(), encoding="ascii")
        return real(path)

    monkeypatch.setattr(Path, "read_bytes", read_bytes)

    assert read(tmp_path).since == NOW + timedelta(hours=2)


def test_the_directory_is_expanded_when_reading(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    reader = FileErrorRecordsReader(Path("~/records"))
    monkeypatch.setenv("HOME", str(tmp_path))
    (tmp_path / "records").mkdir()
    store(tmp_path / "records", one=line(1) + b"\n")

    assert reader.read() == StoredRecords((record(1),), NOW, False, False)


def snapshot(directory: Path) -> dict[str, tuple[int, bytes]]:
    """The mode and content of the directory and of every file in it."""
    return {
        path.name: (stat.S_IMODE(path.stat().st_mode), path.read_bytes() if path.is_file() else b"")
        for path in (directory, *directory.iterdir())
    }


def test_reading_leaves_every_file_as_it_was(tmp_path: Path) -> None:
    store(tmp_path, one=line(1) + b"\nnot a record\n", two=TORN)
    (tmp_path / "since").write_text("unusable", encoding="ascii")
    (tmp_path / SECOND).chmod(0o640)
    before = snapshot(tmp_path)

    read(tmp_path)

    assert snapshot(tmp_path) == before


def test_a_missing_directory_raises_and_stays_missing(tmp_path: Path) -> None:
    with pytest.raises(OSError):
        read(tmp_path / "records")

    assert list(tmp_path.iterdir()) == []

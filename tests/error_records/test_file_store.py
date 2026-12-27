"""The file store's `start` and `append`, observed through its files."""

import json
import os
import shutil
import stat
import threading
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime, timedelta
from pathlib import Path

import pytest

from app.error_records.adapters.file_store import FileErrorRecords
from app.error_records.application.recorder import ErrorRecorder
from app.error_records.domain.record import ErrorRecord

NOW = datetime(2026, 12, 24, 10, 30, tzinfo=UTC)
# The length of the line of every `record(minute)` for a minute under 30.
LINE = len(
    b'{"when": "2026-12-24T10:30:00+00:00", "release": "0123abc", "kind": "ValueError", '
    b'"place": "app.main.run", "route": "/sales"}\n'
)


class Clock:
    def __init__(self) -> None:
        self.now = NOW

    def __call__(self) -> datetime:
        return self.now


def mode(path: Path) -> int:
    return stat.S_IMODE(path.stat().st_mode)


def since(directory: Path) -> datetime:
    return datetime.fromisoformat((directory / "since").read_text(encoding="ascii"))


def record(minute: int = 0) -> ErrorRecord:
    """Every one of them encodes to a line of the same length."""
    when = NOW + timedelta(minutes=minute)
    return ErrorRecord(when, "0123abc", "ValueError", "app.main.run", "/sales")


def names(directory: Path) -> list[str]:
    return sorted(path.name for path in directory.glob("errors-*"))


def lines(directory: Path) -> list[bytes]:
    return [
        part for name in names(directory) for part in (directory / name).read_bytes().split(b"\n")
    ]


def kept(directory: Path) -> list[datetime]:
    """The time of every readable line, in file order."""
    times = []
    for line in lines(directory):
        try:
            times.append(datetime.fromisoformat(json.loads(line)["when"]))
        except ValueError:
            continue
    return times


def at(*minutes: int) -> list[datetime]:
    return [NOW + timedelta(minutes=minute) for minute in minutes]


def test_building_the_store_touches_no_file(tmp_path: Path) -> None:
    FileErrorRecords(tmp_path / "records", Clock())

    assert list(tmp_path.iterdir()) == []


def test_start_creates_the_directory_0700_and_since_0600(tmp_path: Path) -> None:
    directory = tmp_path / "parent" / "records"
    previous = os.umask(0o022)
    try:
        FileErrorRecords(directory, Clock()).start()
    finally:
        os.umask(previous)

    assert mode(directory) == 0o700
    assert mode(directory / "since") == 0o600
    assert since(directory) == NOW
    assert [path.name for path in directory.iterdir()] == ["since"]


def test_an_existing_directory_keeps_its_mode_and_is_used(tmp_path: Path) -> None:
    directory = tmp_path / "records"
    directory.mkdir()
    directory.chmod(0o755)

    FileErrorRecords(directory, Clock()).start()

    assert mode(directory) == 0o755
    assert since(directory) == NOW


def test_a_second_start_keeps_since(tmp_path: Path) -> None:
    clock = Clock()
    FileErrorRecords(tmp_path, clock).start()
    clock.now = NOW + timedelta(days=1)

    FileErrorRecords(tmp_path, clock).start()

    assert since(tmp_path) == NOW


def test_append_opens_the_store_and_writes_one_line_of_the_record_fields(tmp_path: Path) -> None:
    FileErrorRecords(tmp_path, Clock()).append(record())

    written = (tmp_path / "errors-000001.jsonl").read_bytes()
    assert written.endswith(b"\n")
    assert written.count(b"\n") == 1
    assert json.loads(written) == {
        "when": "2026-12-24T10:30:00+00:00",
        "release": "0123abc",
        "kind": "ValueError",
        "place": "app.main.run",
        "route": "/sales",
    }
    assert mode(tmp_path / "errors-000001.jsonl") == 0o600


def test_a_second_start_keeps_earlier_records(tmp_path: Path) -> None:
    FileErrorRecords(tmp_path, Clock()).append(record(1))
    second = FileErrorRecords(tmp_path, Clock())

    second.start()
    second.start()
    second.append(record(2))

    assert kept(tmp_path) == at(1, 2)


@pytest.mark.parametrize(
    "content",
    [None, b"", b"yesterday", b"2026-12-24T10:30:00", b"\xff\xfe", b"9999-12-31T23:59:59-05:00"],
    ids=["missing", "empty", "text", "no-offset", "not-ascii", "not-utc"],
)
def test_a_missing_or_unreadable_since_is_rebuilt_from_the_oldest_readable_record(
    tmp_path: Path, content: bytes | None
) -> None:
    store = FileErrorRecords(tmp_path, Clock())
    store.append(record(5))
    store.append(record(2))
    if content is None:
        (tmp_path / "since").unlink()
    else:
        (tmp_path / "since").write_bytes(content)

    FileErrorRecords(tmp_path, Clock()).start()

    assert since(tmp_path) == at(2)[0]


@pytest.mark.parametrize(
    "torn",
    [
        b'{"when": "2026-12',
        b"\x00\x00\x00",
        b"[" * 100_000,
        b'{"when": "2026-12-24T01:00:00+00:00"}',
    ],
    ids=["cut", "nulls", "nested", "fields-missing"],
)
def test_a_torn_last_line_damages_only_itself(tmp_path: Path, torn: bytes) -> None:
    FileErrorRecords(tmp_path, Clock()).append(record(1))
    with (tmp_path / "errors-000001.jsonl").open("ab") as segment:
        segment.write(torn)
    (tmp_path / "since").unlink()
    store = FileErrorRecords(tmp_path, Clock())

    store.start()
    repaired = (tmp_path / "errors-000001.jsonl").read_bytes()
    store.append(record(2))

    assert repaired.endswith(torn + b"\n")
    assert since(tmp_path) == at(1)[0]
    after = (tmp_path / "errors-000001.jsonl").read_bytes()
    assert after.startswith(repaired)
    assert json.loads(after.removeprefix(repaired))["when"] == "2026-12-24T10:32:00+00:00"


def test_an_append_that_wrote_short_damages_only_its_own_line(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    store = FileErrorRecords(tmp_path, Clock())
    store.append(record(1))
    write = os.write

    with monkeypatch.context() as patch:
        patch.setattr(os, "write", lambda fd, data: write(fd, data[: len(data) // 2]))
        with pytest.raises(OSError, match="^short write$"):
            store.append(record(2))
    store.append(record(3))

    assert kept(tmp_path) == at(1, 3)
    assert len(lines(tmp_path)) == 4  # two whole, the torn one, and the empty end


def test_a_leftover_since_tmp_does_no_harm(tmp_path: Path) -> None:
    (tmp_path / "since.tmp").write_bytes(b"a longer leftover of a write that never ended")

    FileErrorRecords(tmp_path, Clock()).start()

    assert since(tmp_path) == NOW
    assert not (tmp_path / "since.tmp").exists()


def test_a_short_write_of_since_leaves_the_old_one_in_place(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    (tmp_path / "since").write_bytes(b"unreadable, so the start rewrites it")
    write = os.write

    with monkeypatch.context() as patch:
        patch.setattr(os, "write", lambda fd, data: write(fd, data[:4]))
        with pytest.raises(OSError, match="^short write$"):
            FileErrorRecords(tmp_path, Clock()).start()

    assert (tmp_path / "since").read_bytes() == b"unreadable, so the start rewrites it"


def test_a_directory_removed_between_two_appends_loses_only_the_first(tmp_path: Path) -> None:
    directory = tmp_path / "records"
    store = FileErrorRecords(directory, Clock())
    store.append(record(1))
    shutil.rmtree(directory)

    with pytest.raises(FileNotFoundError):
        store.append(record(2))
    store.append(record(3))

    assert kept(directory) == at(3)
    assert since(directory) == NOW


def two_line_segments(directory: Path, clock: Clock, max_segments: int = 2) -> FileErrorRecords:
    return FileErrorRecords(directory, clock, max_segment_bytes=2 * LINE, max_segments=max_segments)


def test_a_line_that_fills_the_segment_exactly_stays_and_the_next_one_rotates(
    tmp_path: Path,
) -> None:
    store = two_line_segments(tmp_path, Clock())

    for minute in (1, 2, 3):
        store.append(record(minute))

    assert names(tmp_path) == ["errors-000001.jsonl", "errors-000002.jsonl"]
    assert (tmp_path / "errors-000001.jsonl").stat().st_size == 2 * LINE
    assert (tmp_path / "errors-000002.jsonl").stat().st_size == LINE


def test_the_cap_drops_the_oldest_segment_and_since_moves_to_the_oldest_record_kept(
    tmp_path: Path,
) -> None:
    store = two_line_segments(tmp_path, Clock())
    (tmp_path / "notes.txt").write_bytes(b"not a segment")

    for minute in range(1, 8):
        store.append(record(minute))

    assert names(tmp_path) == ["errors-000003.jsonl", "errors-000004.jsonl"]
    assert kept(tmp_path) == at(5, 6, 7)
    assert since(tmp_path) == at(5)[0]
    assert (tmp_path / "notes.txt").read_bytes() == b"not a segment"


def test_a_drop_never_moves_since_back(tmp_path: Path) -> None:
    store = two_line_segments(tmp_path, Clock())
    store.start()
    later = NOW + timedelta(days=1)
    (tmp_path / "since").write_text(later.isoformat(), encoding="ascii")

    for minute in range(1, 6):
        store.append(record(minute))

    assert names(tmp_path) == ["errors-000002.jsonl", "errors-000003.jsonl"]
    assert since(tmp_path) == later


@pytest.mark.parametrize("how", ["start", "rotation"])
def test_since_is_written_before_a_segment_is_deleted(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, how: str
) -> None:
    store = two_line_segments(tmp_path, Clock())
    for minute in (1, 2, 3, 4):
        store.append(record(minute))

    def unlink(path: Path, missing_ok: bool = False) -> None:
        raise OSError("cannot delete")

    with monkeypatch.context() as patch:
        patch.setattr(Path, "unlink", unlink)
        with pytest.raises(OSError, match="^cannot delete$"):
            if how == "start":
                two_line_segments(tmp_path, Clock(), max_segments=1).start()
            else:
                store.append(record(5))

    assert since(tmp_path) == at(3)[0]
    assert kept(tmp_path) == at(1, 2, 3, 4)


def test_a_start_with_a_smaller_cap_prunes_and_moves_since(tmp_path: Path) -> None:
    store = two_line_segments(tmp_path, Clock(), max_segments=3)
    for minute in range(1, 6):
        store.append(record(minute))

    two_line_segments(tmp_path, Clock(), max_segments=2).start()

    assert names(tmp_path) == ["errors-000002.jsonl", "errors-000003.jsonl"]
    assert since(tmp_path) == at(3)[0]


def test_a_drop_that_keeps_no_readable_record_sets_since_to_now(tmp_path: Path) -> None:
    clock = Clock()
    store = two_line_segments(tmp_path, clock)
    store.append(record(1))
    (tmp_path / "errors-000002.jsonl").write_bytes(b"torn")
    (tmp_path / "errors-000003.jsonl").write_bytes(b"torn\n")
    clock.now = NOW + timedelta(days=1)

    two_line_segments(tmp_path, clock).start()

    assert names(tmp_path) == ["errors-000002.jsonl", "errors-000003.jsonl"]
    assert since(tmp_path) == NOW + timedelta(days=1)


def test_a_line_larger_than_a_segment_raises_and_deletes_nothing(tmp_path: Path) -> None:
    store = two_line_segments(tmp_path, Clock(), max_segments=1)
    store.append(record(1))
    large = ErrorRecord(NOW, "0123abc", "ValueError", "a" * 2 * LINE, "/sales")

    with pytest.raises(ValueError, match="^an Error record line is larger than a segment$"):
        store.append(large)

    assert names(tmp_path) == ["errors-000001.jsonl"]
    assert kept(tmp_path) == at(1)


def test_the_default_limits_are_1_000_000_bytes_and_10_segments(tmp_path: Path) -> None:
    for number in range(1, 12):
        (tmp_path / f"errors-{number:06d}.jsonl").write_bytes(b"\n")
    store = FileErrorRecords(tmp_path, Clock())
    store.start()
    assert names(tmp_path)[0] == "errors-000002.jsonl"
    last = tmp_path / "errors-000011.jsonl"
    last.write_bytes(b"x" * (1_000_000 - LINE - 1) + b"\n")

    store.append(record(1))
    assert last.stat().st_size == 1_000_000
    store.append(record(2))

    assert last.stat().st_size == 1_000_000
    assert len(names(tmp_path)) == 10
    assert names(tmp_path)[-1] == "errors-000012.jsonl"


def test_parallel_appends_keep_every_line_whole_and_lose_none(tmp_path: Path) -> None:
    store = FileErrorRecords(tmp_path, Clock(), max_segment_bytes=3 * LINE, max_segments=100)
    together = threading.Barrier(8)

    def append_twenty() -> None:
        together.wait()
        for _ in range(20):
            store.append(record(1))

    with ThreadPoolExecutor(max_workers=8) as pool:
        for done in [pool.submit(append_twenty) for _ in range(8)]:
            done.result()

    assert kept(tmp_path) == at(*[1] * 160)
    assert all((tmp_path / name).stat().st_size <= 3 * LINE for name in names(tmp_path))


def test_the_recorder_logs_only_its_fixed_line_over_an_unusable_directory(
    tmp_path: Path, caplog: pytest.LogCaptureFixture
) -> None:
    directory = tmp_path / "records"
    directory.write_bytes(b"a regular file in the directory's place")
    recorder = ErrorRecorder(FileErrorRecords(directory, Clock()), "0123abc", Clock())

    recorder.start()
    recorder.record("ValueError", "app.main.run", "/sales")

    assert [(logged.getMessage(), logged.exc_info) for logged in caplog.records] == [
        ("the Error records store did not start", None),
        ("an Error record was not kept", None),
    ]
    assert str(tmp_path) not in caplog.text

    directory.unlink()
    recorder.record("ValueError", "app.main.run", "/sales")

    assert kept(directory) == at(0)
    assert len(caplog.records) == 2

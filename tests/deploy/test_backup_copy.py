"""`scripts.backup_copy.snapshot` and `check_source` over real SQLite files in temporary
directories: neither changes the source's main file, and every error they classify comes from
SQLite itself.
"""

from __future__ import annotations

import os
import shutil
import sqlite3
import stat
import time
from collections.abc import Callable, Iterator
from contextlib import closing, contextmanager
from pathlib import Path
from types import SimpleNamespace

import pytest

from scripts import backup_copy
from scripts.backup_copy import SourceBusy, SourceUnusable, check_source, snapshot

SCHEMA = """
CREATE TABLE customer (id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE);
CREATE TABLE sale (
    id INTEGER PRIMARY KEY,
    customer_id INTEGER NOT NULL REFERENCES customer (id),
    amount INTEGER NOT NULL CHECK (amount > 0)
);
CREATE INDEX ix_sale_customer_id ON sale (customer_id);
"""


def _later() -> float:
    return time.monotonic() + 30


def _create(path: Path) -> None:
    with closing(sqlite3.connect(path)) as connection:
        connection.executescript(SCHEMA)
        connection.execute("INSERT INTO customer VALUES (1, 'Vivero Sur')")
        connection.execute("INSERT INTO sale VALUES (1, 1, 100)")
        connection.commit()


def _schema(path: Path) -> list[tuple[str, str, str | None]]:
    with closing(sqlite3.connect(path)) as connection:
        return connection.execute(
            "SELECT type, name, sql FROM sqlite_master ORDER BY type, name"
        ).fetchall()


def _sales(path: Path) -> list[tuple[int, int, int]]:
    with closing(sqlite3.connect(path)) as connection:
        return connection.execute("SELECT id, customer_id, amount FROM sale ORDER BY id").fetchall()


@contextmanager
def _wal_writer(path: Path) -> Iterator[sqlite3.Connection]:
    """An open writer whose committed customer and sale exist only in `-wal`."""
    with closing(sqlite3.connect(path)) as connection:
        connection.execute("PRAGMA journal_mode=wal")
        connection.executescript(SCHEMA)
        connection.execute("PRAGMA wal_checkpoint(truncate)")
        connection.execute("PRAGMA wal_autocheckpoint=0")
        connection.execute("INSERT INTO customer VALUES (1, 'Vivero Sur')")
        connection.execute("INSERT INTO sale VALUES (1, 1, 100)")
        connection.commit()
        yield connection


def _assert_wal_snapshot(source: Path, directory: Path) -> None:
    before = source.read_bytes()
    directory.mkdir()
    destination = directory / "copy.db"

    snapshot(source, destination, _later())

    assert source.read_bytes() == before
    assert [entry.name for entry in directory.iterdir()] == ["copy.db"]
    assert _sales(destination) == [(1, 1, 100)]
    assert _schema(destination) == _schema(source)
    with closing(sqlite3.connect(destination)) as copied:
        assert copied.execute("PRAGMA journal_mode").fetchone() == ("wal",)


def test_a_wal_snapshot_has_the_rows_an_open_writer_left_in_the_wal(tmp_path: Path) -> None:
    source = tmp_path / "source.db"

    with _wal_writer(source):
        _assert_wal_snapshot(source, tmp_path / "out")


def test_a_wal_snapshot_has_the_rows_left_in_the_wal_with_no_other_connection(
    tmp_path: Path,
) -> None:
    original = tmp_path / "original.db"
    source = tmp_path / "source.db"
    with _wal_writer(original):
        shutil.copyfile(original, source)
        shutil.copyfile(f"{original}-wal", f"{source}-wal")
    with closing(sqlite3.connect(f"{source.as_uri()}?immutable=1", uri=True)) as main_file_only:
        assert main_file_only.execute("SELECT COUNT(*) FROM sale").fetchone() == (0,)

    _assert_wal_snapshot(source, tmp_path / "out")


def test_a_deadline_already_past_does_not_stop_the_copy_of_an_unlocked_source(
    tmp_path: Path,
) -> None:
    source = tmp_path / "source.db"
    _create(source)

    snapshot(source, tmp_path / "copy.db", 0.0)

    assert _sales(tmp_path / "copy.db") == [(1, 1, 100)]


def test_a_locked_source_is_busy_once_the_deadline_passes(tmp_path: Path) -> None:
    source = tmp_path / "source.db"
    _create(source)
    destination = tmp_path / "copy.db"

    with closing(sqlite3.connect(source)) as holder:
        holder.execute("BEGIN EXCLUSIVE")

        with pytest.raises(SourceBusy):
            snapshot(source, destination, time.monotonic() + 0.01)

    assert not destination.exists()


def test_an_interrupt_during_the_copy_comes_out_unchanged_and_leaves_nothing(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    source = tmp_path / "source.db"
    _create(source)
    directory = tmp_path / "out"
    directory.mkdir()
    interrupt = KeyboardInterrupt()

    def interrupted_clock() -> float:
        raise interrupt

    # A locked source makes `snapshot` read the clock in the middle of the copy.
    monkeypatch.setattr(backup_copy, "time", SimpleNamespace(monotonic=interrupted_clock))
    with closing(sqlite3.connect(source)) as holder:
        holder.execute("BEGIN EXCLUSIVE")

        with pytest.raises(KeyboardInterrupt) as raised:
            snapshot(source, directory / "copy.db", 0.0)

    assert raised.value is interrupt
    assert list(directory.iterdir()) == []


def _copy_mid_transaction(original: Path, copy: Path) -> None:
    """The main file and `-journal` of `original` as a crash in mid-write would leave them:
    pages of an uncommitted transaction already spilled into the main file."""
    _create(original)
    committed = original.read_bytes()
    with closing(sqlite3.connect(original)) as writer:
        writer.execute("PRAGMA cache_size=1")
        writer.execute("BEGIN")
        writer.executemany(
            "INSERT INTO customer (name) VALUES (?)",
            ((f"{number}-" + "x" * 500,) for number in range(2000)),
        )
        shutil.copyfile(original, copy)
        shutil.copyfile(f"{original}-journal", f"{copy}-journal")
        writer.rollback()
    assert Path(f"{copy}-journal").stat().st_size > 0
    assert copy.read_bytes() != committed


def test_a_hot_journal_is_busy_until_a_writer_rolls_it_back(tmp_path: Path) -> None:
    source = tmp_path / "crashed.db"
    _copy_mid_transaction(tmp_path / "original.db", source)
    journal = Path(f"{source}-journal")
    before = (source.read_bytes(), journal.read_bytes())
    destination = tmp_path / "copy.db"

    with pytest.raises(SourceBusy):
        snapshot(source, destination, _later())

    assert not destination.exists()
    assert (source.read_bytes(), journal.read_bytes()) == before

    with closing(sqlite3.connect(source)) as recovering:
        assert recovering.execute("SELECT COUNT(*) FROM customer").fetchone() == (1,)
    snapshot(source, destination, _later())

    assert _sales(destination) == [(1, 1, 100)]
    with closing(sqlite3.connect(destination)) as copied:
        assert copied.execute("SELECT name FROM customer").fetchall() == [("Vivero Sur",)]


def test_a_missing_source_is_unusable_and_is_not_created(tmp_path: Path) -> None:
    source = tmp_path / "missing.db"

    with pytest.raises(SourceUnusable):
        snapshot(source, tmp_path / "copy.db", _later())

    assert list(tmp_path.iterdir()) == []


def test_a_file_that_is_not_a_database_is_unusable(tmp_path: Path) -> None:
    source = tmp_path / "source.db"
    source.write_bytes(b"not a database, whatever its name says " * 100)
    destination = tmp_path / "copy.db"

    with pytest.raises(SourceUnusable) as raised:
        snapshot(source, destination, _later())

    assert not destination.exists()
    assert str(raised.value) == "the source database cannot be used"
    assert raised.value.__cause__ is None
    assert raised.value.__suppress_context__


def test_a_database_with_no_tables_is_unusable(tmp_path: Path) -> None:
    source = tmp_path / "source.db"
    with closing(sqlite3.connect(source)) as connection:
        connection.execute("CREATE TABLE gone (id)")
        connection.execute("DROP TABLE gone")
    destination = tmp_path / "copy.db"

    with pytest.raises(SourceUnusable):
        snapshot(source, destination, _later())

    assert not destination.exists()


def test_the_snapshot_is_readable_by_its_owner_alone(tmp_path: Path) -> None:
    source = tmp_path / "source.db"
    _create(source)
    destination = tmp_path / "copy.db"
    previous = os.umask(0)
    try:
        snapshot(source, destination, _later())
    finally:
        os.umask(previous)

    assert stat.S_IMODE(destination.stat().st_mode) == 0o600


def test_an_existing_destination_is_refused_and_keeps_its_bytes(tmp_path: Path) -> None:
    source = tmp_path / "source.db"
    _create(source)
    destination = tmp_path / "copy.db"
    destination.write_bytes(b"somebody else's file")

    with pytest.raises(FileExistsError):
        snapshot(source, destination, _later())

    assert destination.read_bytes() == b"somebody else's file"


def test_a_rollback_mode_snapshot_keeps_the_schema_and_leaves_the_source_as_it_was(
    tmp_path: Path,
) -> None:
    source = tmp_path / "source.db"
    _create(source)
    before = source.read_bytes()
    destination = tmp_path / "copy.db"

    snapshot(source, destination, _later())

    assert source.read_bytes() == before
    assert _schema(destination) == _schema(source)
    assert _sales(destination) == [(1, 1, 100)]


# --- check_source -----------------------------------------------------------------


def _emptied(path: Path) -> None:
    with closing(sqlite3.connect(path)) as connection:
        connection.execute("CREATE TABLE gone (id)")
        connection.execute("DROP TABLE gone")


def _garbage(path: Path) -> None:
    path.write_bytes(b"not a database, whatever its name says " * 100)


def test_check_source_passes_a_database_with_tables_and_leaves_it_as_it_was(
    tmp_path: Path,
) -> None:
    source = tmp_path / "source.db"
    _create(source)
    before = source.read_bytes()

    check_source(source)

    assert source.read_bytes() == before
    assert list(tmp_path.iterdir()) == [source]


@pytest.mark.parametrize("make", [_emptied, _garbage], ids=["no tables", "not a database"])
def test_check_source_refuses_and_leaves_the_source_as_it_was(
    make: Callable[[Path], None], tmp_path: Path
) -> None:
    source = tmp_path / "source.db"
    make(source)
    before = source.read_bytes()

    with pytest.raises(SourceUnusable):
        check_source(source)

    assert source.read_bytes() == before


def test_check_source_finds_a_locked_source_busy_and_leaves_it_as_it_was(tmp_path: Path) -> None:
    source = tmp_path / "source.db"
    _create(source)
    # Read before the lock: closing any descriptor of the file would drop it.
    before = source.read_bytes()

    with closing(sqlite3.connect(source)) as holder:
        holder.execute("BEGIN EXCLUSIVE")

        with pytest.raises(SourceBusy):
            check_source(source)

    assert source.read_bytes() == before

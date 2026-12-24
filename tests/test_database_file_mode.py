"""`make_engine` creates a missing database file readable only by its owner, and never
touches one that is already there."""

from __future__ import annotations

import os
import sqlite3
import stat
from collections.abc import Iterator
from pathlib import Path

import pytest
from sqlalchemy.exc import OperationalError

from app.db import make_engine


@pytest.fixture(autouse=True)
def umask_022() -> Iterator[None]:
    previous = os.umask(0o022)
    yield
    os.umask(previous)


def _mode(path: Path) -> int:
    return stat.S_IMODE(path.stat().st_mode)


def _connect(url: str) -> None:
    engine = make_engine(url)
    try:
        with engine.connect() as connection:
            connection.exec_driver_sql("SELECT 1")
    finally:
        engine.dispose()


def test_a_new_database_file_is_readable_only_by_its_owner(tmp_path: Path) -> None:
    path = tmp_path / "new.db"

    _connect(f"sqlite:///{path}")

    assert _mode(path) == 0o600


def test_an_existing_database_file_keeps_its_mode_and_content(tmp_path: Path) -> None:
    path = tmp_path / "old.db"
    with sqlite3.connect(path) as connection:
        connection.execute("CREATE TABLE kept (value TEXT)")
        connection.execute("INSERT INTO kept VALUES ('still here')")
    path.chmod(0o644)
    before = path.read_bytes()

    _connect(f"sqlite:///{path}")

    assert _mode(path) == 0o644
    assert path.read_bytes() == before


def test_building_an_engine_creates_no_file(tmp_path: Path) -> None:
    make_engine(f"sqlite:///{tmp_path / 'unbuilt.db'}").dispose()

    assert list(tmp_path.iterdir()) == []


@pytest.mark.parametrize("parent", ["missing", "a-regular-file"])
def test_an_unusable_parent_is_still_reported_by_sqlite(tmp_path: Path, parent: str) -> None:
    (tmp_path / "a-regular-file").write_text("")

    with pytest.raises(OperationalError, match="unable to open database file"):
        _connect(f"sqlite:///{tmp_path / parent / 'new.db'}")


def test_the_target_of_a_dangling_link_is_created_private(tmp_path: Path) -> None:
    target = tmp_path / "target.db"
    link = tmp_path / "link.db"
    link.symlink_to(target)

    _connect(f"sqlite:///{link}")

    assert _mode(target) == 0o600


@pytest.mark.parametrize(
    "url", ["sqlite://", "sqlite:///:memory:", "sqlite:///file::memory:?uri=true"]
)
def test_an_in_memory_database_works_and_leaves_no_file(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, url: str
) -> None:
    monkeypatch.chdir(tmp_path)

    _connect(url)

    assert list(tmp_path.iterdir()) == []


def test_a_file_name_without_uri_true_is_an_ordinary_private_file(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.chdir(tmp_path)

    _connect("sqlite:///file:plain.db")

    assert _mode(tmp_path / "file:plain.db") == 0o600

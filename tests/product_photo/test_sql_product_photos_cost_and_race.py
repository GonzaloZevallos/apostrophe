"""The statements `SqlProductPhotos` runs (docs/adr/0038), and the limit under two
connections that save at once."""

import re
from collections.abc import Iterator
from pathlib import Path
from threading import Event, Thread

import pytest
from sqlalchemy import event
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session

from app.db import make_engine
from app.migrations.runner import upgrade_to_head
from app.product_photo.adapters.sql_product_photos import SqlProductPhotos
from app.product_photo.domain.photo import MAX_PHOTOS_PER_BUSINESS, PhotoLimitReached
from tests.product_photo.conftest import (
    MINE,
    add_product,
    fill,
    picture,
    seed_businesses,
    stored,
)
from tests.statement_log import captured_statements


def test_a_write_that_succeeds_is_one_statement_and_counts_no_bytes(database: Engine) -> None:
    product = add_product(database)
    with Session(database) as session:
        photos = SqlProductPhotos(session, MINE)
        with captured_statements(database) as added:
            photos.save(product, picture("first"))
        with captured_statements(database) as replaced:
            photos.save(product, picture("second"))
        with captured_statements(database) as removed:
            photos.remove(product)
        session.commit()

    for statements, verb in ((added, "INSERT"), (replaced, "INSERT"), (removed, "DELETE")):
        [(sql, _)] = statements
        assert sql.startswith(verb)
    for sql, _ in (*added, *replaced):
        assert re.findall(r"SELECT (count\(.*?)\s+FROM", sql) == [
            "count(product_photo.id) AS count_1"
        ]


@pytest.mark.parametrize("column", ["photo", "thumbnail"])
def test_a_read_selects_only_its_own_bytes(database: Engine, column: str) -> None:
    with Session(database) as session, captured_statements(database) as statements:
        photos = SqlProductPhotos(session, MINE)
        read = photos.photo if column == "photo" else photos.thumbnail
        assert read(1, "no-such-version") is None

    [(sql, _)] = statements
    assert re.findall(r"SELECT (.*?)\s+FROM", sql) == [f"product_photo.{column}"]


@pytest.fixture
def engines(tmp_path: Path) -> Iterator[tuple[Engine, Engine]]:
    url = f"sqlite:///{tmp_path / 'race.db'}"
    first, second = make_engine(url), make_engine(url)
    upgrade_to_head(first)
    seed_businesses(first)
    yield first, second
    first.dispose()
    second.dispose()


def test_two_saves_at_once_cannot_both_take_the_last_place(
    engines: tuple[Engine, Engine],
) -> None:
    first, second = engines
    fill(first, MAX_PHOTOS_PER_BUSINESS - 1)
    winner, loser = add_product(first), add_product(first)
    about_to_write = Event()
    raised: list[Exception] = []

    def signal(conn: object, cursor: object, statement: str, *args: object) -> None:
        if statement.startswith("INSERT INTO product_photo"):
            about_to_write.set()

    def save_the_other() -> None:
        # Nothing runs on this session before `save`: it holds no older read.
        try:
            with Session(second) as session:
                SqlProductPhotos(session, MINE).save(loser, picture("loser"))
                session.commit()
        except Exception as error:
            raised.append(error)

    event.listen(second, "before_cursor_execute", signal)
    thread = Thread(target=save_the_other)
    with Session(first) as session:
        SqlProductPhotos(session, MINE).save(winner, picture("winner"))
        thread.start()
        assert about_to_write.wait(timeout=10)
        session.commit()
    thread.join(timeout=20)

    assert not thread.is_alive()
    assert [type(error) for error in raised] == [PhotoLimitReached]
    assert len(stored(first)) == MAX_PHOTOS_PER_BUSINESS

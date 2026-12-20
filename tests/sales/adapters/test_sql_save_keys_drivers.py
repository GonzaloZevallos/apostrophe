"""`SqlSaveKeys` on the two drivers the product runs on (docs/adr/0016): a local file
through pysqlite and one through `sqlite+libsql://`, both migrated to head. libsql hands
SQLite's constraint errors over as a bare `ValueError`, so every case here runs on both.

Proven on local files only, not over Hrana (the network protocol of Turso)."""

from __future__ import annotations

import json
from collections.abc import Iterator
from datetime import UTC, date, datetime
from pathlib import Path
from typing import Any

import pytest
from sqlalchemy import func, select, text, update
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session

from app.accounts.adapters.tables import BusinessRow
from app.db import make_engine
from app.migrations.runner import upgrade_to_head
from app.sales.adapters.sql_save_keys import SaveKeyNotHeld, SqlSaveKeys
from app.sales.adapters.tables import SaleRow, SaleSaveKeyRow
from app.sales.application.errors import SaveKeyTaken
from app.sales.application.ports import HeldSaveKey
from app.sales.domain.save_key import SaveKey

KEY = SaveKey("key-0001")
FINGERPRINT = "fingerprint-0001"
ANSWER = "answer-0001"


@pytest.fixture(params=["pysqlite", "libsql"])
def engine(request: pytest.FixtureRequest, tmp_path: Path) -> Iterator[Engine]:
    driver: str = request.param
    prefix = "sqlite" if driver == "pysqlite" else "sqlite+libsql"
    engine = make_engine(f"{prefix}:///{tmp_path / f'{driver}.db'}")
    upgrade_to_head(engine)
    yield engine
    engine.dispose()


def _business(engine: Engine) -> int:
    with Session(engine) as session:
        row = BusinessRow(name="La Huerta", language="en")
        session.add(row)
        session.commit()
        return row.id


def _sale(session: Session, business_id: int) -> int:
    """A Sale written the way a save writes it: the number bumped, then the row."""
    number = session.execute(
        update(BusinessRow)
        .where(BusinessRow.id == business_id)
        .values(last_sale_number=BusinessRow.last_sale_number + 1)
        .returning(BusinessRow.last_sale_number)
    ).scalar_one()
    row = SaleRow(
        business_id=business_id,
        number=number,
        sold_on=date(2026, 9, 1),
        shipping_charged=0,
        recorded_at=datetime(2026, 9, 1, 10, 0, tzinfo=UTC),
    )
    session.add(row)
    session.flush()
    return row.id


def _counter(session: Session, business_id: int) -> int:
    return (
        session.scalar(select(BusinessRow.last_sale_number).where(BusinessRow.id == business_id))
        or 0
    )


def _count(session: Session, table: type[SaleRow] | type[SaleSaveKeyRow]) -> int:
    return session.scalar(select(func.count()).select_from(table)) or 0


def test_the_second_session_loses_to_the_first_and_its_rollback_leaves_only_the_winner(
    engine: Engine,
) -> None:
    business_id = _business(engine)
    with Session(engine) as winner:
        sale_id = _sale(winner, business_id)
        SqlSaveKeys(winner, business_id).hold(KEY, "winner", sale_id, "winner-answer")
        winner.commit()

    with Session(engine) as loser:
        loser_sale_id = _sale(loser, business_id)
        keys = SqlSaveKeys(loser, business_id)
        with pytest.raises(SaveKeyTaken):
            keys.hold(KEY, "loser", loser_sale_id, "loser-answer")

        assert keys.find(KEY) == HeldSaveKey("winner", "winner-answer", sale_id)
        loser.rollback()

    with Session(engine) as fresh:
        assert SqlSaveKeys(fresh, business_id).find(KEY) == HeldSaveKey(
            "winner", "winner-answer", sale_id
        )
        assert _count(fresh, SaleSaveKeyRow) == 1
        assert fresh.scalar(select(SaleRow.id).where(SaleRow.id == loser_sale_id)) is None
        assert _count(fresh, SaleRow) == 1
        assert _counter(fresh, business_id) == 1


def test_a_second_hold_in_one_session_is_taken_and_the_session_goes_on(engine: Engine) -> None:
    business_id = _business(engine)
    with Session(engine) as session:
        first_sale = _sale(session, business_id)
        keys = SqlSaveKeys(session, business_id)
        keys.hold(KEY, "first", first_sale, "first-answer")
        second_sale = _sale(session, business_id)

        with pytest.raises(SaveKeyTaken):
            keys.hold(KEY, "second", second_sale, "second-answer")

        assert keys.find(KEY) == HeldSaveKey("first", "first-answer", first_sale)
        third_sale = _sale(session, business_id)
        keys.hold(SaveKey("key-0002"), "third", third_sale, "third-answer")
        session.commit()

    with Session(engine) as fresh:
        keys = SqlSaveKeys(fresh, business_id)
        assert keys.find(KEY) == HeldSaveKey("first", "first-answer", first_sale)
        assert keys.find(SaveKey("key-0002")) == HeldSaveKey("third", "third-answer", third_sale)
        assert _count(fresh, SaleRow) == 3
        assert _counter(fresh, business_id) == 3


def test_a_nonexistent_sale_id_is_not_held_and_says_nothing_of_the_key(engine: Engine) -> None:
    business_id = _business(engine)
    key = SaveKey("secret-key-0001")
    with Session(engine) as session:
        assert session.execute(text("PRAGMA foreign_keys")).scalar_one() == 1

        with pytest.raises(SaveKeyNotHeld) as raised:
            SqlSaveKeys(session, business_id).hold(key, FINGERPRINT, 999_999, "secret-answer")

        assert raised.value.__cause__ is None
        assert raised.value.__context__ is None
        assert key.value not in str(raised.value)
        assert "secret-answer" not in str(raised.value)
        assert SqlSaveKeys(session, business_id).find(key) is None


def test_rolling_back_the_production_shape_leaves_no_key_and_no_sale(engine: Engine) -> None:
    business_id = _business(engine)
    with Session(engine) as session:
        sale_id = _sale(session, business_id)
        SqlSaveKeys(session, business_id).hold(KEY, FINGERPRINT, sale_id, ANSWER)
        session.rollback()

    with Session(engine) as fresh:
        assert SqlSaveKeys(fresh, business_id).find(KEY) is None
        assert fresh.scalar(select(SaleRow.id).where(SaleRow.id == sale_id)) is None
        assert _counter(fresh, business_id) == 0


class _StaleFindSession(Session):
    """A real Session whose first `scalar` answers `None`, as a `find` that ran before a
    concurrent holder committed would."""

    def __init__(self, engine: Engine) -> None:
        super().__init__(engine)
        self._stale = True

    def scalar(self, *args: Any, **kwargs: Any) -> Any:
        if self._stale:
            self._stale = False
            return None
        return super().scalar(*args, **kwargs)


def test_a_lost_race_the_find_missed_is_taken_through_the_recheck(engine: Engine) -> None:
    business_id = _business(engine)
    with Session(engine) as winner:
        sale_id = _sale(winner, business_id)
        SqlSaveKeys(winner, business_id).hold(KEY, "winner", sale_id, "winner-answer")
        winner.commit()

    with _StaleFindSession(engine) as loser:
        loser_sale_id = _sale(loser, business_id)
        with pytest.raises(SaveKeyTaken) as raised:
            SqlSaveKeys(loser, business_id).hold(KEY, "loser", loser_sale_id, "loser-answer")

        assert raised.value.__cause__ is None
        assert raised.value.__context__ is None
        assert SqlSaveKeys(loser, business_id).find(KEY) == HeldSaveKey(
            "winner", "winner-answer", sale_id
        )
        loser.rollback()

    with Session(engine) as fresh:
        assert _count(fresh, SaleSaveKeyRow) == 1


NOTE = "Café ñandú 😀\nsegunda línea  \t "
BIG_NOTE = (NOTE + "x") * 4_000


@pytest.mark.parametrize("ensure_ascii", [True, False], ids=["ascii", "unicode"])
@pytest.mark.parametrize("note", [NOTE, BIG_NOTE], ids=["short", "over-64KB"])
def test_the_first_answer_comes_back_byte_for_byte(
    engine: Engine, ensure_ascii: bool, note: str
) -> None:
    answer = json.dumps({"id": 1, "note": note}, ensure_ascii=ensure_ascii)
    if note is BIG_NOTE:
        assert len(answer.encode("utf-8")) > 64 * 1024
    business_id = _business(engine)
    with Session(engine) as session:
        sale_id = _sale(session, business_id)
        SqlSaveKeys(session, business_id).hold(KEY, FINGERPRINT, sale_id, answer)
        session.commit()

    with Session(engine) as fresh:
        held = SqlSaveKeys(fresh, business_id).find(KEY)

    assert held is not None
    assert held.answer == answer
    assert json.loads(held.answer)["note"] == note

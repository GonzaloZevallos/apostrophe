"""`SqlSaveKeys` over the migrated schema on in-memory SQLite (docs/adr/0004): every
statement filters on its business, `hold` flushes before it looks at the key, and only a
re-check that finds the key's row is a `SaveKeyTaken`. The two drivers and the commits
across sessions are in `test_sql_save_keys_drivers.py`."""

from __future__ import annotations

from collections.abc import Callable
from datetime import UTC, date, datetime
from typing import Any

import pytest
from sqlalchemy import delete, event, func, select, update
from sqlalchemy.engine import Engine
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.accounts.adapters.tables import BusinessRow
from app.migrations.runner import upgrade_to_head
from app.sales.adapters.sql_save_keys import SaveKeyNotHeld, SqlSaveKeys
from app.sales.adapters.tables import SaleRow, SaleSaveKeyRow
from app.sales.application.errors import SaveKeyTaken
from app.sales.application.ports import HeldSaveKey
from app.sales.domain.save_key import SaveKey

KEY = SaveKey("key-0001")
FINGERPRINT = "fingerprint-0001"
ANSWER = '{"id": 1}'


@pytest.fixture(autouse=True)
def _migrated(engine: Engine) -> None:
    upgrade_to_head(engine)


def _business(session: Session, name: str = "La Huerta") -> int:
    row = BusinessRow(name=name, language="en")
    session.add(row)
    session.flush()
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


def _key_rows(session: Session) -> int:
    return session.scalar(select(func.count()).select_from(SaleSaveKeyRow)) or 0


def test_hold_then_find_round_trips_what_was_held(engine: Engine) -> None:
    with Session(engine) as session:
        business_id = _business(session)
        sale_id = _sale(session, business_id)
        keys = SqlSaveKeys(session, business_id)
        assert keys.find(KEY) is None

        keys.hold(KEY, FINGERPRINT, sale_id, ANSWER)

        assert keys.find(KEY) == HeldSaveKey(FINGERPRINT, ANSWER, sale_id)
        assert keys.find(SaveKey("another-key")) is None


def test_one_business_never_sees_the_key_of_another_and_both_can_hold_the_same_key(
    engine: Engine,
) -> None:
    with Session(engine) as session:
        first = _business(session, "La Huerta")
        second = _business(session, "El Vivero")
        first_sale = _sale(session, first)
        second_sale = _sale(session, second)
        SqlSaveKeys(session, first).hold(KEY, "first-fingerprint", first_sale, "first-answer")

        assert SqlSaveKeys(session, second).find(KEY) is None

        SqlSaveKeys(session, second).hold(KEY, "second-fingerprint", second_sale, "second-answer")

        assert SqlSaveKeys(session, first).find(KEY) == HeldSaveKey(
            "first-fingerprint", "first-answer", first_sale
        )
        assert SqlSaveKeys(session, second).find(KEY) == HeldSaveKey(
            "second-fingerprint", "second-answer", second_sale
        )


def test_deleting_the_sale_nulls_its_id_and_the_key_stays_held(engine: Engine) -> None:
    with Session(engine) as session:
        business_id = _business(session)
        sale_id = _sale(session, business_id)
        keys = SqlSaveKeys(session, business_id)
        keys.hold(KEY, FINGERPRINT, sale_id, ANSWER)

        session.execute(delete(SaleRow).where(SaleRow.id == sale_id))

        assert keys.find(KEY) == HeldSaveKey(FINGERPRINT, ANSWER, None)
        with pytest.raises(SaveKeyTaken):
            keys.hold(KEY, FINGERPRINT, sale_id, ANSWER)


def test_a_pending_row_that_breaks_not_null_raises_its_own_error_and_leaves_no_key_row(
    engine: Engine,
) -> None:
    with Session(engine) as session:
        business_id = _business(session)
        sale_id = _sale(session, business_id)
        session.add(
            SaleRow(
                business_id=business_id,
                number=None,
                sold_on=date(2026, 9, 1),
                shipping_charged=0,
                recorded_at=datetime(2026, 9, 1, 10, 0, tzinfo=UTC),
            )
        )

        with pytest.raises(IntegrityError):
            SqlSaveKeys(session, business_id).hold(KEY, FINGERPRINT, sale_id, ANSWER)

        session.rollback()
        assert _key_rows(session) == 0


def test_a_pending_row_that_breaks_not_null_beats_a_key_already_held(engine: Engine) -> None:
    with Session(engine) as session:
        business_id = _business(session)
        sale_id = _sale(session, business_id)
        SqlSaveKeys(session, business_id).hold(KEY, FINGERPRINT, sale_id, ANSWER)
        session.commit()

        session.add(
            SaleRow(
                business_id=business_id,
                number=None,
                sold_on=date(2026, 9, 1),
                shipping_charged=0,
                recorded_at=datetime(2026, 9, 1, 10, 0, tzinfo=UTC),
            )
        )
        with pytest.raises(IntegrityError):
            SqlSaveKeys(session, business_id).hold(KEY, "other", sale_id, "other")

        session.rollback()
        assert SqlSaveKeys(session, business_id).find(KEY) == HeldSaveKey(
            FINGERPRINT, ANSWER, sale_id
        )
        assert _key_rows(session) == 1


class _FlushSession(Session):
    """A real Session whose `flush` raises `error` when `when(self)` says so, and
    otherwise delegates; `calls` counts every `flush`."""

    def __init__(
        self,
        engine: Engine,
        error: Exception,
        when: Callable[[Session, int], bool],
    ) -> None:
        super().__init__(engine)
        self._error = error
        self._when = when
        self.calls = 0

    def flush(self, objects: Any = None) -> None:
        self.calls += 1
        if self._when(self, self.calls):
            raise self._error
        super().flush(objects)


def _key_row_pending(session: Session, _call: int) -> bool:
    return any(isinstance(row, SaleSaveKeyRow) for row in session.new)


def _first_call(_session: Session, call: int) -> bool:
    return call == 1


def _setup(engine: Engine) -> tuple[int, int]:
    with Session(engine) as session:
        business_id = _business(session)
        sale_id = _sale(session, business_id)
        session.commit()
    return business_id, sale_id


def test_a_constraint_valueerror_on_the_key_row_with_no_row_found_is_key_not_held(
    engine: Engine,
) -> None:
    business_id, sale_id = _setup(engine)
    error = ValueError("UNIQUE constraint failed")
    with _FlushSession(engine, error, _key_row_pending) as session:
        with pytest.raises(SaveKeyNotHeld) as raised:
            SqlSaveKeys(session, business_id).hold(KEY, FINGERPRINT, sale_id, ANSWER)

    assert raised.value.__cause__ is None
    assert raised.value.__context__ is None
    assert str(raised.value) == "save key not held"


def test_any_other_valueerror_on_the_key_row_passes_through_unchanged(engine: Engine) -> None:
    business_id, sale_id = _setup(engine)
    error = ValueError("boom")
    with _FlushSession(engine, error, _key_row_pending) as session:
        with pytest.raises(ValueError) as raised:
            SqlSaveKeys(session, business_id).hold(KEY, FINGERPRINT, sale_id, ANSWER)

    assert raised.value is error


def test_a_constraint_valueerror_from_the_first_flush_propagates_before_any_key_statement(
    engine: Engine,
) -> None:
    business_id, sale_id = _setup(engine)
    error = ValueError("UNIQUE constraint failed")
    statements: list[str] = []
    event.listen(
        engine,
        "before_cursor_execute",
        lambda _c, _cur, statement, *_rest: statements.append(statement),
    )
    with _FlushSession(engine, error, _first_call) as session:
        nested: list[bool] = []
        event.listen(session, "after_transaction_create", lambda _s, t: nested.append(t.nested))
        with pytest.raises(ValueError) as raised:
            SqlSaveKeys(session, business_id).hold(KEY, FINGERPRINT, sale_id, ANSWER)

    assert raised.value is error
    assert True not in nested
    assert not any("sale_save_key" in statement for statement in statements)


class _StaleFindSession(Session):
    """A real Session whose first `scalar` answers `None`, as a `find` that ran before
    a concurrent holder committed would."""

    def __init__(self, engine: Engine) -> None:
        super().__init__(engine)
        self._stale = True

    def scalar(self, *args: Any, **kwargs: Any) -> Any:
        if self._stale:
            self._stale = False
            return None
        return super().scalar(*args, **kwargs)


def test_a_failed_insert_whose_recheck_finds_the_row_is_taken_with_no_cause(
    engine: Engine,
) -> None:
    business_id, sale_id = _setup(engine)
    with Session(engine) as winner:
        SqlSaveKeys(winner, business_id).hold(KEY, "winner", sale_id, "winner-answer")
        winner.commit()

    with _StaleFindSession(engine) as session:
        with pytest.raises(SaveKeyTaken) as raised:
            SqlSaveKeys(session, business_id).hold(KEY, FINGERPRINT, sale_id, ANSWER)

        assert raised.value.__cause__ is None
        assert raised.value.__context__ is None
        assert SqlSaveKeys(session, business_id).find(KEY) == HeldSaveKey(
            "winner", "winner-answer", sale_id
        )


def test_hold_never_commits_or_rolls_back(engine: Engine) -> None:
    business_id, sale_id = _setup(engine)
    ends: list[str] = []
    # The connection's own events: a SAVEPOINT is neither a commit nor a rollback of it.
    event.listen(engine, "commit", lambda _c: ends.append("commit"))
    event.listen(engine, "rollback", lambda _c: ends.append("rollback"))
    with Session(engine) as session:
        SqlSaveKeys(session, business_id).hold(KEY, FINGERPRINT, sale_id, ANSWER)
        with pytest.raises(SaveKeyTaken):
            SqlSaveKeys(session, business_id).hold(KEY, FINGERPRINT, sale_id, ANSWER)
        assert ends == []

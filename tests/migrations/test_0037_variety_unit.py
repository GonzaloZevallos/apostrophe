"""Migration 0037 gives every product (table `variety`) a `unit`, filled with `'gram'`
(ADR-0056). Seeded through the M3 increments at 0036 and upgraded by the real runner over
both drivers (ADR-0016): no stored value changes (the shared comparator's values half),
every row reads gram archived ones included, every child table keeps its row count and its
`variety_id` multiset, `variety` keeps every constraint and index name, no foreign key
breaks, and a row without a unit is refused."""

from collections import Counter
from pathlib import Path

import pytest
import sqlalchemy as sa
from sqlalchemy import text
from sqlalchemy.engine import Engine
from sqlalchemy.exc import IntegrityError

from app.db import make_engine
from app.migrations.runner import upgrade_to, upgrade_to_head
from tests.migrations import m3_seed
from tests.migrations.comparator import downgrade_to
from tests.migrations.m3 import changed_values, snapshot

CHILD_TABLES = (
    "price_entry",
    "sale_line",
    "stock_entry",
    "stock_withdrawal_line",
    "customer_type_price",
    "stock_threshold",
    "catalog_attribute",
)


def _seeded_at_0036(path: Path, url_prefix: str) -> Engine:
    engine = make_engine(f"{url_prefix}:///{path / 'apostrophe.db'}")
    upgrade_to(engine, "0019")
    with engine.begin() as connection:
        m3_seed.SEED_INCREMENTS["0019"](connection)
    upgrade_to(engine, "0036")
    return engine


def _variety_ids(engine: Engine, table: str) -> Counter[int]:
    with engine.connect() as connection:
        rows = connection.execute(text(f"SELECT variety_id FROM {table}")).scalars()
        return Counter(rows)


def _variety_names(engine: Engine) -> dict[str, object]:
    inspector = sa.inspect(engine)
    return {
        "primary_key": inspector.get_pk_constraint("variety")["name"],
        "foreign_keys": sorted(str(fk["name"]) for fk in inspector.get_foreign_keys("variety")),
        "uniques": sorted(str(u["name"]) for u in inspector.get_unique_constraints("variety")),
        "checks": sorted(str(c["name"]) for c in inspector.get_check_constraints("variety")),
        "indexes": sorted(str(i["name"]) for i in inspector.get_indexes("variety")),
    }


def _assert_upgrade_keeps_everything_and_fills_gram(engine: Engine) -> None:
    before = snapshot(engine)
    child_counts = {table: _variety_ids(engine, table) for table in CHILD_TABLES}
    names = _variety_names(engine)
    assert all(child_counts.values())
    with engine.connect() as connection:
        archived = connection.execute(
            text("SELECT count(*) FROM variety WHERE archived_at IS NOT NULL")
        ).scalar_one()
    assert archived >= 1

    upgrade_to_head(engine)

    assert changed_values(before, snapshot(engine)) == []
    with engine.connect() as connection:
        units = connection.execute(text("SELECT id, unit FROM variety ORDER BY id")).all()
        archived_units = connection.execute(
            text("SELECT unit FROM variety WHERE archived_at IS NOT NULL")
        ).scalars()
        assert set(archived_units) == {"gram"}
    assert len(units) == len(before["variety"])
    assert {row.unit for row in units} == {"gram"}
    for table in CHILD_TABLES:
        assert _variety_ids(engine, table) == child_counts[table], table
    assert _variety_names(engine) == names
    with engine.connect() as connection:
        raw = connection.connection.dbapi_connection
        assert raw is not None
        assert raw.execute("PRAGMA foreign_key_check").fetchall() == []


def test_every_product_reads_gram_and_nothing_else_moves_on_plain_sqlite(tmp_path: Path) -> None:
    engine = _seeded_at_0036(tmp_path, "sqlite")

    _assert_upgrade_keeps_everything_and_fills_gram(engine)
    engine.dispose()


def test_every_product_reads_gram_and_nothing_else_moves_on_libsql(tmp_path: Path) -> None:
    pytest.importorskip("sqlalchemy_libsql")
    engine = _seeded_at_0036(tmp_path, "sqlite+libsql")

    _assert_upgrade_keeps_everything_and_fills_gram(engine)
    engine.dispose()


def test_the_unit_column_is_not_null_and_keeps_no_default(tmp_path: Path) -> None:
    engine = make_engine(f"sqlite:///{tmp_path / 'apostrophe.db'}")
    upgrade_to_head(engine)

    column = next(c for c in sa.inspect(engine).get_columns("variety") if c["name"] == "unit")
    assert str(column["type"]) == "VARCHAR(20)"
    assert column["nullable"] is False
    assert column["default"] is None


def test_a_product_without_a_unit_is_refused(tmp_path: Path) -> None:
    engine = make_engine(f"sqlite:///{tmp_path / 'apostrophe.db'}")
    upgrade_to_head(engine)
    with engine.begin() as connection:
        connection.execute(text("INSERT INTO business (id, name, language) VALUES (1, 'A', 'en')"))

    with pytest.raises(IntegrityError, match="NOT NULL constraint failed: variety.unit"):
        with engine.begin() as connection:
            connection.execute(
                text(
                    "INSERT INTO variety (business_id, name, name_key) "
                    "VALUES (1, 'Lavanda', 'lavanda')"
                )
            )
    engine.dispose()


def test_the_downgrade_drops_the_column_and_keeps_the_rows(tmp_path: Path) -> None:
    engine = _seeded_at_0036(tmp_path, "sqlite")
    before = snapshot(engine)
    upgrade_to_head(engine)

    downgrade_to(engine, "0036")

    assert snapshot(engine) == before
    engine.dispose()

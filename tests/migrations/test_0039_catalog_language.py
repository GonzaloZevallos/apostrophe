"""Migration 0039 gives every Business's `catalog_header_footer` row a `catalog_language`,
filled with `'english'` (CONTEXT.md: Catalog language). Seeded through the M3 increments at
0019 and upgraded by the real runner over both drivers (ADR-0016): no stored value changes,
every row reads english and every constraint and index name is kept. A row without the
column is refused. The downgrade gives back the earlier schema and data, and one command
from head down past the revisions that rebuild `sale` keeps every Sale row."""

from pathlib import Path
from typing import Any

import pytest
import sqlalchemy as sa
from sqlalchemy import text
from sqlalchemy.engine import Engine
from sqlalchemy.exc import IntegrityError

from app.db import make_engine
from app.migrations.runner import upgrade_to, upgrade_to_head
from tests.migrations import m3_seed
from tests.migrations.comparator import compare, downgrade_to, snapshot

TABLE = "catalog_header_footer"


def _seeded_at(revision: str, path: Path, url_prefix: str = "sqlite") -> Engine:
    engine = make_engine(f"{url_prefix}:///{path / 'apostrophe.db'}")
    upgrade_to(engine, "0019")
    with engine.begin() as connection:
        m3_seed.SEED_INCREMENTS["0019"](connection)
    upgrade_to(engine, revision)
    return engine


def _shape(engine: Engine) -> dict[str, Any]:
    inspector = sa.inspect(engine)
    return {
        "columns": [
            (column["name"], str(column["type"]), column["nullable"], column["default"])
            for column in inspector.get_columns(TABLE)
        ],
        "primary_key": inspector.get_pk_constraint(TABLE)["name"],
        "foreign_keys": sorted(str(fk["name"]) for fk in inspector.get_foreign_keys(TABLE)),
        "uniques": sorted(str(u["name"]) for u in inspector.get_unique_constraints(TABLE)),
        "checks": sorted(str(c["name"]) for c in inspector.get_check_constraints(TABLE)),
        "indexes": sorted(str(i["name"]) for i in inspector.get_indexes(TABLE)),
    }


def _assert_upgrade_keeps_everything_and_fills_english(engine: Engine) -> None:
    before = snapshot(engine)
    shape = _shape(engine)
    assert len(before[TABLE]) == 2

    upgrade_to_head(engine)

    after = snapshot(engine)
    compare(before, after)
    assert [row["catalog_language"] for row in after[TABLE].values()] == ["english", "english"]
    names = ("primary_key", "foreign_keys", "uniques", "checks", "indexes")
    assert {key: _shape(engine)[key] for key in names} == {key: shape[key] for key in names}
    with engine.connect() as connection:
        assert connection.exec_driver_sql("PRAGMA foreign_key_check").fetchall() == []


def test_every_business_reads_english_and_nothing_else_moves_on_plain_sqlite(
    tmp_path: Path,
) -> None:
    engine = _seeded_at("0038", tmp_path)

    _assert_upgrade_keeps_everything_and_fills_english(engine)
    engine.dispose()


def test_every_business_reads_english_and_nothing_else_moves_on_libsql(tmp_path: Path) -> None:
    pytest.importorskip("sqlalchemy_libsql")
    engine = _seeded_at("0038", tmp_path, "sqlite+libsql")

    _assert_upgrade_keeps_everything_and_fills_english(engine)
    engine.dispose()


def test_the_column_is_not_null_and_keeps_no_default(tmp_path: Path) -> None:
    engine = make_engine(f"sqlite:///{tmp_path / 'apostrophe.db'}")
    upgrade_to_head(engine)

    column = next(
        c for c in sa.inspect(engine).get_columns(TABLE) if c["name"] == "catalog_language"
    )
    assert str(column["type"]) == "VARCHAR(20)"
    assert column["nullable"] is False
    assert column["default"] is None
    engine.dispose()


def test_a_row_without_a_catalog_language_is_refused(tmp_path: Path) -> None:
    engine = make_engine(f"sqlite:///{tmp_path / 'apostrophe.db'}")
    upgrade_to_head(engine)
    with engine.begin() as connection:
        connection.execute(text("INSERT INTO business (id, name, language) VALUES (1, 'A', 'en')"))

    with pytest.raises(
        IntegrityError, match="NOT NULL constraint failed: catalog_header_footer.catalog_language"
    ):
        with engine.begin() as connection:
            connection.execute(
                text(
                    "INSERT INTO catalog_header_footer (business_id, header, footer) "
                    "VALUES (1, 'Hello', 'Bye')"
                )
            )
    engine.dispose()


def test_the_downgrade_gives_back_the_earlier_schema_and_data_with_spanish_stored(
    tmp_path: Path,
) -> None:
    engine = _seeded_at("0038", tmp_path)
    data = snapshot(engine)
    shape = _shape(engine)
    upgrade_to_head(engine)
    with engine.begin() as connection:
        connection.execute(
            text("UPDATE catalog_header_footer SET catalog_language = 'spanish' WHERE id = 1")
        )

    downgrade_to(engine, "0038")

    assert snapshot(engine) == data
    assert _shape(engine) == shape
    engine.dispose()


def _sale_rows(engine: Engine) -> dict[str, list[dict[str, Any]]]:
    with engine.connect() as connection:
        return {
            table: [
                dict(row)
                for row in connection.execute(text(f"SELECT * FROM {table} ORDER BY id")).mappings()
            ]
            for table in ("sale", "sale_line", "payment")
        }


def test_one_downgrade_from_head_to_0022_keeps_every_sale_and_what_references_it(
    tmp_path: Path,
) -> None:
    engine = _seeded_at("0022", tmp_path)
    rows = _sale_rows(engine)
    assert rows["sale_line"][0]["sale_id"] == rows["sale"][0]["id"]
    assert rows["payment"][0]["sale_id"] == rows["sale"][0]["id"]
    upgrade_to_head(engine)
    # A migration connection may have left enforcement off; the downgrade starts on a fresh
    # one, so only the downgrade itself can turn it off.
    engine.dispose()
    with engine.connect() as connection:
        assert connection.exec_driver_sql("PRAGMA foreign_keys").scalar_one() == 1

    downgrade_to(engine, "0022")

    assert _sale_rows(engine) == rows
    with engine.connect() as connection:
        assert connection.exec_driver_sql("PRAGMA foreign_key_check").fetchall() == []
    engine.dispose()

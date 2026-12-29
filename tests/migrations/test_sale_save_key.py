"""Migration 0038 creates `sale_save_key`. Deleting a Sale clears the key's link and keeps
the key. The downgrade refuses while any key is held (naming only the table) and otherwise
removes the table and its index; upgrading again gives back the same schema."""

from typing import Any

import pytest
import sqlalchemy as sa
from sqlalchemy import text
from sqlalchemy.engine import Engine

from app.db import make_engine
from app.migrations.runner import upgrade_to_head
from tests.migrations.comparator import downgrade_to

REVISED = "0037"
SAVE_KEY = "kq9-save-key-value"
FINGERPRINT = "f1ngerpr1nt-value"
ANSWER = "first-answer-value"


def _engine() -> Engine:
    engine = make_engine("sqlite://")
    upgrade_to_head(engine)
    return engine


def _insert_key(engine: Engine, *, sale_id: int | None) -> None:
    with engine.begin() as connection:
        connection.execute(text("INSERT INTO business (id, name, language) VALUES (1, 'A', 'en')"))
        if sale_id is not None:
            connection.execute(
                text(
                    "INSERT INTO sale (id, business_id, number, sold_on, shipping_charged, "
                    "recorded_at) VALUES (:id, 1, 1, '2026-09-01', 0, '2026-09-01 10:00:00')"
                ),
                {"id": sale_id},
            )
        connection.execute(
            text(
                "INSERT INTO sale_save_key (business_id, save_key, content_fingerprint, "
                "first_answer, sale_id) VALUES (1, :key, :fingerprint, :answer, :sale_id)"
            ),
            {"key": SAVE_KEY, "fingerprint": FINGERPRINT, "answer": ANSWER, "sale_id": sale_id},
        )


def _schema(engine: Engine) -> dict[str, Any]:
    inspector = sa.inspect(engine)
    return {
        "tables": sorted(inspector.get_table_names()),
        "shapes": {
            name: {
                "columns": [
                    (column["name"], str(column["type"]), column["nullable"])
                    for column in inspector.get_columns(name)
                ],
                "primary_key": inspector.get_pk_constraint(name)["name"],
                "foreign_keys": sorted(
                    (
                        str(fk["name"]),
                        tuple(fk["constrained_columns"]),
                        fk["referred_table"],
                        fk["options"].get("ondelete") or "",
                    )
                    for fk in inspector.get_foreign_keys(name)
                ),
                "uniques": sorted(
                    (str(unique["name"]), tuple(unique["column_names"]))
                    for unique in inspector.get_unique_constraints(name)
                ),
                "indexes": sorted(
                    (str(index["name"]), tuple(index["column_names"]), index["unique"])
                    for index in inspector.get_indexes(name)
                ),
            }
            for name in inspector.get_table_names()
        },
    }


def test_the_sale_id_key_is_named_by_the_convention_and_sets_null_on_delete() -> None:
    engine = _engine()

    keys = {fk["name"]: fk for fk in sa.inspect(engine).get_foreign_keys("sale_save_key")}

    assert keys["fk_sale_save_key_sale_id_sale"]["referred_table"] == "sale"
    assert keys["fk_sale_save_key_sale_id_sale"]["options"]["ondelete"] == "SET NULL"
    assert set(keys) == {"fk_sale_save_key_sale_id_sale", "fk_sale_save_key_business_id_business"}
    engine.dispose()


def test_deleting_the_sale_clears_sale_id_and_keeps_the_key() -> None:
    engine = _engine()
    _insert_key(engine, sale_id=1)
    with engine.connect() as connection:
        assert connection.exec_driver_sql("PRAGMA foreign_keys").scalar_one() == 1
        assert connection.execute(text("SELECT sale_id FROM sale_save_key")).scalar_one() == 1

    with engine.begin() as connection:
        connection.execute(text("DELETE FROM sale WHERE id = 1"))

    with engine.connect() as connection:
        row = connection.execute(text("SELECT save_key, sale_id FROM sale_save_key")).one()
    assert (row.save_key, row.sale_id) == (SAVE_KEY, None)
    engine.dispose()


def test_the_downgrade_refuses_while_a_key_is_held_and_names_only_the_table() -> None:
    engine = _engine()
    _insert_key(engine, sale_id=1)
    downgrade_to(engine, "0038")
    before = _schema(engine)

    with pytest.raises(Exception, match="^sale_save_key holds rows") as refusal:
        downgrade_to(engine, REVISED)

    assert type(refusal.value).__name__ == "SaleSaveKeysHeld"
    assert isinstance(refusal.value, RuntimeError)
    for value in (SAVE_KEY, FINGERPRINT, ANSWER):
        assert value not in str(refusal.value)
    assert _schema(engine) == before
    assert ("ix_sale_save_key_sale_id", ("sale_id",), 0) in {
        (index["name"], tuple(index["column_names"]), index["unique"])
        for index in sa.inspect(engine).get_indexes("sale_save_key")
    }
    with engine.connect() as connection:
        assert connection.execute(text("SELECT save_key FROM sale_save_key")).scalar_one() == (
            SAVE_KEY
        )
        version = connection.execute(text("SELECT version_num FROM alembic_version")).scalar_one()
    assert version != REVISED
    engine.dispose()


def test_the_downgrade_on_an_empty_table_removes_the_table_and_its_index() -> None:
    engine = _engine()
    assert "sale_save_key" in sa.inspect(engine).get_table_names()

    downgrade_to(engine, REVISED)

    inspector = sa.inspect(engine)
    assert "sale_save_key" not in inspector.get_table_names()
    with engine.connect() as connection:
        names = connection.execute(text("SELECT name FROM sqlite_master")).scalars().all()
    assert "ix_sale_save_key_sale_id" not in names
    engine.dispose()


def test_upgrade_downgrade_upgrade_ends_at_the_same_schema() -> None:
    engine = _engine()
    first = _schema(engine)

    downgrade_to(engine, REVISED)
    upgrade_to_head(engine)

    assert _schema(engine) == first
    assert "sale_save_key" in first["tables"]
    engine.dispose()

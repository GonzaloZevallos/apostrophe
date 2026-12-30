"""Migration 0041 adds the `product_photo` table (CONTEXT.md: Product photo). Seeded through
the M3 increments at 0019, over both drivers (ADR-0016). Every test upgrades to 0041 by name,
so a later revision changes nothing here."""

from collections.abc import Iterator
from pathlib import Path
from typing import Any

import pytest
import sqlalchemy as sa
from sqlalchemy import text
from sqlalchemy.engine import Engine

from app.db import make_engine
from app.migrations.runner import upgrade_to
from tests.migrations import m3_seed
from tests.migrations.comparator import downgrade_to, snapshot

TABLE = "product_photo"
REFUSAL = "product_photo holds photos that have no place to be kept before 0041"


@pytest.fixture(params=["sqlite", "sqlite+libsql"])
def engine(request: pytest.FixtureRequest, tmp_path: Path) -> Iterator[Engine]:
    # No `importorskip`: a missing libsql driver fails here instead of passing as a skip.
    engine = make_engine(f"{request.param}:///{tmp_path / 'apostrophe.db'}")
    upgrade_to(engine, "0019")
    with engine.begin() as connection:
        m3_seed.SEED_INCREMENTS["0019"](connection)
    upgrade_to(engine, "0041")
    yield engine
    engine.dispose()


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


def _version(engine: Engine) -> str:
    with engine.connect() as connection:
        return str(connection.execute(text("SELECT version_num FROM alembic_version")).scalar_one())


def test_the_upgrade_creates_the_empty_table(engine: Engine) -> None:
    assert snapshot(engine)[TABLE] == {}
    assert _shape(engine) == {
        "columns": [
            ("id", "INTEGER", False, None),
            ("business_id", "INTEGER", False, None),
            ("variety_id", "INTEGER", False, None),
            ("version", "VARCHAR(64)", False, None),
            ("checksum", "VARCHAR(64)", False, None),
            ("thumbnail", "BLOB", False, None),
            ("photo", "BLOB", False, None),
        ],
        "primary_key": "pk_product_photo",
        "foreign_keys": [
            "fk_product_photo_business_id_business",
            "fk_product_photo_variety_id_variety",
        ],
        "uniques": ["uq_product_photo_business_id_variety_id"],
        "checks": [],
        "indexes": [],
    }


def test_the_downgrade_with_an_empty_table_then_the_upgrade_gives_the_same_table(
    engine: Engine,
) -> None:
    before = snapshot(engine)
    shape = _shape(engine)

    downgrade_to(engine, "0040")

    assert not sa.inspect(engine).has_table(TABLE)
    assert _version(engine) == "0040"

    upgrade_to(engine, "0041")

    assert snapshot(engine) == before
    assert _shape(engine) == shape


def test_the_downgrade_refuses_a_held_photo_and_changes_nothing(engine: Engine) -> None:
    with engine.begin() as connection:
        written = connection.execute(
            text(
                "INSERT INTO product_photo "
                "(business_id, variety_id, version, checksum, thumbnail, photo) "
                "SELECT business_id, variety_id, :version, :checksum, :thumbnail, :photo "
                "FROM catalog_attribute WHERE id = 1"
            ),
            {
                "version": "Kq9-version",
                "checksum": "Zx7-checksum",
                "thumbnail": b"small bytes",
                "photo": b"large bytes",
            },
        )
        assert written.rowcount == 1
    before = snapshot(engine)
    shape = _shape(engine)

    with pytest.raises(RuntimeError) as refusal:
        downgrade_to(engine, "0040")

    assert type(refusal.value).__name__ == "ProductPhotosHeld"
    assert str(refusal.value) == REFUSAL
    assert snapshot(engine) == before
    assert _shape(engine) == shape
    assert _version(engine) == "0041"


def test_a_downgrade_refused_further_down_keeps_the_table_and_the_version(engine: Engine) -> None:
    with engine.begin() as connection:
        written = connection.execute(
            text("UPDATE catalog_attribute SET description = 'Kq9 stored' WHERE id = 1")
        )
        assert written.rowcount == 1

    with pytest.raises(RuntimeError) as refusal:
        downgrade_to(engine, "0039")

    assert type(refusal.value).__name__ == "ProductDescriptionsHeld"
    assert sa.inspect(engine).has_table(TABLE)
    assert _version(engine) == "0041"

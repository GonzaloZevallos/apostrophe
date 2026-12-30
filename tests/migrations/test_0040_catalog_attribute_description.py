"""Migration 0040 adds `catalog_attribute.description`, nullable (CONTEXT.md: Product
description). Seeded through the M3 increments at 0019, over both drivers (ADR-0016): the
upgrade changes no stored value, every row reads null and every constraint name is kept."""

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
from tests.migrations.comparator import compare, downgrade_to, snapshot

TABLE = "catalog_attribute"
CONSTRAINTS = ("primary_key", "foreign_keys", "uniques", "checks", "indexes")
REFUSAL = "catalog_attribute.description holds values that have no place to be kept before 0040"


@pytest.fixture(params=["sqlite", "sqlite+libsql"])
def engine(request: pytest.FixtureRequest, tmp_path: Path) -> Iterator[Engine]:
    # No `importorskip`: a missing libsql driver fails here instead of passing as a skip.
    engine = make_engine(f"{request.param}:///{tmp_path / 'apostrophe.db'}")
    upgrade_to(engine, "0019")
    with engine.begin() as connection:
        m3_seed.SEED_INCREMENTS["0019"](connection)
    upgrade_to(engine, "0039")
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


def test_the_upgrade_adds_an_empty_description_and_changes_nothing_else(engine: Engine) -> None:
    before = snapshot(engine)
    shape = _shape(engine)
    assert sorted(before[TABLE]) == [(1,), (2,)]

    upgrade_to(engine, "0040")

    after = snapshot(engine)
    compare(before, after)
    assert [row["description"] for row in after[TABLE].values()] == [None, None]
    upgraded = _shape(engine)
    assert upgraded["columns"] == [*shape["columns"], ("description", "VARCHAR(500)", True, None)]
    assert {key: upgraded[key] for key in CONSTRAINTS} == {key: shape[key] for key in CONSTRAINTS}


def test_the_downgrade_with_no_description_gives_back_the_earlier_columns_and_values(
    engine: Engine,
) -> None:
    before = snapshot(engine)
    shape = _shape(engine)
    upgrade_to(engine, "0040")

    downgrade_to(engine, "0039")

    assert snapshot(engine) == before
    assert _shape(engine) == shape


@pytest.mark.parametrize(
    "stored",
    ["Kq9 first line\nZx7 second line, año", ""],
    ids=["multi_line", "empty_string"],
)
def test_the_downgrade_refuses_a_stored_description_and_changes_nothing(
    engine: Engine, stored: str
) -> None:
    upgrade_to(engine, "0040")
    with engine.begin() as connection:
        written = connection.execute(
            text("UPDATE catalog_attribute SET description = :stored WHERE id = 1"),
            {"stored": stored},
        )
        assert written.rowcount == 1
    before = snapshot(engine)
    shape = _shape(engine)

    with pytest.raises(RuntimeError) as refusal:
        downgrade_to(engine, "0039")

    assert type(refusal.value).__name__ == "ProductDescriptionsHeld"
    assert str(refusal.value) == REFUSAL
    for line in stored.splitlines():
        assert line not in str(refusal.value)
    assert snapshot(engine) == before
    assert _shape(engine) == shape
    with engine.connect() as connection:
        assert connection.execute(text("SELECT version_num FROM alembic_version")).scalar_one() == (
            "0040"
        )

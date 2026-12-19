"""`sale_save_key` under the Business removal (GH-1718): the table is labelled by its
Save key, its fingerprint and first answer never reach the export file, and a run that
deletes the Sale and its key together completes. Rows go in with SQL over the migrated
schema; the schema is read by the real `SqlSchemaRows`, the run is the real `main`."""

from __future__ import annotations

import io
import json
import sqlite3
from pathlib import Path
from typing import Any

import pytest
from sqlalchemy.orm import Session

from app.business_removal.adapters.cli import main
from app.business_removal.adapters.sql_schema_rows import SqlSchemaRows
from app.business_removal.domain.classification import delete_order
from app.business_removal.domain.labels import unlabelled_tables
from app.db import make_engine
from app.migrations.runner import upgrade_to_head
from tests.business_removal.adapters.seed import PINNED, set_env
from tests.business_removal.migrated import migrated_schema
from tests.conftest import MovableClock

EMAIL = "closing@example.com"
LINKED_KEY = "kq9-linked-key"
LOOSE_KEY = "kq9-loose-key"
FINGERPRINT = "f1ngerpr1nt-0001"
ANSWER = "first-answer-0001"
SOLD_ON = "2026-09-01"


def _migrated_database(tmp_path: Path) -> Path:
    db_path = tmp_path / "apostrophe.db"
    engine = make_engine(f"sqlite:///{db_path}")
    upgrade_to_head(engine)
    engine.dispose()
    return db_path


def _seed(db_path: Path, *, with_sale: bool = True) -> None:
    with sqlite3.connect(db_path) as connection:
        connection.execute(
            "INSERT INTO business (id, name, language) VALUES (1, 'La Huerta', 'en')"
        )
        connection.execute(
            "INSERT INTO money_format (business_id, symbol, decimals, scale) VALUES (1, '$', 0, 0)"
        )
        connection.execute(
            "INSERT INTO app_user (business_id, email, password_hash) VALUES (1, ?, 'x')", (EMAIL,)
        )
        keys = [(LOOSE_KEY, "NULL")]
        if with_sale:
            connection.execute(
                "INSERT INTO sale (id, business_id, number, sold_on, shipping_charged, "
                "recorded_at) VALUES (7, 1, 1, ?, 0, '2026-09-01 10:00:00')",
                (SOLD_ON,),
            )
            keys.append((LINKED_KEY, "7"))
        for key, sale_id in keys:
            connection.execute(
                "INSERT INTO sale_save_key (business_id, save_key, content_fingerprint, "
                f"first_answer, sale_id) VALUES (1, ?, ?, ?, {sale_id})",
                (key, FINGERPRINT, ANSWER),
            )


def _remove(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, db_path: Path
) -> tuple[dict[str, Any], str, str]:
    export_dir = tmp_path / "exports"
    set_env(monkeypatch, db_path, export_dir)
    stdout = io.StringIO()
    result = main(
        [EMAIL], stdin=io.StringIO("La Huerta\n"), stdout=stdout, clock=MovableClock(PINNED)
    )
    assert result == 0, stdout.getvalue()
    (export,) = export_dir.glob("*.json")
    return json.loads(export.read_text()), export.read_text(), stdout.getvalue()


def test_the_migrated_schema_has_no_unlabelled_table(tmp_path: Path) -> None:
    schema = migrated_schema(tmp_path)

    assert unlabelled_tables(schema) == frozenset()
    assert delete_order(schema).index("sale_save_key") < delete_order(schema).index("sale")


def test_a_key_with_no_sale_is_exported_labelled_by_its_save_key(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    db_path = _migrated_database(tmp_path)
    _seed(db_path, with_sale=False)
    # The schema the run reflects is the live one: the label comes from `save_key`.
    with Session(make_engine(f"sqlite:///{db_path}")) as session:
        assert "sale_save_key" in {table.name for table in SqlSchemaRows(session).schema().tables}

    document, _text, _output = _remove(tmp_path, monkeypatch, db_path)

    (record,) = document["kinds"]["sale_save_key"]
    assert record["save_key"] == LOOSE_KEY
    assert record["sale_id"] is None


def test_a_key_whose_sale_is_live_exports_sale_id_as_the_sales_label(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    db_path = _migrated_database(tmp_path)
    _seed(db_path)

    document, _text, _output = _remove(tmp_path, monkeypatch, db_path)

    by_key = {record["save_key"]: record for record in document["kinds"]["sale_save_key"]}
    assert by_key[LINKED_KEY]["sale_id"] == {"id": 7, "name": SOLD_ON}
    assert by_key[LOOSE_KEY]["sale_id"] is None


def test_the_run_deletes_the_sale_and_its_keys_and_counts_them(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    db_path = _migrated_database(tmp_path)
    _seed(db_path)

    _document, _text, output = _remove(tmp_path, monkeypatch, db_path)

    assert "sale_save_key: exported 2, deleted 2" in output
    assert "sale: exported 1, deleted 1" in output
    with sqlite3.connect(db_path) as connection:
        assert connection.execute("SELECT COUNT(*) FROM sale_save_key").fetchone()[0] == 0
        assert connection.execute("SELECT COUNT(*) FROM sale").fetchone()[0] == 0
    for value in (LINKED_KEY, LOOSE_KEY, FINGERPRINT, ANSWER):
        assert value not in output


def test_neither_the_fingerprint_nor_the_first_answer_is_in_the_export_file(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    db_path = _migrated_database(tmp_path)
    _seed(db_path)

    document, text, _output = _remove(tmp_path, monkeypatch, db_path)

    for record in document["kinds"]["sale_save_key"]:
        assert "content_fingerprint" not in record
        assert "first_answer" not in record
    assert FINGERPRINT not in text
    assert ANSWER not in text

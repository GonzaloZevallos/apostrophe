"""A first-run stamp the database cannot take leaves one Error record: `GET /first-run`
through `TestClient`, read from the segment files on disk."""

import json
import logging
from collections.abc import Callable
from dataclasses import replace
from datetime import datetime
from pathlib import Path
from types import SimpleNamespace
from typing import Any, NoReturn

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import delete, select
from sqlalchemy.engine import Engine
from sqlalchemy.exc import OperationalError
from sqlalchemy.orm import Session

from app.accounts.adapters.tables import BusinessRow
from app.error_records.adapters.file_store import FileErrorRecords
from app.onboarding.adapters.sql_first_runs import SqlFirstRuns
from app.onboarding.adapters.tables import OnboardingRow
from app.onboarding.domain.first_run import Stamp
from app.settings import Settings
from tests.conftest import SETTINGS

# What `GET /first-run` answers on the read that finds the checklist's stamp due.
ANSWER = {"kind": "none", "checklist": [], "import_notice": False, "nothing_qualifies": False}


@pytest.fixture
def records_dir(tmp_path: Path) -> Path:
    return tmp_path / "records"


@pytest.fixture
def settings(records_dir: Path) -> Settings:
    return replace(SETTINGS, error_records_dir=records_dir)


@pytest.fixture
def money_scale() -> int:
    """What a failure leaves does not depend on the scale amounts are stored at."""
    return 2


@pytest.fixture
def stamp_due(client: TestClient, engine: Engine) -> None:
    """A business with no `onboarding` row and both required steps met, so the next
    `GET /first-run` has a stamp to write."""
    with Session(engine) as session:
        session.execute(delete(OnboardingRow))
        session.commit()
    created = client.post("/api/products", json={"name": "Lemon Haze"})
    assert created.status_code == 201, created.text
    variety_id = created.json()["id"]
    priced = client.post(
        f"/api/products/{variety_id}/prices",
        json={"effective_from": "2026-10-01", "list_price": 11_000},
    )
    assert priced.status_code == 201, priced.text
    stocked = client.post(
        "/stock/entries",
        json={"product_id": variety_id, "origin": "opening_stock", "quantity": "50"},
    )
    assert stocked.status_code == 201, stocked.text


def records(directory: Path) -> list[dict[str, Any]]:
    return [
        json.loads(line)
        for file in sorted(directory.glob("errors-*.jsonl"))
        for line in file.read_text(encoding="ascii").splitlines()
    ]


def locked(self: SqlFirstRuns, column: Stamp, at: datetime) -> NoReturn:
    raise OperationalError("UPDATE first_run", {}, Exception("database is locked"))


def assert_one_record_of_the_stamp(directory: Path) -> None:
    [record] = records(directory)
    assert set(record) == {"when", "release", "kind", "place", "route"}
    assert (record["kind"], record["place"], record["route"]) == (
        "OperationalError",
        "app.onboarding.application.first_run.settle_first_run",
        "/first-run",
    )


@pytest.mark.usefixtures("stamp_due")
def test_a_failed_stamp_leaves_exactly_one_record(
    client: TestClient, records_dir: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(SqlFirstRuns, "stamp", locked)

    assert client.get("/first-run").status_code == 200

    assert_one_record_of_the_stamp(records_dir)


@pytest.mark.usefixtures("stamp_due")
def test_a_failed_commit_leaves_one_record_and_no_stamp(
    client: TestClient, engine: Engine, records_dir: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    def refused(self: Session) -> NoReturn:
        raise OperationalError("COMMIT", {}, Exception("database is locked"))

    monkeypatch.setattr(Session, "commit", refused)
    response = client.get("/first-run")

    assert (response.status_code, response.json()) == (200, ANSWER)
    assert_one_record_of_the_stamp(records_dir)
    monkeypatch.undo()
    with Session(engine) as session:
        business_id = session.scalars(select(BusinessRow.id)).one()
        assert SqlFirstRuns(session, business_id).get() is None


@pytest.mark.usefixtures("stamp_due")
def test_nothing_of_the_database_error_reaches_a_record_or_the_log(
    client: TestClient,
    records_dir: Path,
    monkeypatch: pytest.MonkeyPatch,
    caplog: pytest.LogCaptureFixture,
) -> None:
    marks = ["marked_statement", "marked-parameter", "marked-message"]

    def marked(self: SqlFirstRuns, column: Stamp, at: datetime) -> NoReturn:
        raise OperationalError(
            "UPDATE marked_statement", {"value": "marked-parameter"}, Exception("marked-message")
        )

    monkeypatch.setattr(SqlFirstRuns, "stamp", marked)
    caplog.set_level(logging.DEBUG)

    assert client.get("/first-run").status_code == 200

    stored = "".join(path.read_text() for path in records_dir.iterdir())
    # `httpx` is the test's own client, which logs the address it asks for.
    logged = "".join(
        f"{r.getMessage()} {r.exc_text}" for r in caplog.records if not r.name.startswith("httpx")
    )
    assert_one_record_of_the_stamp(records_dir)
    assert "first run stamp failed" in logged
    for mark in marks:
        assert mark not in stored
        assert mark not in logged


@pytest.mark.usefixtures("stamp_due")
def test_a_healthy_read_leaves_no_record(client: TestClient, records_dir: Path) -> None:
    response = client.get("/first-run")  # it writes the stamp

    assert (response.status_code, response.json()) == (200, ANSWER)
    assert records(records_dir) == []


def fails(*args: object) -> NoReturn:
    raise ValueError("cannot")


def recorder_works(app: FastAPI, monkeypatch: pytest.MonkeyPatch) -> None:
    pass


def store_fails(app: FastAPI, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(FileErrorRecords, "append", fails)


def port_raises(app: FastAPI, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(app.state, "onboarding_failures", SimpleNamespace(record_failure=fails))


def route_lookup_raises(app: FastAPI, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(app.state, "route_templates", None)


@pytest.mark.parametrize(
    ("arrange", "kept"),
    [(recorder_works, 1), (store_fails, 0), (port_raises, 0), (route_lookup_raises, 0)],
)
@pytest.mark.usefixtures("stamp_due")
def test_the_answer_and_the_log_line_are_the_same_whether_or_not_it_is_recorded(
    arrange: Callable[[FastAPI, pytest.MonkeyPatch], None],
    kept: int,
    app: FastAPI,
    client: TestClient,
    records_dir: Path,
    monkeypatch: pytest.MonkeyPatch,
    caplog: pytest.LogCaptureFixture,
) -> None:
    monkeypatch.setattr(SqlFirstRuns, "stamp", locked)
    arrange(app, monkeypatch)

    response = client.get("/first-run")

    assert (response.status_code, response.json()) == (200, ANSWER)
    assert [
        (r.levelno, r.getMessage(), r.exc_info)
        for r in caplog.records
        if r.name == "apostrophe.onboarding"
    ] == [(logging.WARNING, "first run stamp failed: OperationalError", None)]
    assert len(records(records_dir)) == kept


@pytest.mark.usefixtures("stamp_due")
def test_another_failure_of_the_stamp_still_propagates(
    client: TestClient, records_dir: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """The one record is the global API handler's, not this call site's: the stamp's own
    handling takes `OperationalError` only."""

    def broken(self: SqlFirstRuns, column: Stamp, at: datetime) -> NoReturn:
        raise RuntimeError("not a locked database")

    monkeypatch.setattr(SqlFirstRuns, "stamp", broken)

    with pytest.raises(RuntimeError, match="not a locked database"):
        client.get("/first-run")

    assert [(r["kind"], r["route"]) for r in records(records_dir)] == [
        ("RuntimeError", "/first-run")
    ]

"""The Error records store as `create_app` wires it, entered through `TestClient`."""

import json
import logging
from datetime import datetime, timedelta
from pathlib import Path

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.main import create_app
from app.settings import Settings
from tests.conftest import NOW, MovableClock
from tests.fakes.telegram import FakeTelegram


def build(directory: Path | None, now: datetime = NOW) -> FastAPI:
    settings = Settings(secret_key="k", database_url="sqlite://", error_records_dir=directory)
    return create_app(
        settings, telegram=FakeTelegram(), upkeep_ticker=False, clock=MovableClock(now)
    )


def test_building_an_app_creates_nothing_and_starting_it_creates_the_store(
    tmp_path: Path,
) -> None:
    directory = tmp_path / "records"

    app = build(directory)
    assert list(tmp_path.iterdir()) == []

    with TestClient(app):
        assert [path.name for path in directory.iterdir()] == ["since"]
        assert (directory / "since").read_text(encoding="ascii") == NOW.isoformat()


def test_a_second_start_keeps_since(tmp_path: Path) -> None:
    with TestClient(build(tmp_path / "records")):
        pass

    with TestClient(build(tmp_path / "records", NOW + timedelta(days=1))):
        pass

    assert (tmp_path / "records" / "since").read_text(encoding="ascii") == NOW.isoformat()


def test_the_recorder_of_the_app_writes_with_its_release_and_clock(tmp_path: Path) -> None:
    app = build(tmp_path / "records")

    with TestClient(app):
        app.state.error_recorder.record("ValueError", "app.main.run", "/sales")

    written = (tmp_path / "records" / "errors-000001.jsonl").read_text(encoding="ascii")
    assert '"when": "2026-10-02T18:00:00+00:00", "release": "unknown"' in written


@pytest.mark.parametrize(
    ("raw", "written_release"),
    [("a" * 40, "a" * 40), (None, "unknown"), ("not-a-commit", "unknown")],
    ids=["valid", "missing", "malformed"],
)
def test_a_stored_record_carries_the_release_read_from_the_environment_at_start(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, raw: str | None, written_release: str
) -> None:
    monkeypatch.setenv("APOSTROPHE_SECRET_KEY", "k")
    monkeypatch.setenv("APOSTROPHE_DATABASE_URL", "sqlite://")
    for name in ("APOSTROPHE_PUBLIC_URL", "APOSTROPHE_TRUSTED_PROXIES"):
        monkeypatch.delenv(name, raising=False)
    if raw is None:
        monkeypatch.delenv("APOSTROPHE_RELEASE", raising=False)
    else:
        monkeypatch.setenv("APOSTROPHE_RELEASE", raw)
    app = create_app(
        Settings.from_env(), telegram=FakeTelegram(), upkeep_ticker=False, clock=MovableClock(NOW)
    )
    # The code is updated while the app runs: the record keeps the commit it started at.
    monkeypatch.setenv("APOSTROPHE_RELEASE", "b" * 40)

    with TestClient(app):
        app.state.error_recorder.record("ValueError", "app.main.run", "/sales")

    stored = tmp_path / "error-records" / "errors-000001.jsonl"
    assert json.loads(stored.read_text(encoding="ascii"))["release"] == written_release


def test_without_a_directory_nothing_is_created_or_logged(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, caplog: pytest.LogCaptureFixture
) -> None:
    monkeypatch.chdir(tmp_path)
    app = build(None)

    with TestClient(app):
        app.state.error_recorder.record("ValueError", "app.main.run", "/sales")

    assert list(tmp_path.iterdir()) == []
    assert [logged for logged in caplog.records if logged.name == "apostrophe.error_records"] == []


def test_an_unusable_directory_does_not_stop_the_app(
    tmp_path: Path, caplog: pytest.LogCaptureFixture
) -> None:
    directory = tmp_path / "records"
    directory.write_bytes(b"a regular file in the directory's place")

    with TestClient(build(directory)) as client:
        assert client.get("/health").status_code == 200

    logged = [
        (entry.levelno, entry.getMessage(), entry.exc_info)
        for entry in caplog.records
        if entry.name == "apostrophe.error_records"
    ]
    assert logged == [(logging.WARNING, "the Error records store did not start", None)]

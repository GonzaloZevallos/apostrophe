"""The declared seam `app/pinned_catalog/adapters/ticker.py`, started via
`create_app(upkeep_ticker=True)` over a file-backed engine (start/stop only): it runs
once at startup, and the task `app.main.lifespan` hangs on `app.state` is done once the
app has shut down. A tick that fails leaves an Error record and never stops the next.
"""

from __future__ import annotations

import asyncio
import contextlib
import json
import threading
from datetime import date
from pathlib import Path

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

import app.pinned_catalog.adapters.ticker as ticker_module
from app.db import make_engine
from app.main import create_app
from app.pinned_catalog.application.ports import DueBusinesses, UnexpectedFailures
from app.settings import Settings
from tests.conftest import FRONT_HEADERS, NOW, TEST_HASHER, MovableClock
from tests.fakes.telegram import FakeTelegram


def test_ticker_runs_once_at_startup_and_stops_on_shutdown(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    calls: list[date] = []
    ran = threading.Event()

    def fake_sync_all_published(today: date, due: DueBusinesses, run: object) -> None:
        calls.append(today)
        ran.set()

    monkeypatch.setattr(ticker_module, "sync_all_published", fake_sync_all_published)

    engine = make_engine(f"sqlite:///{tmp_path / 'ticker.db'}")
    settings = Settings(secret_key="ticker-secret-key", database_url="sqlite://")
    app = create_app(
        settings,
        engine=engine,
        hasher=TEST_HASHER,
        telegram=FakeTelegram(),
        upkeep_ticker=True,
        clock=MovableClock(NOW),
    )

    with TestClient(app, headers=FRONT_HEADERS) as test_client:
        # No business exists here: the ticker is only started and stopped. This request
        # proves the app still answers while the ticker runs.
        invited = test_client.post("/invitations/does-not-exist/accept", json={})
        assert invited.status_code in (404, 422)

        # The timeout only bounds a hang; it is not a budget the ticker must meet.
        assert ran.wait(timeout=30), "hang: the ticker never ran at startup"
        assert len(calls) == 1

        task = app.state.pinned_catalog_ticker_task
        assert task is not None
        assert not task.done()

    assert task.done()  # the lifespan cancelled it, and awaited the cancellation


def _app_over_an_unmigrated_database(tmp_path: Path) -> FastAPI:
    """The due-businesses query really fails: no lifespan runs, so there is no table."""
    settings = Settings(
        secret_key="ticker-secret-key",
        database_url="sqlite://",
        error_records_dir=tmp_path / "records",
    )
    return create_app(
        settings,
        engine=make_engine(f"sqlite:///{tmp_path / 'unmigrated.db'}"),
        hasher=TEST_HASHER,
        telegram=FakeTelegram(),
        upkeep_ticker=False,
        clock=MovableClock(NOW),
    )


async def _tick_until(app: FastAPI, reached: asyncio.Event) -> None:
    task = asyncio.create_task(ticker_module.run_ticker(app.state))
    try:
        # The timeout only bounds a hang; it is not a budget the ticker must meet.
        await asyncio.wait_for(reached.wait(), timeout=30)
    finally:
        task.cancel()
        with contextlib.suppress(asyncio.CancelledError):
            await task


def test_each_failed_tick_leaves_one_error_record(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(ticker_module, "INTERVAL_SECONDS", 0)
    app = _app_over_an_unmigrated_database(tmp_path)
    app.state.error_recorder.start()
    real: UnexpectedFailures = app.state.pinned_catalog_failures
    reached = asyncio.Event()
    handed: list[Exception] = []

    class Watching:
        def record_failure(self, failure: Exception) -> None:
            real.record_failure(failure)
            handed.append(failure)
            if len(handed) == 2:
                reached.set()

    app.state.pinned_catalog_failures = Watching()
    asyncio.run(_tick_until(app, reached))

    written = (tmp_path / "records" / "errors-000001.jsonl").read_text(encoding="ascii")
    records = [json.loads(line) for line in written.splitlines()]
    assert len(records) == len(handed)
    assert records[0] == {
        "when": NOW.isoformat(),
        "release": "unknown",
        "kind": "OperationalError",
        "place": "app.pinned_catalog.adapters.sql_due.SqlDueBusinesses.due",
        "route": "",
    }
    assert "no such table" not in written


def test_a_port_that_raises_never_stops_the_next_tick(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(ticker_module, "INTERVAL_SECONDS", 0)
    app = _app_over_an_unmigrated_database(tmp_path)
    reached = asyncio.Event()
    attempts: list[Exception] = []

    class Raising:
        def record_failure(self, failure: Exception) -> None:
            attempts.append(failure)
            if len(attempts) == 2:
                reached.set()
            raise OSError("the store broke")

    app.state.pinned_catalog_failures = Raising()
    asyncio.run(_tick_until(app, reached))

    assert len(attempts) >= 2

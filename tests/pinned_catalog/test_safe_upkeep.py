"""The declared seam `app/pinned_catalog/adapters/safe_upkeep.py::run_upkeep_safely`:
`caplog` for the one fixed log line, and per-business containment proven by running two
businesses through `sync_all_published` in the same call, one of them raising a
non-Telegram error from the fake.
"""

from __future__ import annotations

import json
import logging
from datetime import datetime, timedelta
from pathlib import Path

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.catalog.application.ports import CatalogPricingSettings
from app.clock import business_day
from app.main import create_app
from app.pinned_catalog.adapters.safe_upkeep import run_upkeep_safely
from app.pinned_catalog.adapters.sql_due import SqlDueBusinesses
from app.pinned_catalog.application.sync_all import sync_all_published
from app.pinned_catalog.domain.errors import (
    BotCannotPost,
    MessageGone,
    SendRefusal,
    TelegramRefused,
    TelegramUnreachable,
    TooLong,
)
from app.settings import Settings
from tests.conftest import NOW, MovableClock
from tests.fakes.telegram import FakeTelegram

TOKEN = "123456789:top-secret-bot-token"
CHAT = "@canal"


def _publish(client: TestClient) -> None:
    client.post(
        "/pinned-catalog/test", json={"token": TOKEN, "own_chat": "111", "channel_chat": CHAT}
    )
    response = client.post("/pinned-catalog/publish")
    assert response.status_code == 200, response.text


def _publish_then_change_the_text(client: TestClient, clock: MovableClock) -> None:
    """Publishes an empty catalog, then records a price that comes into force
    tomorrow — unseen by today's catalog, so a sync run tomorrow has a changed text to
    send without any background trigger consuming the fake's `fail_next` first."""
    _publish(client)
    variety = client.post("/api/products", json={"name": "V1"}).json()
    tomorrow = business_day(clock()) + timedelta(days=1)
    client.post(
        f"/api/products/{variety['id']}/prices",
        json={"effective_from": tomorrow.isoformat(), "list_price": 9000},
    )
    client.post(
        "/stock/entries",
        json={"product_id": variety["id"], "origin": "opening_stock", "quantity": "50"},
    )
    clock.set(clock() + timedelta(days=1))


def test_a_non_telegram_failure_logs_exactly_one_fixed_warning_line(
    app: FastAPI,
    client: TestClient,
    clock: MovableClock,
    telegram: FakeTelegram,
    caplog: pytest.LogCaptureFixture,
) -> None:
    _publish_then_change_the_text(client, clock)
    telegram.calls.clear()

    telegram.fail_next(ValueError("a bug, not a Telegram answer"))
    with caplog.at_level(logging.WARNING, logger="apostrophe.pinned_catalog"):
        run_upkeep_safely(app.state, 1, business_day(clock()))

    messages = [record.message for record in caplog.records]
    assert messages == ["pinned catalog sync failed: ValueError"]
    assert "V1" not in messages[0]
    assert CHAT not in messages[0]
    assert TOKEN not in messages[0]
    assert "Telegram" not in messages[0]  # the exception's own message never appears either


def test_a_non_telegram_failure_is_recorded_as_telegram_unreachable(
    app: FastAPI, client: TestClient, clock: MovableClock, telegram: FakeTelegram
) -> None:
    _publish_then_change_the_text(client, clock)
    telegram.calls.clear()

    telegram.fail_next(ValueError("boom"))
    run_upkeep_safely(app.state, 1, business_day(clock()))

    status = client.get("/pinned-catalog/status").json()["status"]
    assert status is not None
    assert status["state"] == "out_of_date"
    assert status["reason"] == "telegram_unreachable"


def test_one_businesss_non_telegram_failure_never_stops_the_others_syncing(
    app: FastAPI,
    client: TestClient,
    other_client: TestClient,
    clock: MovableClock,
    telegram: FakeTelegram,
) -> None:
    """The subtask's own "isolation of failures": the fake raises a non-Telegram error
    for business A (`client`), and business B (`other_client`) still syncs in the same
    `sync_all_published` call.

    Both businesses publish today with a price that only takes effect tomorrow — the
    day-change trigger nobody saves (plan, "Day change") — so only the manual
    `sync_all_published` call below ever touches the fake, never a background trigger
    from the setup writes themselves."""
    tomorrow = business_day(clock()) + timedelta(days=1)

    a_variety = client.post("/api/products", json={"name": "A1"}).json()
    client.post(
        f"/api/products/{a_variety['id']}/prices",
        json={"effective_from": tomorrow.isoformat(), "list_price": 9000},
    )
    client.post(
        "/stock/entries",
        json={"product_id": a_variety["id"], "origin": "opening_stock", "quantity": "50"},
    )
    _publish(client)

    b_variety = other_client.post("/api/products", json={"name": "B1"}).json()
    other_client.post(
        f"/api/products/{b_variety['id']}/prices",
        json={"effective_from": tomorrow.isoformat(), "list_price": 9000},
    )
    other_client.post(
        "/stock/entries",
        json={"product_id": b_variety["id"], "origin": "opening_stock", "quantity": "50"},
    )
    _publish(other_client)

    telegram.calls.clear()
    clock.set(clock() + timedelta(days=1))
    telegram.fail_next(ValueError("business A's bot misbehaves"))
    due = SqlDueBusinesses(app.state.engine)

    def run(business_id: int) -> None:
        run_upkeep_safely(app.state, business_id, tomorrow)

    sync_all_published(tomorrow, due, run)

    status_a = client.get("/pinned-catalog/status").json()["status"]
    status_b = other_client.get("/pinned-catalog/status").json()["status"]
    assert status_a is not None
    assert status_a["state"] == "out_of_date"
    assert status_a["reason"] == "telegram_unreachable"
    assert status_b is not None
    assert status_b["state"] == "up_to_date"  # B still synced despite A's failure above


class FakeUnexpectedFailures:
    def __init__(self) -> None:
        self.failures: list[Exception] = []

    def record_failure(self, failure: Exception) -> None:
        self.failures.append(failure)


def test_an_unexpected_failure_hands_the_port_the_original_exception_once(
    app: FastAPI, client: TestClient, clock: MovableClock, telegram: FakeTelegram
) -> None:
    _publish_then_change_the_text(client, clock)
    failures = FakeUnexpectedFailures()
    app.state.pinned_catalog_failures = failures
    bug = ValueError("a bug")

    telegram.fail_next(bug, "edit")
    run_upkeep_safely(app.state, 1, business_day(clock()))

    assert failures.failures == [bug]


@pytest.mark.parametrize(
    "answer",
    [TelegramUnreachable(), TelegramRefused(SendRefusal.TOKEN_INVALID), MessageGone(), TooLong()],
    ids=["telegram_down", "bot_cannot_post", "message_deleted", "too_long_from_the_edit"],
)
def test_a_telegram_answer_out_of_date_explains_is_not_recorded(
    app: FastAPI,
    client: TestClient,
    clock: MovableClock,
    telegram: FakeTelegram,
    answer: Exception,
) -> None:
    _publish_then_change_the_text(client, clock)
    failures = FakeUnexpectedFailures()
    app.state.pinned_catalog_failures = failures

    telegram.fail_next(answer, "edit")
    run_upkeep_safely(app.state, 1, business_day(clock()))

    assert failures.failures == []
    status = client.get("/pinned-catalog/status").json()["status"]
    assert status["state"] == "out_of_date"


def test_a_text_the_pre_check_finds_too_long_is_not_recorded(
    app: FastAPI, client: TestClient, clock: MovableClock, telegram: FakeTelegram
) -> None:
    _publish(client)
    tomorrow = business_day(clock()) + timedelta(days=1)
    for index in range(18):
        variety = client.post("/api/products", json={"name": f"V{index}"}).json()
        client.post(
            f"/api/products/{variety['id']}/prices",
            json={"effective_from": tomorrow.isoformat(), "list_price": 9000},
        )
        client.post(
            "/stock/entries",
            json={"product_id": variety["id"], "origin": "opening_stock", "quantity": "50"},
        )
        client.put(
            f"/catalog/products/{variety['id']}",
            json={"shown": True, "emoji": None, "indica_share": None, "aroma": "a" * 200},
        )
    clock.set(clock() + timedelta(days=1))
    failures = FakeUnexpectedFailures()
    app.state.pinned_catalog_failures = failures

    run_upkeep_safely(app.state, 1, business_day(clock()))

    assert failures.failures == []
    assert client.get("/pinned-catalog/status").json()["status"]["reason"] == "too_long"


@pytest.mark.parametrize(
    "explained", [TelegramUnreachable(), BotCannotPost(), MessageGone(), TooLong()]
)
def test_an_explained_cause_reaching_the_wrapper_is_not_recorded(
    app: FastAPI,
    client: TestClient,
    clock: MovableClock,
    caplog: pytest.LogCaptureFixture,
    explained: Exception,
) -> None:
    today = business_day(clock())
    failures = FakeUnexpectedFailures()
    app.state.pinned_catalog_failures = failures

    def failing_clock() -> datetime:
        raise explained

    app.state.clock = failing_clock
    run_upkeep_safely(app.state, 1, today)

    assert failures.failures == []
    assert f"pinned catalog sync failed: {type(explained).__name__}" in caplog.messages


def test_a_second_failure_while_recording_the_pin_leaves_one_record_of_the_original(
    app: FastAPI, client: TestClient, clock: MovableClock, telegram: FakeTelegram
) -> None:
    _publish_then_change_the_text(client, clock)
    failures = FakeUnexpectedFailures()
    app.state.pinned_catalog_failures = failures
    pricing_settings = app.state.catalog_pricing_settings
    reads: list[int] = []

    def readable_once(session: Session, business_id: int) -> CatalogPricingSettings:
        reads.append(business_id)
        if len(reads) > 1:
            raise RuntimeError("the bookkeeping broke too")
        settings: CatalogPricingSettings = pricing_settings(session, business_id)
        return settings

    app.state.catalog_pricing_settings = readable_once
    bug = ValueError("a bug")
    telegram.fail_next(bug, "edit")
    run_upkeep_safely(app.state, 1, business_day(clock()))

    assert len(reads) == 2
    assert failures.failures == [bug]


class RaisingUnexpectedFailures:
    def record_failure(self, failure: Exception) -> None:
        raise OSError("secret path")


def test_a_port_that_raises_changes_neither_the_warning_nor_the_pin(
    app: FastAPI,
    client: TestClient,
    clock: MovableClock,
    telegram: FakeTelegram,
    caplog: pytest.LogCaptureFixture,
) -> None:
    _publish_then_change_the_text(client, clock)
    app.state.pinned_catalog_failures = RaisingUnexpectedFailures()

    telegram.fail_next(ValueError("boom"), "edit")
    run_upkeep_safely(app.state, 1, business_day(clock()))

    assert caplog.messages == ["pinned catalog sync failed: ValueError"]
    status = client.get("/pinned-catalog/status").json()["status"]
    assert status["state"] == "out_of_date"
    assert status["reason"] == "telegram_unreachable"


def test_the_app_wires_the_port_to_the_real_store(tmp_path: Path) -> None:
    records = tmp_path / "records"
    settings = Settings(secret_key="k", database_url="sqlite://", error_records_dir=records)
    app = create_app(
        settings, telegram=FakeTelegram(), upkeep_ticker=False, clock=MovableClock(NOW)
    )

    def failing_clock() -> datetime:
        raise ValueError(TOKEN)

    with TestClient(app):
        app.state.clock = failing_clock
        run_upkeep_safely(app.state, 1, business_day(NOW))

    written = (records / "errors-000001.jsonl").read_text(encoding="ascii")
    assert TOKEN not in written
    (line,) = written.splitlines()
    assert json.loads(line) == {
        "when": NOW.isoformat(),
        "release": "unknown",
        "kind": "ValueError",
        "place": "app.pinned_catalog.adapters.safe_upkeep.run_upkeep_safely",
        "route": "",
    }

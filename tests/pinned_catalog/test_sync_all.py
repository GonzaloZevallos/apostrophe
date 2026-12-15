"""The declared seam `app/pinned_catalog/application/sync_all.py::sync_all_published`:
pure application code, over fakes only — no `TestClient`, no database.
"""

from __future__ import annotations

from datetime import date, timedelta

from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import text
from sqlalchemy.engine import Engine

from app.clock import business_day
from app.pinned_catalog.adapters.safe_upkeep import run_upkeep_safely
from app.pinned_catalog.adapters.sql_due import SqlDueBusinesses
from app.pinned_catalog.application.ports import DueBusinesses
from app.pinned_catalog.application.sync_all import sync_all_published
from app.pinned_catalog.domain.errors import TelegramUnreachable
from app.shared.unit import Unit
from tests.conftest import CLIENT_EMAIL, MovableClock, add_product
from tests.fakes.telegram import FakeTelegram
from tests.pinned_catalog.last_published import replace_last_published_text, stored_text

TOKEN = "123456789:top-secret-bot-token"


class _FakeDueBusinesses:
    def __init__(self, due_ids: list[int]) -> None:
        self._due_ids = due_ids
        self.asked: list[date] = []

    def due(self, today: date) -> list[int]:
        self.asked.append(today)
        return self._due_ids


def test_sync_all_published_runs_every_due_business() -> None:
    due: DueBusinesses = _FakeDueBusinesses([1, 2, 3])
    ran: list[int] = []

    sync_all_published(date(2026, 10, 3), due, ran.append)

    assert ran == [1, 2, 3]


def test_sync_all_published_asks_due_businesses_for_the_given_today() -> None:
    fake = _FakeDueBusinesses([])

    sync_all_published(date(2026, 10, 3), fake, lambda business_id: None)

    assert fake.asked == [date(2026, 10, 3)]


def test_no_due_businesses_runs_nothing() -> None:
    ran: list[int] = []

    sync_all_published(date(2026, 10, 3), _FakeDueBusinesses([]), ran.append)

    assert ran == []


def test_the_day_change_syncs_a_price_that_takes_effect_tomorrow(
    app: FastAPI, client: TestClient, clock: MovableClock, telegram: FakeTelegram
) -> None:
    """The one trigger nobody saves (plan, "Day change"): a price entry effective
    tomorrow is invisible to today's catalog, so the first Publicar goes out empty.
    Moving the `MovableClock` to tomorrow and calling `sync_all_published` the way the
    ticker does picks it up without anyone touching the business."""
    variety = client.post("/api/products", json={"name": "Tomorrow's Price"}).json()
    tomorrow = business_day(clock()) + timedelta(days=1)
    client.post(
        f"/api/products/{variety['id']}/prices",
        json={"effective_from": tomorrow.isoformat(), "list_price": 9000},
    )
    client.post(
        "/stock/entries",
        json={"product_id": variety["id"], "origin": "opening_stock", "quantity": "50"},
    )
    client.post(
        "/pinned-catalog/test",
        json={"token": TOKEN, "own_chat": "111", "channel_chat": "@canal"},
    )
    published = client.post("/pinned-catalog/publish")
    assert published.status_code == 200, published.text
    assert published.json()["status"]["state"] == "up_to_date"
    telegram.calls.clear()

    clock.set(clock() + timedelta(days=1))
    due = SqlDueBusinesses(app.state.engine)

    def run(business_id: int) -> None:
        run_upkeep_safely(app.state, business_id, tomorrow)

    sync_all_published(tomorrow, due, run)

    edits = [call for call in telegram.calls if call[0] == "edit"]
    assert len(edits) == 1
    assert "Tomorrow's Price" in edits[0][3]

    status = client.get("/pinned-catalog/status").json()["status"]
    assert status == {
        "state": "up_to_date",
        "reason": None,
        "last_published_on": tomorrow.isoformat(),
    }


def test_last_checked_on_retries_a_failure_and_skips_a_fresh_success(
    app: FastAPI, client: TestClient, clock: MovableClock, telegram: FakeTelegram
) -> None:
    """`last_checked_on` (plan, "How a sync runs"): it advances on every outcome except
    `telegram_unreachable`, so `SqlDueBusinesses.due` keeps offering a failed business
    to the next `sync_all_published` call, and stops offering one that just succeeded."""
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
    client.post(
        "/pinned-catalog/test",
        json={"token": TOKEN, "own_chat": "111", "channel_chat": "@canal"},
    )
    published = client.post("/pinned-catalog/publish")
    assert published.status_code == 200, published.text

    clock.set(clock() + timedelta(days=1))
    due = SqlDueBusinesses(app.state.engine)

    def run(business_id_arg: int) -> None:
        run_upkeep_safely(app.state, business_id_arg, tomorrow)

    telegram.fail_next(TelegramUnreachable())
    sync_all_published(tomorrow, due, run)
    status_after_failure = client.get("/pinned-catalog/status").json()["status"]
    assert status_after_failure is not None
    assert status_after_failure["reason"] == "telegram_unreachable"

    still_due = due.due(tomorrow)
    assert still_due != []  # the failure never advanced last_checked_on: still due today

    sync_all_published(tomorrow, due, run)  # the ticker's next tick, no failure this time
    status_after_success = client.get("/pinned-catalog/status").json()["status"]
    assert status_after_success == {
        "state": "up_to_date",
        "reason": None,
        "last_published_on": tomorrow.isoformat(),
    }

    no_longer_due = due.due(tomorrow)
    assert no_longer_due == []  # a fresh success advanced last_checked_on to today


def _publish_with_a_bulk_price(
    client: TestClient, product_id: int, telegram: FakeTelegram, *, minimum: str
) -> None:
    switched = client.put(
        "/pricing-settings", json={"is_bulk_pricing": True, "is_vip_customers": False}
    )
    assert switched.status_code == 200, switched.text
    priced = client.post(
        f"/api/products/{product_id}/prices",
        json={
            "effective_from": "2026-01-01",
            "list_price": 14_000,
            "bulk_price": 12_000,
            "bulk_minimum": minimum,
        },
    )
    assert priced.status_code == 201, priced.text
    stocked = client.post(
        "/stock/entries",
        json={"product_id": product_id, "origin": "opening_stock", "quantity": "50"},
    )
    assert stocked.status_code == 201, stocked.text
    tested = client.post(
        "/pinned-catalog/test",
        json={"token": TOKEN, "own_chat": "111", "channel_chat": "@canal"},
    )
    assert tested.status_code == 200, tested.text
    published = client.post("/pinned-catalog/publish")
    assert published.status_code == 200, published.text
    assert published.json()["status"]["state"] == "up_to_date"
    telegram.calls.clear()


def _next_day_upkeep(
    app: FastAPI, client: TestClient, clock: MovableClock
) -> tuple[date, dict[str, object]]:
    tomorrow = business_day(clock()) + timedelta(days=1)
    clock.set(clock() + timedelta(days=1))

    def run(business_id: int) -> None:
        run_upkeep_safely(app.state, business_id, tomorrow)

    sync_all_published(tomorrow, SqlDueBusinesses(app.state.engine), run)
    status = client.get("/pinned-catalog/status").json()["status"]
    return tomorrow, status


def test_a_gram_only_business_makes_no_edit_when_the_bulk_line_changes_slot(
    app: FastAPI, client: TestClient, clock: MovableClock, telegram: FakeTelegram
) -> None:
    """#1363 rollout: gram text is byte-identical, so the start-of-day run edits nothing."""
    gram = client.post("/api/products", json={"name": "Gelato"}).json()
    _publish_with_a_bulk_price(client, gram["id"], telegram, minimum="1.5")

    _, status = _next_day_upkeep(app, client, clock)

    assert [call for call in telegram.calls if call[0] in {"edit", "send", "pin"}] == []
    assert status["state"] == "up_to_date"
    assert status["last_published_on"] == business_day(clock() - timedelta(days=1)).isoformat()


def test_a_pinned_catalog_with_the_old_gram_line_of_a_kilogram_product_is_edited_in_place(
    app: FastAPI, client: TestClient, clock: MovableClock, telegram: FakeTelegram, engine: Engine
) -> None:
    """#1363 rollout: a Pinned catalog whose stored text says `From 1,5 g` for a kilogram
    Product picks up `From 1,5 kg` through one edit, never a new send or pin."""
    product_id = add_product(engine, CLIENT_EMAIL, "Hash", Unit.KILOGRAM)
    _publish_with_a_bulk_price(client, product_id, telegram, minimum="1.5")
    with engine.connect() as connection:
        business_id = int(connection.execute(text("SELECT id FROM business")).scalar_one())
    old = "• From 1,5 g: $12.000/kg"
    replace_last_published_text(app, business_id, business_day(clock()), old)

    tomorrow, status = _next_day_upkeep(app, client, clock)

    calls = [call for call in telegram.calls if call[0] in {"edit", "send", "pin"}]
    assert [call[0] for call in calls] == ["edit"]
    assert "• From 1,5 kg: $12.000/kg" in calls[0][3]
    assert "From 1,5 g" not in calls[0][3]
    assert status["state"] == "up_to_date"
    assert status["last_published_on"] == tomorrow.isoformat()
    stored = stored_text(app, business_id, tomorrow)
    assert stored is not None
    assert "• From 1,5 kg: $12.000/kg" in stored

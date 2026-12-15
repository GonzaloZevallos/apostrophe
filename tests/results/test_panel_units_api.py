"""`GET /api/panel` carries each stock and low-stock row's Product Unit, and
`GET /api/analysis` keeps its stock rows exactly as they were (GH-1470 part 2).
Seams: `GET /api/panel` and `GET /api/analysis` via TestClient, over the real adapters.
"""

from __future__ import annotations

from datetime import UTC, date, datetime
from typing import Any

from fastapi.testclient import TestClient
from sqlalchemy.engine import Engine

from app.shared.unit import Unit
from tests.conftest import CLIENT_EMAIL, MovableClock, add_product
from tests.fakes.archive import archive_by_hand

DAY = date(2026, 10, 21)

ANALYSIS_STOCK_KEYS = {
    "product_id",
    "quantity",
    "status",
    "sold_out_since",
    "threshold",
    "days_left",
    "name",
}


def _stock(client: TestClient, product_id: int, quantity: str) -> None:
    priced = client.post(
        f"/api/products/{product_id}/prices",
        json={"effective_from": "2020-01-01", "list_price": 1_000},
    )
    assert priced.status_code == 201, priced.text
    entry = client.post(
        "/stock/entries",
        json={
            "product_id": product_id,
            "origin": "opening_stock",
            "quantity": quantity,
            "date": "2026-01-01",
        },
    )
    assert entry.status_code == 201, entry.text


def _product(client: TestClient, engine: Engine, name: str, unit: Unit, quantity: str) -> int:
    product_id = add_product(engine, CLIENT_EMAIL, name, unit)
    _stock(client, product_id, quantity)
    return product_id


def _gift(client: TestClient, product_id: int, quantity: str) -> None:
    response = client.post(
        "/sales",
        json={
            "date": DAY.isoformat(),
            "payment": {"kind": "paid", "payment_method_id": 1},
            "lines": [{"product_id": product_id, "quantity": quantity, "gift": True}],
        },
    )
    assert response.status_code == 201, response.text


def _get(client: TestClient, path: str) -> dict[str, Any]:
    response = client.get(path)
    assert response.status_code == 200, response.text
    body: dict[str, Any] = response.json()
    return body


def test_each_stock_row_and_each_low_stock_row_carries_its_products_unit(
    client: TestClient, engine: Engine, clock: MovableClock
) -> None:
    clock.set(datetime(2026, 10, 21, 18, 0, tzinfo=UTC))
    salt = _product(client, engine, "Sal", Unit.GRAM, "500")
    flour = _product(client, engine, "Harina", Unit.KILOGRAM, "10")
    eggs = _product(client, engine, "Huevos", Unit.UNIT, "30")
    threshold = client.put(f"/stock/products/{flour}/threshold", json={"quantity": "20"})
    assert threshold.status_code == 200, threshold.text

    body = _get(client, "/panel")

    assert {row["product_id"]: row["unit"] for row in body["stock"]} == {
        salt: "gram",
        flour: "kilogram",
        eggs: "unit",
    }
    low = body["today"]["low_stock"]
    assert [(row["product_id"], row["unit"]) for row in low["rows"]] == [(flour, "kilogram")]


def test_an_archived_gifted_product_is_no_row_and_the_panel_answers_200(
    client: TestClient, engine: Engine, clock: MovableClock
) -> None:
    clock.set(datetime(2026, 10, 21, 18, 0, tzinfo=UTC))
    salt = _product(client, engine, "Sal", Unit.GRAM, "500")
    ribbon = _product(client, engine, "Cinta", Unit.METER, "50")
    _gift(client, ribbon, "3")
    archive_by_hand(engine, ribbon)

    body = _get(client, "/panel")

    assert [row["product_id"] for row in body["stock"]] == [salt]
    assert ribbon not in {row["product_id"] for row in body["today"]["low_stock"]["rows"]}
    # The gift is in the period (today still carries its scalar quantity), and the Panel read.
    assert body["periods"]["today"]["quantity_gifted"] == 3


def test_a_gram_business_body_differs_from_before_only_by_the_unit_keys(
    client: TestClient, engine: Engine, clock: MovableClock
) -> None:
    clock.set(datetime(2026, 10, 21, 18, 0, tzinfo=UTC))
    salt = _product(client, engine, "Sal", Unit.GRAM, "5")
    threshold = client.put(f"/stock/products/{salt}/threshold", json={"quantity": "20"})
    assert threshold.status_code == 200, threshold.text

    body = _get(client, "/panel")

    stock_row = body["stock"][0]
    low_row = body["today"]["low_stock"]["rows"][0]
    assert set(stock_row) - {"unit"} == ANALYSIS_STOCK_KEYS
    assert set(low_row) - {"unit"} == {"product_id", "name", "quantity", "status"}
    assert (stock_row["unit"], low_row["unit"]) == ("gram", "gram")
    kept = _get(client, "/stock")["products"][0]
    assert {key: value for key, value in stock_row.items() if key not in ("unit", "name")} == {
        key: value for key, value in kept.items() if key != "unit"
    }


def test_analysis_stock_rows_carry_exactly_the_keys_they_always_did(
    client: TestClient, engine: Engine, clock: MovableClock
) -> None:
    clock.set(datetime(2026, 10, 21, 18, 0, tzinfo=UTC))
    _product(client, engine, "Sal", Unit.GRAM, "500")
    _product(client, engine, "Harina", Unit.KILOGRAM, "10")

    rows = _get(client, "/analysis")["stock"]

    assert len(rows) == 2
    assert all(set(row) == ANALYSIS_STOCK_KEYS for row in rows)

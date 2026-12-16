"""A Withdrawal reason line carries `pending_quantity_by_unit`, one entry per Unit in enum order,
never one figure adding two Units (GH-1483). Seams: `GET /api/panel` and `GET /api/analysis`
via TestClient, over the real adapters; a mixed business is built with `add_product`.
"""

from __future__ import annotations

from typing import Any

from fastapi.testclient import TestClient
from sqlalchemy.engine import Engine

from app.shared.unit import Unit
from tests.conftest import CLIENT_EMAIL, TODAY, add_product, reason_id

HOY = TODAY.isoformat()


def _entry(client: TestClient, product_id: int, *, quantity: str, total_cost: int) -> None:
    body: dict[str, Any] = {
        "product_id": product_id,
        "origin": "opening_stock",
        "quantity": quantity,
        "date": "2026-09-01",
        "total_cost": total_cost,
    }
    response = client.post("/stock/entries", json=body)
    assert response.status_code == 201, response.text


def _withdraw(client: TestClient, product_id: int, reason: str, quantity: str) -> None:
    response = client.post(
        "/stock/withdrawals",
        json={
            "reason_id": reason_id(client, reason),
            "date": HOY,
            "lines": [{"product_id": product_id, "quantity": quantity}],
        },
    )
    assert response.status_code == 201, response.text


def _line(figure: dict[str, Any], name: str) -> dict[str, Any]:
    [line] = [line for line in figure["withdrawals"] if line["name"] == name]
    return dict(line)


def _every_reason_line_of(client: TestClient, name: str) -> list[dict[str, Any]]:
    panel = client.get("/panel").json()
    analysis = client.get("/analysis").json()
    lines = [_line(panel["periods"][period], name) for period in ("today", "week", "month")]
    lines.append(_line(analysis["month"], name))
    lines.append(_line(analysis["weeks"][-1], name))
    lines.append(_line(analysis["months"][-1], name))
    lines.append(_line(analysis["since_first_record"], name))
    return lines


def test_a_mixed_business_reads_one_entry_per_unit_in_enum_order(
    client: TestClient, engine: Engine
) -> None:
    eggs = add_product(engine, CLIENT_EMAIL, "Huevos", Unit.UNIT)
    salt = add_product(engine, CLIENT_EMAIL, "Sal", Unit.GRAM)
    _withdraw(client, eggs, "Marketing", "3")
    _withdraw(client, salt, "Marketing", "20")

    for line in _every_reason_line_of(client, "Marketing"):
        assert "pending_quantity" not in line
        assert line["pending_quantity_by_unit"] == [
            {"unit": "unit", "quantity": 3.0},
            {"unit": "gram", "quantity": 20.0},
        ]


def test_a_gram_business_reads_one_gram_entry(client: TestClient, engine: Engine) -> None:
    salt = add_product(engine, CLIENT_EMAIL, "Sal", Unit.GRAM)
    _withdraw(client, salt, "Marketing", "20")

    for line in _every_reason_line_of(client, "Marketing"):
        assert line["pending_quantity_by_unit"] == [{"unit": "gram", "quantity": 20.0}]


def test_nothing_pending_reads_an_empty_list(client: TestClient, engine: Engine) -> None:
    salt = add_product(engine, CLIENT_EMAIL, "Sal", Unit.GRAM)
    _entry(client, salt, quantity="500", total_cost=10_000)
    _withdraw(client, salt, "Own use", "20")

    for line in _every_reason_line_of(client, "Own use"):
        assert line["pending_quantity_by_unit"] == []


MIXED_PENDING = [
    {"unit": "unit", "quantity": 3.0},
    {"unit": "gram", "quantity": 20.0},
]


def _mixed_business(client: TestClient, engine: Engine) -> None:
    eggs = add_product(engine, CLIENT_EMAIL, "Huevos", Unit.UNIT)
    salt = add_product(engine, CLIENT_EMAIL, "Sal", Unit.GRAM)
    _withdraw(client, eggs, "Marketing", "3")
    _withdraw(client, salt, "Marketing", "20")


def test_profit_of_a_mixed_business_reads_one_entry_per_unit_everywhere(
    client: TestClient, engine: Engine
) -> None:
    _mixed_business(client, engine)
    panel = client.get("/panel").json()
    analysis = client.get("/analysis").json()

    profits = [
        panel["today"]["month_profit"],
        analysis["weeks"][-1]["profit"],
        analysis["months"][-1]["profit"],
        analysis["since_first_record"]["profit"],
    ]
    for profit in profits:
        assert "pending_quantity" not in profit
        assert profit["pending_quantity_by_unit"] == MIXED_PENDING


def test_month_profit_matches_the_analysis_month_row_unit_by_unit(
    client: TestClient, engine: Engine
) -> None:
    _mixed_business(client, engine)

    month_profit = client.get("/panel").json()["today"]["month_profit"]
    month_row = client.get("/analysis").json()["months"][-1]["profit"]

    assert month_profit == month_row


def test_profit_of_a_gram_business_reads_one_gram_entry(
    client: TestClient, engine: Engine
) -> None:
    salt = add_product(engine, CLIENT_EMAIL, "Sal", Unit.GRAM)
    _withdraw(client, salt, "Marketing", "20")

    month_profit = client.get("/panel").json()["today"]["month_profit"]

    assert month_profit["pending_quantity_by_unit"] == [{"unit": "gram", "quantity": 20.0}]


def test_profit_with_nothing_recorded_reads_an_empty_list(client: TestClient) -> None:
    body = client.get("/panel").json()

    assert body["today"]["month_profit"] == {"amount": 0, "pending_quantity_by_unit": []}


def test_a_costed_business_reads_an_empty_profit_list_in_every_figure(
    client: TestClient, engine: Engine
) -> None:
    salt = add_product(engine, CLIENT_EMAIL, "Sal", Unit.GRAM)
    _entry(client, salt, quantity="500", total_cost=10_000)
    _withdraw(client, salt, "Own use", "20")

    panel = client.get("/panel").json()
    analysis = client.get("/analysis").json()

    assert panel["today"]["month_profit"]["pending_quantity_by_unit"] == []
    assert analysis["weeks"][-1]["profit"]["pending_quantity_by_unit"] == []
    assert analysis["months"][-1]["profit"]["pending_quantity_by_unit"] == []
    assert analysis["since_first_record"]["profit"]["pending_quantity_by_unit"] == []

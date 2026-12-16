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

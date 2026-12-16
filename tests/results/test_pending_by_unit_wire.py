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


def test_profit_of_a_gram_business_reads_one_gram_entry(client: TestClient, engine: Engine) -> None:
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


def _sell(client: TestClient, product_id: int, quantity: str) -> None:
    sale = client.post(
        "/sales",
        json={
            "payment": {"kind": "paid", "payment_method_id": 1},
            "lines": [{"product_id": product_id, "quantity": quantity}],
        },
    )
    assert sale.status_code == 201, sale.text


def _adjust(client: TestClient, product_id: int, quantity: str) -> None:
    response = client.post(
        "/stock/entries",
        json={"product_id": product_id, "origin": "adjustment", "quantity": quantity},
    )
    assert response.status_code == 201, response.text


def _priced(client: TestClient, engine: Engine, name: str, unit: Unit) -> int:
    product_id = add_product(engine, CLIENT_EMAIL, name, unit)
    prices = client.post(
        f"/api/products/{product_id}/prices",
        json={"effective_from": "2026-01-01", "list_price": 1_000},
    )
    assert prices.status_code in (200, 201), prices.text
    return product_id


def _sold_mixed_business(client: TestClient, engine: Engine) -> tuple[int, int]:
    """3 units and 6 g sold beyond every Lot: pending in both Units."""
    eggs = _priced(client, engine, "Huevos", Unit.UNIT)
    salt = _priced(client, engine, "Sal", Unit.GRAM)
    _entry(client, eggs, quantity="2", total_cost=200)
    _entry(client, salt, quantity="4", total_cost=400)
    _sell(client, eggs, "5")
    _sell(client, salt, "10")
    return eggs, salt


def test_cost_of_goods_of_a_mixed_business_reads_one_entry_per_unit_in_enum_order(
    client: TestClient, engine: Engine
) -> None:
    _sold_mixed_business(client, engine)

    analysis = client.get("/analysis").json()

    cost_of_goods = [
        analysis["weeks"][-1]["cost_of_goods"],
        analysis["months"][-1]["cost_of_goods"],
    ]
    for cost in cost_of_goods:
        assert cost["pending_quantity_by_unit"] == [
            {"unit": "unit", "quantity": 3.0},
            {"unit": "gram", "quantity": 6.0},
        ]


def test_shortfall_of_a_mixed_business_reads_one_entry_per_unit_in_enum_order(
    client: TestClient, engine: Engine
) -> None:
    eggs = _priced(client, engine, "Huevos", Unit.UNIT)
    salt = _priced(client, engine, "Sal", Unit.GRAM)
    _adjust(client, eggs, "-4")
    _adjust(client, salt, "-8")

    analysis = client.get("/analysis").json()

    for row in (analysis["month"], analysis["weeks"][-1], analysis["months"][-1]):
        assert "pending_quantity" not in row["shortfall"]
        assert row["shortfall"]["pending_quantity_by_unit"] == [
            {"unit": "unit", "quantity": 4.0},
            {"unit": "gram", "quantity": 8.0},
        ]


def test_average_margin_of_a_mixed_business_reads_one_entry_per_unit(
    client: TestClient, engine: Engine
) -> None:
    _sold_mixed_business(client, engine)

    margin = client.get("/analysis").json()["month"]["average_margin"]

    assert "pending_quantity" not in margin
    assert margin["pending_quantity_by_unit"] == [
        {"unit": "unit", "quantity": 3.0},
        {"unit": "gram", "quantity": 6.0},
    ]


def test_a_product_row_s_margin_and_cost_carry_that_product_s_unit(
    client: TestClient, engine: Engine
) -> None:
    eggs, salt = _sold_mixed_business(client, engine)

    rows = {row["product_id"]: row for row in client.get("/analysis").json()["month"]["products"]}

    assert (rows[eggs]["margin"]["unit"], rows[eggs]["cost"]["unit"]) == ("unit", "unit")
    assert (rows[salt]["margin"]["unit"], rows[salt]["cost"]["unit"]) == ("gram", "gram")
    assert rows[eggs]["margin"]["pending_quantity"] == 3.0
    assert rows[salt]["cost"]["pending_quantity"] == 6.0


def test_a_gram_business_reads_its_row_costs_and_average_margin_in_one_gram_entry(
    client: TestClient, engine: Engine
) -> None:
    salt = _priced(client, engine, "Sal", Unit.GRAM)
    _entry(client, salt, quantity="4", total_cost=400)
    _sell(client, salt, "10")

    month = client.get("/analysis").json()["month"]

    gram = [{"unit": "gram", "quantity": 6.0}]
    assert month["average_margin"]["pending_quantity_by_unit"] == gram
    assert month["products"][0]["margin"]["unit"] == "gram"


def test_a_line_pending_in_one_unit_and_costed_in_another_shows_amount_and_that_unit(
    client: TestClient, engine: Engine
) -> None:
    eggs = _priced(client, engine, "Huevos", Unit.UNIT)
    salt = _priced(client, engine, "Sal", Unit.GRAM)
    _entry(client, eggs, quantity="5", total_cost=500)
    _sell(client, eggs, "5")
    _sell(client, salt, "10")

    cost = client.get("/analysis").json()["months"][-1]["cost_of_goods"]

    assert cost == {
        "amount": 500,
        "pending_quantity_by_unit": [{"unit": "gram", "quantity": 10.0}],
        "all_pending": False,
    }


def test_nothing_pending_reads_empty_row_costs_and_average_margin(
    client: TestClient, engine: Engine
) -> None:
    salt = _priced(client, engine, "Sal", Unit.GRAM)
    _entry(client, salt, quantity="40", total_cost=4_000)
    _sell(client, salt, "10")

    analysis = client.get("/analysis").json()

    assert analysis["month"]["average_margin"]["pending_quantity_by_unit"] == []
    assert analysis["months"][-1]["cost_of_goods"]["pending_quantity_by_unit"] == []

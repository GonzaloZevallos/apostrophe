"""The Sold quantity per Unit through `analyse`, the panel's figures and the wire (ADR-0056).
Seams: `analyse` over a fake `ProductUnits`, and `GET /panel` and `GET /analysis`."""

from __future__ import annotations

from collections.abc import Mapping, Sequence
from datetime import UTC, date, datetime

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.engine import Engine

from app.results.application.analyse import Analysis, analyse
from app.results.application.ports import StockFiguresAnswer
from app.results.application.units_for import UnitMissing
from app.results.domain.ledger import (
    DrawRow,
    ExpenseRecord,
    PaymentRecord,
    PurchaseRecord,
    ReasonRecord,
    SaleRecord,
)
from app.shared.quantity import Quantity
from app.shared.unit import QuantityByUnit, Unit
from tests.conftest import CLIENT_EMAIL, MovableClock, add_product
from tests.fakes.archive import archive_by_hand

TODAY = date(2026, 10, 14)


class _Stock:
    def __init__(self, draws: Sequence[DrawRow]) -> None:
        self._draws = tuple(draws)

    def read(self, today: date) -> StockFiguresAnswer:
        return StockFiguresAnswer(rows=(), draws=self._draws)


class _Ledger:
    def all(self) -> Sequence[SaleRecord]:
        return ()


class _Payments:
    def all(self) -> Sequence[PaymentRecord]:
        return ()


class _Expenses:
    def all(self) -> Sequence[ExpenseRecord]:
        return ()


class _Reasons:
    def all(self) -> Sequence[ReasonRecord]:
        return ()


class _Purchases:
    def purchases(self) -> Sequence[PurchaseRecord]:
        return ()

    def earliest_entry_day(self) -> date | None:
        return None


class _Units:
    def __init__(self, units: Mapping[int, Unit]) -> None:
        self._units = units
        self.calls = 0

    def units(self) -> Mapping[int, Unit]:
        self.calls += 1
        return self._units


def _sold(day: date, product_id: int, quantity: str) -> DrawRow:
    return DrawRow(
        kind="sold",
        day=day,
        variety_id=product_id,
        variety_name=f"Product {product_id}",
        sale_id=1,
        line_total=1_000,
        quantity=Quantity.of(quantity),
        costed=0,
        pending=Quantity.of("0"),
    )


def _analyse(units: _Units, draws: Sequence[DrawRow]) -> Analysis:
    return analyse(
        _Stock(draws),
        _Ledger(),
        _Payments(),
        _Expenses(),
        _Purchases(),
        _Reasons(),
        units,
        today=TODAY,
        month=None,
    )


def test_analyse_with_draws_reads_the_units_once() -> None:
    units = _Units({1: Unit.GRAM, 2: Unit.METER})

    answer = _analyse(units, [_sold(TODAY, 1, "3")])

    assert units.calls == 1
    assert answer.product_units == (Unit.GRAM, Unit.METER)
    assert answer.figures.month.quantity_sold_by_unit == QuantityByUnit(
        [(Unit.GRAM, Quantity.of("3"))]
    )


def test_analyse_with_no_records_reads_the_units_once() -> None:
    units = _Units({})

    answer = _analyse(units, [])

    assert units.calls == 1
    assert answer.product_units == ()


def test_analyse_fails_on_a_drawn_product_with_no_unit() -> None:
    with pytest.raises(UnitMissing, match=r"no Unit for products \[9\]"):
        _analyse(_Units({1: Unit.GRAM}), [_sold(TODAY, 9, "3")])


def test_the_wire_carries_the_sold_list_and_the_product_units(
    client: TestClient, engine: Engine, clock: MovableClock
) -> None:
    clock.set(datetime(2026, 10, 21, 18, 0, tzinfo=UTC))
    salt = add_product(engine, CLIENT_EMAIL, "Sal", Unit.GRAM)
    ribbon = add_product(engine, CLIENT_EMAIL, "Cinta", Unit.METER)
    for product_id in (salt, ribbon):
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
                "quantity": "500",
                "date": "2026-01-01",
            },
        )
        assert entry.status_code == 201, entry.text
        sale = client.post(
            "/sales",
            json={
                "date": "2026-10-21",
                "payment": {"kind": "paid", "payment_method_id": 1},
                "lines": [{"product_id": product_id, "quantity": "2"}],
            },
        )
        assert sale.status_code == 201, sale.text
    archive_by_hand(engine, ribbon)

    for path in ("/panel", "/analysis"):
        response = client.get(path)
        assert response.status_code == 200, response.text
        body = response.json()
        assert body["product_units"] == ["gram", "meter"]
    assert client.get("/panel").json()["periods"]["today"]["quantity_sold_by_unit"] == [
        {"unit": "gram", "quantity": 2},
        {"unit": "meter", "quantity": 2},
    ]

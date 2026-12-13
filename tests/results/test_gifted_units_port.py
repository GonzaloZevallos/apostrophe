"""The Unit of gifted Products read through results' `ProductUnits` port (ADR-0056).
Seams: `gifted_units`, `GET /panel` and `GET /analysis`.

Covers: one call and none without Gifts, `UnitMissing` and the 500 it ends as on
`/analysis`, `/panel` reading no Unit at all, a flat statement count and an Archived
product's Gift.
"""

from __future__ import annotations

from collections.abc import Collection, Mapping
from datetime import UTC, date, datetime
from typing import Any

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy.engine import Engine

from app.results.application.gifted_units import UnitMissing, gifted_units
from app.results.domain.ledger import DrawRow
from app.results.domain.period_figures import scan
from app.shared.quantity import Quantity
from app.shared.unit import Unit
from tests.conftest import CLIENT_EMAIL, MovableClock, add_product
from tests.fakes.archive import archive_by_hand
from tests.statement_log import captured_statements

DAY = date(2026, 10, 21)  # a Wednesday: Mon 19th starts the week, the month starts on the 1st


class _FakePort:
    def __init__(self, units: Mapping[int, Unit]) -> None:
        self.units = units
        self.calls: list[frozenset[int]] = []

    def units_of(self, product_ids: Collection[int]) -> Mapping[int, Unit]:
        self.calls.append(frozenset(product_ids))
        return {pid: unit for pid, unit in self.units.items() if pid in product_ids}


def _gift(day: date, product_id: int, quantity: str) -> DrawRow:
    return DrawRow(
        kind="gifted",
        day=day,
        variety_id=product_id,
        variety_name=f"Product {product_id}",
        sale_id=1,
        line_total=0,
        quantity=Quantity.of(quantity),
        costed=0,
        pending=Quantity.of("0"),
    )


def _scan(draws: list[DrawRow]) -> Any:
    buckets, _ = scan(
        draws=draws,
        sales=[],
        payments=[],
        expenses=[],
        purchases=[],
        earliest_entry_day=DAY,
    )
    return buckets


def test_gifted_units_makes_exactly_one_call_for_every_gifted_product() -> None:
    port = _FakePort({1: Unit.GRAM, 2: Unit.UNIT, 3: Unit.KILOGRAM})
    buckets = _scan([_gift(DAY, 1, "2"), _gift(DAY, 2, "1"), _gift(date(2026, 9, 1), 1, "1")])

    units = gifted_units(buckets, port)

    assert port.calls == [frozenset({1, 2})]
    assert units == {1: Unit.GRAM, 2: Unit.UNIT}


def test_gifted_units_does_not_call_the_port_without_gifts() -> None:
    port = _FakePort({1: Unit.GRAM})

    assert gifted_units(_scan([]), port) == {}
    assert port.calls == []


def test_gifted_units_raises_unit_missing_for_a_product_the_port_leaves_out() -> None:
    port = _FakePort({1: Unit.GRAM})
    buckets = _scan([_gift(DAY, 1, "2"), _gift(DAY, 7, "1")])

    with pytest.raises(UnitMissing, match=r"\[7\]"):
        gifted_units(buckets, port)


class _LeavesEveryIdOut:
    def units_of(self, product_ids: Collection[int]) -> Mapping[int, Unit]:
        return {}


def _gift_sale(client: TestClient, product_id: int, quantity: str, on: date) -> None:
    response = client.post(
        "/sales",
        json={
            "date": on.isoformat(),
            "payment": {"kind": "paid", "payment_method_id": 1},
            "lines": [{"product_id": product_id, "quantity": quantity, "gift": True}],
        },
    )
    assert response.status_code == 201, response.text


def _stocked(client: TestClient, product_id: int, quantity: str = "500") -> None:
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


def _gram_product(client: TestClient, name: str) -> int:
    created = client.post("/api/products", json={"name": name})
    assert created.status_code == 201, created.text
    product_id = int(created.json()["id"])
    _stocked(client, product_id)
    return product_id


def _other_unit_product(
    client: TestClient, engine: Engine, name: str, unit: Unit, quantity: str = "500"
) -> int:
    product_id = add_product(engine, CLIENT_EMAIL, name, unit)
    _stocked(client, product_id, quantity)
    return product_id


def test_a_gifted_product_the_port_leaves_out_ends_as_a_500_on_analysis_only(
    app: FastAPI, client: TestClient, clock: MovableClock
) -> None:
    clock.set(datetime(2026, 10, 21, 18, 0, tzinfo=UTC))
    product_id = _gram_product(client, "Sal")
    _gift_sale(client, product_id, "2", DAY)
    app.state.results_product_units = lambda session, business_id: _LeavesEveryIdOut()

    with TestClient(
        app,
        raise_server_exceptions=False,
        headers={"Authorization": client.headers["Authorization"]},
    ) as probe:
        analysis = probe.get("/analysis")
        panel = probe.get("/panel")

    assert analysis.status_code == 500
    assert panel.status_code == 200


@pytest.mark.parametrize("path", ["/panel", "/analysis"])
def test_a_gift_of_an_archived_product_answers_200(
    client: TestClient, engine: Engine, clock: MovableClock, path: str
) -> None:
    clock.set(datetime(2026, 10, 21, 18, 0, tzinfo=UTC))
    product_id = _gram_product(client, "Vieja")
    _gift_sale(client, product_id, "2", DAY)
    archive_by_hand(engine, product_id)

    assert client.get(path).status_code == 200


def _count(engine: Engine, client: TestClient, path: str) -> int:
    with captured_statements(engine) as statements:
        response = client.get(path)
        assert response.status_code == 200, response.text
    return len(statements)


@pytest.mark.parametrize(("path", "unit_reads"), [("/panel", 0), ("/analysis", 1)])
def test_gifts_cost_the_unit_reads_of_the_route_and_the_count_stays_flat(
    client: TestClient,
    other_client: TestClient,
    engine: Engine,
    clock: MovableClock,
    path: str,
    unit_reads: int,
) -> None:
    clock.set(datetime(2026, 10, 21, 18, 0, tzinfo=UTC))
    plain = _gram_product(other_client, "Sal")
    other_client.post(
        "/sales",
        json={
            "date": DAY.isoformat(),
            "payment": {"kind": "paid", "payment_method_id": 1},
            "lines": [{"product_id": plain, "quantity": "1"}],
        },
    )
    without_gifts = _count(engine, other_client, path)

    salt = _gram_product(client, "Sal")
    client.post(
        "/sales",
        json={
            "date": DAY.isoformat(),
            "payment": {"kind": "paid", "payment_method_id": 1},
            "lines": [{"product_id": salt, "quantity": "1"}],
        },
    )
    _gift_sale(client, salt, "2", DAY)
    one_gift = _count(engine, client, path)

    ribbon = _other_unit_product(client, engine, "Cinta", Unit.METER)
    eggs = _other_unit_product(client, engine, "Huevos", Unit.UNIT)
    for weeks_back, product_id in enumerate([salt, ribbon, eggs, salt, ribbon, eggs], start=1):
        _gift_sale(client, product_id, "1", date.fromordinal(DAY.toordinal() - 7 * weeks_back))
    many_gifts = _count(engine, client, path)

    assert one_gift == without_gifts + unit_reads
    assert many_gifts == one_gift

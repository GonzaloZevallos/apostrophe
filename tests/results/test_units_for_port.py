"""The Unit of Products read through results' `ProductUnits` port (ADR-0056).
Seams: `units_for`, `read_panel`, `analyse`, `GET /panel` and `GET /analysis`.

Covers: one call and none for an empty set, `UnitMissing` and the 500 it ends as, a flat
statement count, an Archived product's Gift, and the panel agreeing with Análisis for a
mixed business over the real adapters.
"""

from __future__ import annotations

from collections.abc import Collection, Mapping
from datetime import UTC, date, datetime
from typing import Any

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session

from app.accounts.adapters.sql_accounts import SqlAccounts
from app.accounts.domain.account import Email
from app.clock import BUSINESS_TIMEZONE
from app.products.adapters.results_units import SqlResultsProductUnits
from app.results.application.analyse import analyse
from app.results.application.read_panel import read_panel
from app.results.application.units_for import UnitMissing, units_for
from app.results.domain.ledger import DrawKind, DrawRow, drawn_product_ids
from app.results.domain.period_figures import scan
from app.shared.quantity import Quantity
from app.shared.unit import QuantityByUnit, Unit
from tests.conftest import CLIENT_EMAIL, OTHER_EMAIL, MovableClock, add_product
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


def test_units_for_makes_exactly_one_call_for_a_non_empty_set() -> None:
    port = _FakePort({1: Unit.GRAM, 2: Unit.UNIT, 3: Unit.KILOGRAM})

    units = units_for({1, 2}, port)

    assert port.calls == [frozenset({1, 2})]
    assert units == {1: Unit.GRAM, 2: Unit.UNIT}


def test_units_for_does_not_call_the_port_for_an_empty_set() -> None:
    port = _FakePort({1: Unit.GRAM})

    assert units_for(set(), port) == {}
    assert port.calls == []


def test_units_for_raises_unit_missing_for_a_product_the_port_leaves_out() -> None:
    port = _FakePort({1: Unit.GRAM})

    with pytest.raises(UnitMissing, match=r"\[7\]"):
        units_for({1, 7}, port)


class _RecordingPort:
    def __init__(self) -> None:
        self.calls: list[list[int]] = []

    def units_of(self, product_ids: Collection[int]) -> Mapping[int, Unit]:
        self.calls.append(sorted(product_ids))
        return {1: Unit.GRAM}


def test_units_for_hands_the_port_each_id_once_for_a_list_with_a_duplicate() -> None:
    port = _RecordingPort()

    with pytest.raises(UnitMissing, match=r"\[7\]"):
        units_for([1, 1, 7], port)

    assert port.calls == [[1, 7]]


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


def _draw(kind: DrawKind, product_id: int, reason_id: int | None = None) -> DrawRow:
    return DrawRow(
        kind=kind,
        day=DAY,
        variety_id=product_id,
        variety_name=None,
        sale_id=None,
        line_total=None,
        quantity=Quantity.of("1"),
        costed=0,
        pending=Quantity.of("0"),
        reason_id=reason_id,
    )


def test_units_for_the_drawn_products_makes_one_call_over_every_kind_of_draw() -> None:
    port = _FakePort({1: Unit.GRAM, 2: Unit.UNIT, 3: Unit.KILOGRAM, 4: Unit.METER, 5: Unit.LITER})
    rows = [
        _gift(DAY, 1, "2"),
        _gift(date(2026, 9, 1), 1, "1"),
        _draw("shortfall", 3),
        _draw("withdrawal", 4, reason_id=9),
        _sold(2),
    ]

    units = units_for(drawn_product_ids(rows), port)

    assert port.calls == [frozenset({1, 2, 3, 4})]
    assert units == {1: Unit.GRAM, 2: Unit.UNIT, 3: Unit.KILOGRAM, 4: Unit.METER}


def test_a_drawn_product_the_port_leaves_out_raises_unit_missing() -> None:
    port = _FakePort({1: Unit.GRAM})

    with pytest.raises(UnitMissing, match=r"no Unit for products \[7\]"):
        units_for(drawn_product_ids([_gift(DAY, 1, "2"), _draw("shortfall", 7)]), port)


def test_scan_stores_the_units_it_was_handed_on_the_buckets() -> None:
    units = {1: Unit.GRAM, 2: Unit.UNIT}

    buckets, _ = scan(
        draws=[_gift(DAY, 1, "2")],
        sales=[],
        payments=[],
        expenses=[],
        purchases=[],
        earliest_entry_day=DAY,
        units=units,
    )

    assert buckets.product_units == units


def _sold(product_id: int) -> DrawRow:
    return DrawRow(
        kind="sold",
        day=DAY,
        variety_id=product_id,
        variety_name=f"Product {product_id}",
        sale_id=2,
        line_total=100,
        quantity=Quantity.of("1"),
        costed=0,
        pending=Quantity.of("0"),
    )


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


@pytest.mark.parametrize("path", ["/panel", "/analysis"])
def test_a_gifted_product_the_port_leaves_out_ends_as_a_500(
    app: FastAPI, client: TestClient, clock: MovableClock, path: str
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
        response = probe.get(path)

    assert response.status_code == 500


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


@pytest.mark.parametrize("path", ["/panel", "/analysis"])
def test_gifts_cost_exactly_one_statement_and_the_count_stays_flat(
    client: TestClient,
    other_client: TestClient,
    engine: Engine,
    clock: MovableClock,
    path: str,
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

    # Draws cost the one `units_of` statement; more Products, Units and gifts add none.
    assert one_gift == without_gifts + 1
    assert many_gifts == one_gift


def _ports(app: FastAPI, engine: Engine) -> Any:
    with Session(engine) as session:
        user = SqlAccounts(session).user_by_email(Email.of(CLIENT_EMAIL))
        assert user is not None
        business_id = user.business_id

        def build(name: str) -> Any:
            return getattr(app.state, name)(session, business_id)

        now = datetime(2026, 10, 21, 18, 0, tzinfo=UTC)
        panel = read_panel(
            now,
            BUSINESS_TIMEZONE,
            build("stock_figures"),
            build("sales_ledger"),
            build("payments_ledger"),
            build("expenses_ledger"),
            build("purchases_ledger"),
            build("debt_summary"),
            build("results_withdrawal_reasons"),
            build("results_payment_methods"),
            build("results_product_units"),
        )
        analysis = analyse(
            build("stock_figures"),
            build("sales_ledger"),
            build("payments_ledger"),
            build("expenses_ledger"),
            build("purchases_ledger"),
            build("results_withdrawal_reasons"),
            build("results_product_units"),
            today=DAY,
            month=None,
        )
        return panel, analysis


def test_the_panel_week_and_month_equal_analysis_for_a_mixed_business(
    app: FastAPI, client: TestClient, engine: Engine, clock: MovableClock
) -> None:
    clock.set(datetime(2026, 10, 21, 18, 0, tzinfo=UTC))
    salt = _gram_product(client, "Sal")
    flour = _other_unit_product(client, engine, "Harina", Unit.KILOGRAM)
    eggs = _other_unit_product(client, engine, "Huevos", Unit.UNIT)
    _gift_sale(client, salt, "2", DAY)
    _gift_sale(client, flour, "3", DAY)
    _gift_sale(client, eggs, "4", date(2026, 10, 5))
    _gift_sale(client, flour, "1", date(2026, 10, 5))
    _gift_sale(client, salt, "7", date(2026, 9, 20))
    archive_by_hand(engine, eggs)

    panel, analysis = _ports(app, engine)

    week_row = analysis.figures.weeks[-1]
    month_row = analysis.figures.months[-1]
    assert (week_row.first_day, week_row.last_day) == (
        panel.week.period.start,
        panel.week.period.end,
    )
    assert panel.week.quantity_gifted_by_unit == week_row.quantity_gifted_by_unit
    assert panel.month.quantity_gifted_by_unit == month_row.quantity_gifted_by_unit
    assert panel.month.quantity_gifted_by_unit == analysis.figures.month.quantity_gifted_by_unit
    assert list(panel.week.quantity_gifted_by_unit.items()) == [
        (Unit.GRAM, Quantity.of("2")),
        (Unit.KILOGRAM, Quantity.of("3")),
    ]
    assert list(panel.month.quantity_gifted_by_unit.items()) == [
        (Unit.UNIT, Quantity.of("4")),
        (Unit.GRAM, Quantity.of("2")),
        (Unit.KILOGRAM, Quantity.of("4")),
    ]
    assert panel.week.quantity_gifted_by_unit != QuantityByUnit(())


def test_the_port_resolves_an_archived_product_and_leaves_another_business_out(
    client: TestClient, other_client: TestClient, engine: Engine
) -> None:
    mine = add_product(engine, CLIENT_EMAIL, "Mia", Unit.LITER)
    old = add_product(engine, CLIENT_EMAIL, "Vieja", Unit.METER)
    theirs = add_product(engine, OTHER_EMAIL, "Ajena", Unit.KILOGRAM)
    archive_by_hand(engine, old)

    with Session(engine) as session:
        user = SqlAccounts(session).user_by_email(Email.of(CLIENT_EMAIL))
        assert user is not None
        units = SqlResultsProductUnits(session, user.business_id).units_of({mine, old, theirs})

    assert units == {mine: Unit.LITER, old: Unit.METER}

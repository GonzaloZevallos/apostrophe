"""Builders for the plain records results' domain reads."""

from __future__ import annotations

from collections import defaultdict
from collections.abc import Mapping, Sequence
from datetime import UTC, date, datetime, time

from fastapi.testclient import TestClient

from app.results.domain.figures import AnalysisFigures
from app.results.domain.ledger import (
    DrawRow,
    ExpenseRecord,
    PaymentRecord,
    PurchaseRecord,
    ReasonRecord,
    SaleRecord,
)
from app.results.domain.period_figures import analysis_figures, scan
from app.shared.calendar import Month
from app.shared.quantity import Quantity
from app.shared.unit import QuantityByUnit, Unit
from tests.conftest import TODAY

# Every Product sold by the gram: the Unit map of a test that does not care about Units.
ALL_GRAM: Mapping[int, Unit] = defaultdict(lambda: Unit.GRAM)


def sale_record(
    sale_id: int,
    day: date,
    *,
    total: int,
    shipping: int = 0,
    recorded_at: datetime | None = None,
) -> SaleRecord:
    """A Sale record; unless told otherwise it was recorded at 15:00 UTC on its own date."""
    return SaleRecord(
        sale_id=sale_id,
        day=day,
        shipping=shipping,
        total=total,
        recorded_at=recorded_at or datetime.combine(day, time(15, 0), tzinfo=UTC),
    )


def period_figures(
    *,
    today: date,
    month: Month,
    draws: Sequence[DrawRow],
    sales: Sequence[SaleRecord],
    payments: Sequence[PaymentRecord],
    expenses: Sequence[ExpenseRecord],
    purchases: Sequence[PurchaseRecord],
    earliest_entry_day: date | None,
    reasons: Sequence[ReasonRecord] = (),
    units: Mapping[int, Unit] | None = None,
) -> AnalysisFigures:
    """Análisis's figures from raw ledgers: what `analyse` does with `scan` and
    `analysis_figures`, with the Unit of each gifted Product given by the test."""
    resolved = ALL_GRAM if units is None else units
    buckets, first_record = scan(
        draws, sales, payments, expenses, purchases, earliest_entry_day, reasons, units=resolved
    )
    return analysis_figures(
        buckets,
        first_record,
        today=today,
        month=month,
        units=resolved,
    )


def grams_by_unit(value: str) -> QuantityByUnit:
    """The quantity `value` in grams as a `QuantityByUnit`: empty when it is zero."""
    return QuantityByUnit([(Unit.GRAM, Quantity.of(value))])


def variety_with_price(client: TestClient, name: str, list_price: int) -> int:
    variety = client.post("/api/products", json={"name": name}).json()
    client.post(
        f"/api/products/{variety['id']}/prices",
        json={"effective_from": "2026-01-01", "list_price": list_price},
    )
    return int(variety["id"])


def seed_week_with_a_gift_a_purchase_an_expense_and_a_payment(client: TestClient) -> None:
    """Inside today's week and month: a sold line, a gifted line, a Purchase, an Expense
    and (through the paid Sale) a Payment; plus a sale in an earlier month."""
    variety_id = variety_with_price(client, "Flor", 1_000)
    entry = client.post(
        "/stock/entries",
        json={
            "product_id": variety_id,
            "origin": "purchase",
            "quantity": "50",
            "total_cost": 5_000,
            "date": TODAY.isoformat(),
        },
    )
    assert entry.status_code == 201, entry.text
    sales = [
        ("2026-09-10", "2", False),
        (TODAY.isoformat(), "3", False),
        (TODAY.isoformat(), "4", False),
        (TODAY.isoformat(), "2", True),
    ]
    for day, quantity, gift in sales:
        sale = client.post(
            "/sales",
            json={
                "date": day,
                "payment": {"kind": "paid", "payment_method_id": 1},
                "lines": [{"product_id": variety_id, "quantity": quantity, "gift": gift}],
            },
        )
        assert sale.status_code == 201, sale.text
    category = client.post("/expense-categories", json={"name": "Varios"}).json()
    expense = client.post(
        "/expenses",
        json={
            "spent_on": TODAY.isoformat(),
            "category_id": category["id"],
            "amount": 300,
            "detail": "gasto",
        },
    )
    assert expense.status_code == 201, expense.text

"""Builders for the plain records results' domain reads."""

from __future__ import annotations

from collections import defaultdict
from collections.abc import Mapping, Sequence
from datetime import UTC, date, datetime, time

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

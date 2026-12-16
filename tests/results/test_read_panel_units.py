"""`read_panel`'s one Unit read over a fake `ProductUnits` (ADR-0056): the id set handed to
`units_of` holds the listed Products and the Products drawn from on or after the earliest
window start, and no one else (GH-1484)."""

from __future__ import annotations

from collections.abc import Collection, Mapping, Sequence
from datetime import UTC, date, datetime, timedelta

import pytest

from app.results.application.ports import (
    Debts,
    StockFiguresAnswer,
)
from app.results.application.read_panel import Panel, read_panel
from app.results.application.units_for import UnitMissing
from app.results.domain.ledger import (
    DrawRow,
    ExpenseRecord,
    PaymentMethodRecord,
    PaymentRecord,
    PurchaseRecord,
    ReasonRecord,
    SaleRecord,
)
from app.results.domain.periods import periods
from app.shared.quantity import Quantity
from app.shared.unit import QuantityByUnit, Unit

TODAY = date(2026, 10, 14)  # a Wednesday: the month starts on the 1st, before its week
NOW = datetime(2026, 10, 14, 15, 0, tzinfo=UTC)
_PERIODS = periods(TODAY)
WINDOW_START = min(p.start for p in (_PERIODS.today, _PERIODS.week, _PERIODS.month))
MARKETING = 1

BEFORE_WINDOW = 10  # Archived: its only draw is the day before the earliest window start
ON_WINDOW_START = 11  # Archived: its only draw is on the earliest window start


class _Stock:
    def __init__(self, draws: Sequence[DrawRow]) -> None:
        self._draws = tuple(draws)

    def read(self, today: date) -> StockFiguresAnswer:
        return StockFiguresAnswer(rows=(), draws=self._draws)


class _Sales:
    def all(self) -> Sequence[SaleRecord]:
        return ()


class _Payments:
    def all(self) -> Sequence[PaymentRecord]:
        return ()


class _Expenses:
    def all(self) -> Sequence[ExpenseRecord]:
        return ()


class _Methods:
    def all(self) -> Sequence[PaymentMethodRecord]:
        return ()


class _Purchases:
    def purchases(self) -> Sequence[PurchaseRecord]:
        return ()

    def earliest_entry_day(self) -> date | None:
        return None


class _Debts:
    def read(self, today: date) -> Debts:
        return Debts(total_owed=0, sales_owing_count=0, debtors=())


class _Units:
    def __init__(self, units: Mapping[int, Unit]) -> None:
        self._units = units
        self.calls: list[frozenset[int]] = []

    def units_of(self, product_ids: Collection[int]) -> Mapping[int, Unit]:
        self.calls.append(frozenset(product_ids))
        return {pid: unit for pid, unit in self._units.items() if pid in product_ids}


def _withdrawal(product_id: int, day: date) -> DrawRow:
    return DrawRow(
        kind="withdrawal",
        day=day,
        variety_id=product_id,
        variety_name=None,
        sale_id=None,
        line_total=None,
        quantity=Quantity.of("4"),
        costed=None,
        pending=Quantity.of("4"),
        reason_id=MARKETING,
    )


class _Reasons:
    def all(self) -> Sequence[ReasonRecord]:
        return (ReasonRecord(MARKETING, "Marketing", 0),)


def _read(units: _Units, draws: Sequence[DrawRow]) -> Panel:
    return read_panel(
        NOW,
        UTC,
        _Stock(draws),
        _Sales(),
        _Payments(),
        _Expenses(),
        _Purchases(),
        _Debts(),
        _Reasons(),
        _Methods(),
        units,
    )


def test_the_unit_read_excludes_a_product_drawn_only_before_every_window() -> None:
    units = _Units({BEFORE_WINDOW: Unit.GRAM, ON_WINDOW_START: Unit.LITER})
    draws = [
        _withdrawal(BEFORE_WINDOW, WINDOW_START - timedelta(days=1)),
        _withdrawal(ON_WINDOW_START, WINDOW_START),
    ]

    panel = _read(units, draws)

    assert units.calls == [frozenset({ON_WINDOW_START})]
    [reason] = panel.month.withdrawals
    assert reason.pending_quantity_by_unit == QuantityByUnit([(Unit.LITER, Quantity.of("4"))])


def test_a_product_drawn_before_every_window_needs_no_unit_at_all() -> None:
    units = _Units({})

    panel = _read(units, [_withdrawal(BEFORE_WINDOW, WINDOW_START - timedelta(days=1))])

    assert units.calls == []
    assert panel.month.withdrawals == ()


def test_a_product_drawn_in_a_window_with_no_unit_fails_the_read() -> None:
    with pytest.raises(UnitMissing):
        _read(_Units({}), [_withdrawal(ON_WINDOW_START, WINDOW_START)])

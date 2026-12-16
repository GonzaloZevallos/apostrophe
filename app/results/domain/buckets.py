"""The day-total helpers `Buckets` stands on: `row_cost`, the only place a cost line's
`all_pending` is decided, `merged`, the only way two `QuantityByUnit`
are combined, the per-day totals and the day range (ADR-0020)."""

from __future__ import annotations

from collections.abc import Iterable, Mapping, Sequence
from dataclasses import dataclass, field
from datetime import date, timedelta

from app.results.domain.figures import RowCost
from app.shared.quantity import Quantity
from app.shared.unit import QuantityByUnit, Unit

ZERO = Quantity(0)


def row_cost(
    amount: int, pending_by_unit: QuantityByUnit, quantity_by_unit: QuantityByUnit
) -> RowCost:
    """A cost line's costed amount and pending quantity per Unit, with `all_pending` set
    exactly when there is a quantity and all of it is pending, Unit by Unit. The only place
    that rule exists: a lot costed at $0 (a harvest) is costed, so "amount == 0" is not the
    test. `QuantityByUnit` has no `__bool__`, so emptiness is compared, never truth-tested."""
    return RowCost(
        amount=amount,
        pending_quantity_by_unit=pending_by_unit,
        all_pending=quantity_by_unit != QuantityByUnit(()) and pending_by_unit == quantity_by_unit,
    )


def merged(*maps: QuantityByUnit) -> QuantityByUnit:
    """The maps combined: the same Unit adds up, different Units stay apart, zeros drop
    out. The only way two or more `QuantityByUnit` are merged."""
    return QuantityByUnit(item for m in maps for item in m.items())


def _line_cost(days: Sequence[_UnitCostDayTotals], units: Mapping[int, Unit]) -> RowCost | None:
    """The sum of one cost line's day buckets, `None` with no day at all. `units` is
    indexed strictly, for every Product drawn in the days."""
    if not days:
        return None
    return row_cost(
        sum(t.costed for t in days),
        _pending_by_unit(days, units),
        _quantity_by_unit(days, units),
    )


def _pending_by_unit(
    days: Iterable[_DayTotals | _UnitCostDayTotals], units: Mapping[int, Unit]
) -> QuantityByUnit:
    return QuantityByUnit(
        (units[product_id], quantity)
        for day in days
        for product_id, quantity in day.pending_by_product.items()
    )


def _quantity_by_unit(
    days: Iterable[_DayTotals | _UnitCostDayTotals], units: Mapping[int, Unit]
) -> QuantityByUnit:
    return QuantityByUnit(
        (units[product_id], quantity)
        for day in days
        for product_id, quantity in day.quantity_by_product.items()
    )


def _days(start: date, end_inclusive: date) -> list[date]:
    if start > end_inclusive:
        return []
    count = (end_inclusive - start).days + 1
    return [start + timedelta(days=i) for i in range(count)]


@dataclass
class _DayTotals:
    sales_without_shipping: int = 0
    quantity: Quantity = ZERO
    quantity_sold: Quantity = ZERO
    costed_cost: int = 0
    sales_of_costed: int = 0
    # Per Product, written from the same draws as the scalars above: read per Unit at read
    # time, where the Unit of each Product is indexed strictly (`Buckets.*_by_unit`).
    pending_by_product: dict[int, Quantity] = field(default_factory=dict)
    quantity_by_product: dict[int, Quantity] = field(default_factory=dict)


@dataclass
class _VarietyDayTotals:
    sales_without_shipping: int = 0
    quantity_sold: Quantity = ZERO
    quantity_gifted: Quantity = ZERO
    costed_cost: int = 0
    sales_of_costed: int = 0
    pending_quantity: Quantity = ZERO


@dataclass
class _CostDayTotals:
    """One day's costed amount of one cost line: the stock shortfall, one withdrawal reason
    or the Gifts. Its quantities are read per Unit, never kept as one scalar."""

    costed: int = 0


@dataclass
class _UnitCostDayTotals(_CostDayTotals):
    """A `_CostDayTotals` that also keeps its pending and total quantity per Product: the
    stock shortfall and each withdrawal reason. The Gifts key per Product through
    `Buckets.gift_pending_by_day`, so `gift_totals` stays a plain `_CostDayTotals`."""

    pending_by_product: dict[int, Quantity] = field(default_factory=dict)
    quantity_by_product: dict[int, Quantity] = field(default_factory=dict)

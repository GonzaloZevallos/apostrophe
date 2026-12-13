"""The day-total helpers `Buckets` stands on: `row_cost` and `row_cost_by_unit`, the only
places a cost line's `all_pending` is decided (the scalar and the per-Unit rule), `merged`,
the only place two `QuantityByUnit` are merged, the per-day totals and the day range
(ADR-0020)."""

from __future__ import annotations

from collections.abc import Sequence
from dataclasses import dataclass, field
from datetime import date, timedelta

from app.results.domain.figures import RowCost
from app.shared.quantity import Quantity
from app.shared.unit import QuantityByUnit, Unit

ZERO = Quantity(0)


def row_cost(amount: int, pending_quantity: Quantity, quantity: Quantity) -> RowCost:
    """A cost line's costed amount and pending grams, with `all_pending` set exactly
    when there are grams and every one is pending. The scalar form of the rule:
    a lot costed at $0 (a harvest) is costed, so "amount == 0" is not the test.
    `row_cost_by_unit` is the same rule per Unit."""
    return RowCost(
        amount=amount,
        pending_quantity=pending_quantity,
        all_pending=quantity.is_positive and pending_quantity == quantity,
    )


def row_cost_by_unit(pending_by_unit: QuantityByUnit, quantity_by_unit: QuantityByUnit) -> bool:
    """A cost line's `all_pending` per Unit: true exactly when there is some quantity and,
    Unit by Unit, every one of it is pending. The per-Unit form of `row_cost`: a Unit
    fully costed beside a pending one makes it false. Takes `QuantityByUnit`, which drops
    zero entries, never raw dicts that may hold them."""
    # `QuantityByUnit` has no `__bool__`, so truth of the object says nothing: ask for an item.
    has_quantity = next(quantity_by_unit.items(), None) is not None
    return has_quantity and pending_by_unit == quantity_by_unit


def merged(*maps: QuantityByUnit) -> QuantityByUnit:
    """The maps added Unit by Unit, Units kept apart, zeros dropped. The only place two
    `QuantityByUnit` are merged."""
    return QuantityByUnit(item for m in maps for item in m.items())


def _line_cost(days: Sequence[_CostDayTotals]) -> RowCost | None:
    """The sum of one cost line's day buckets, `None` with no day at all."""
    if not days:
        return None
    pending = ZERO
    quantity = ZERO
    for day_totals in days:
        pending = pending + day_totals.pending_quantity
        quantity = quantity + day_totals.quantity
    return row_cost(sum(t.costed for t in days), pending, quantity)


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
    pending_quantity: Quantity = ZERO
    # Per Unit of the drawn Product, next to the scalars above. Private accumulators:
    # they may hold a zero entry, the readers drop it.
    pending_by_unit: dict[Unit, Quantity] = field(default_factory=dict)
    quantity_by_unit: dict[Unit, Quantity] = field(default_factory=dict)

    def add_draw(self, unit: Unit, quantity: Quantity, pending: Quantity) -> None:
        """The only write of this bucket's quantity and pending, scalar and per Unit. The
        scalars are the pre-existing all-Units sums the wire still carries; only the per-Unit
        dicts keep Units apart."""
        self.quantity = self.quantity + quantity
        self.pending_quantity = self.pending_quantity + pending
        self.quantity_by_unit[unit] = self.quantity_by_unit.get(unit, ZERO) + quantity
        self.pending_by_unit[unit] = self.pending_by_unit.get(unit, ZERO) + pending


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
    """One day's costed amount and pending grams of one cost line: the stock shortfall
    or one withdrawal reason."""

    costed: int = 0
    pending_quantity: Quantity = ZERO
    quantity: Quantity = ZERO
    pending_by_unit: dict[Unit, Quantity] = field(default_factory=dict)
    quantity_by_unit: dict[Unit, Quantity] = field(default_factory=dict)

    def add_draw(self, unit: Unit, costed: int, quantity: Quantity, pending: Quantity) -> None:
        """The only write of this bucket's costed amount, quantity and pending. The scalar
        quantities are the pre-existing all-Units sums; only the dicts keep Units apart."""
        self.costed += costed
        self.quantity = self.quantity + quantity
        self.pending_quantity = self.pending_quantity + pending
        self.quantity_by_unit[unit] = self.quantity_by_unit.get(unit, ZERO) + quantity
        self.pending_by_unit[unit] = self.pending_by_unit.get(unit, ZERO) + pending

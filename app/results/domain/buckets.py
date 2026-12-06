"""`Buckets`, the day buckets every period figure reads, and the day-total helpers it
stands on: `row_cost`, the only place a cost line's `all_pending` is decided, the
per-day totals and the day range (ADR-0020)."""

from __future__ import annotations

from collections.abc import Sequence
from dataclasses import dataclass, field
from datetime import date, timedelta

from app.results.domain.figures import AmountWithPending, ReasonCost, RowCost
from app.results.domain.ledger import ReasonRecord
from app.shared.quantity import Quantity

ZERO = Quantity(0)


def row_cost(amount: int, pending_quantity: Quantity, quantity: Quantity) -> RowCost:
    """A cost line's costed amount and pending grams, with `all_pending` set exactly
    when there are grams and every one is pending. The only place that rule exists:
    a lot costed at $0 (a harvest) is costed, so "amount == 0" is not the test."""
    return RowCost(
        amount=amount,
        pending_quantity=pending_quantity,
        all_pending=quantity.is_positive and pending_quantity == quantity,
    )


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
    quantity_gifted: Quantity = ZERO
    costed_cost: int = 0
    sales_of_costed: int = 0
    pending_quantity: Quantity = ZERO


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


@dataclass
class Buckets:
    """Everything `period_figures` scans each ledger into, once; every window below
    reads from here, never from the ledgers again."""

    day_totals: dict[date, _DayTotals] = field(default_factory=dict)
    variety_day_totals: dict[tuple[date, int], _VarietyDayTotals] = field(default_factory=dict)
    shortfall_totals: dict[date, _CostDayTotals] = field(default_factory=dict)
    withdrawal_totals: dict[tuple[date, int], _CostDayTotals] = field(default_factory=dict)
    # The business's reasons in list order (position, then id), as `scan` was handed
    # them: `withdrawals` answers in this order and nothing else re-orders them.
    reasons: tuple[ReasonRecord, ...] = ()
    variety_names: dict[int, str] = field(default_factory=dict)
    sales_by_day: dict[date, int] = field(default_factory=dict)
    sales_count_by_day: dict[date, int] = field(default_factory=dict)
    weekday_sales: dict[int, int] = field(default_factory=dict)
    weekday_counts: dict[int, int] = field(default_factory=dict)
    payments_by_day: dict[date, int] = field(default_factory=dict)
    # Amount per Payment method, per day: built in the same pass as `payments_by_day`.
    payments_by_day_method: dict[date, dict[int, int]] = field(default_factory=dict)
    expenses_by_day: dict[date, int] = field(default_factory=dict)
    # (name, name_key, amount) per category, per day: built in the one pass over
    # `expenses` below; both breakdowns read it by day range, never the raw list.
    expenses_by_day_category: dict[date, dict[int, tuple[str, str, int]]] = field(
        default_factory=dict
    )
    purchases_by_day: dict[date, int] = field(default_factory=dict)

    def sales(self, start: date, end: date) -> int:
        return sum(self.sales_by_day.get(d, 0) for d in _days(start, end))

    def sales_count(self, start: date, end: date) -> int:
        return sum(self.sales_count_by_day.get(d, 0) for d in _days(start, end))

    def payments(self, start: date, end: date) -> int:
        return sum(self.payments_by_day.get(d, 0) for d in _days(start, end))

    def expenses(self, start: date, end: date) -> int:
        return sum(self.expenses_by_day.get(d, 0) for d in _days(start, end))

    def purchases(self, start: date, end: date) -> int:
        return sum(self.purchases_by_day.get(d, 0) for d in _days(start, end))

    def sales_without_shipping(self, start: date, end: date) -> int:
        total = 0
        for d in _days(start, end):
            totals = self.day_totals.get(d)
            if totals is not None:
                total += totals.sales_without_shipping
        return total

    def quantity(self, start: date, end: date) -> Quantity:
        total = ZERO
        for d in _days(start, end):
            totals = self.day_totals.get(d)
            if totals is not None:
                total = total + totals.quantity
        return total

    def quantity_sold(self, start: date, end: date) -> Quantity:
        total = ZERO
        for d in _days(start, end):
            totals = self.day_totals.get(d)
            if totals is not None:
                total = total + totals.quantity_sold
        return total

    def quantity_gifted(self, start: date, end: date) -> Quantity:
        total = ZERO
        for d in _days(start, end):
            totals = self.day_totals.get(d)
            if totals is not None:
                total = total + totals.quantity_gifted
        return total

    def costed_cost(self, start: date, end: date) -> int:
        total = 0
        for d in _days(start, end):
            totals = self.day_totals.get(d)
            if totals is not None:
                total += totals.costed_cost
        return total

    def sales_of_costed(self, start: date, end: date) -> int:
        total = 0
        for d in _days(start, end):
            totals = self.day_totals.get(d)
            if totals is not None:
                total += totals.sales_of_costed
        return total

    def pending_quantity(self, start: date, end: date) -> Quantity:
        total = ZERO
        for d in _days(start, end):
            totals = self.day_totals.get(d)
            if totals is not None:
                total = total + totals.pending_quantity
        return total

    def shortfall(self, start: date, end: date) -> RowCost | None:
        """The stock shortfall's costed amount and pending grams in `[start, end]`,
        `None` exactly when no shortfall draw falls in the window."""
        days = [
            found for d in _days(start, end) if (found := self.shortfall_totals.get(d)) is not None
        ]
        return _line_cost(days)

    def withdrawals(self, start: date, end: date) -> tuple[ReasonCost, ...]:
        """One cost per reason with a withdrawal in `[start, end]`, in the order of the
        business's reasons. The only place a reason's cost is worked out: Home and
        Análisis read this and never order or add anything of their own. A withdrawal
        whose reason is not in the list is a broken read and raises, never dropped."""
        by_reason: dict[int, list[_CostDayTotals]] = {}
        for (day, reason_id), totals in self.withdrawal_totals.items():
            if start <= day <= end:
                by_reason.setdefault(reason_id, []).append(totals)
        listed = {reason.reason_id for reason in self.reasons}
        unknown = by_reason.keys() - listed
        if unknown:
            raise ValueError(f"a withdrawal is filed under an unknown reason: {sorted(unknown)}")
        costs: list[ReasonCost] = []
        for reason in self.reasons:
            line = _line_cost(by_reason.get(reason.reason_id, []))
            if line is None:
                continue
            costs.append(
                ReasonCost(
                    reason_id=reason.reason_id,
                    name=reason.name,
                    amount=None if line.all_pending else line.amount,
                    pending_quantity=line.pending_quantity,
                    pending=line.pending_quantity.is_positive,
                )
            )
        return tuple(costs)

    def cost_of_goods_row(self, start: date, end: date) -> RowCost:
        """Cost of goods as an Análisis row reads it: the costed cost and the pending
        grams of the sold and gifted grams in `[start, end]`, never `None`."""
        return row_cost(
            self.costed_cost(start, end),
            self.pending_quantity(start, end),
            self.quantity(start, end),
        )

    def profit(self, start: date, end: date) -> AmountWithPending:
        sales_total = self.sales(start, end)
        sales_no_shipping = self.sales_without_shipping(start, end)
        sales_costed = self.sales_of_costed(start, end)
        sales_pending = sales_no_shipping - sales_costed
        cost = self.costed_cost(start, end)
        spent = self.expenses(start, end)
        amount = sales_total - sales_pending - cost - spent
        pending = self.pending_quantity(start, end)
        shortfall = self.shortfall(start, end)
        if shortfall is not None:
            amount -= shortfall.amount
            pending = pending + shortfall.pending_quantity
        for reason_cost in self.withdrawals(start, end):
            amount -= reason_cost.amount or 0
            pending = pending + reason_cost.pending_quantity
        return AmountWithPending(amount, pending)

    def cash(self, start: date, end: date) -> int:
        return self.payments(start, end) - self.expenses(start, end) - self.purchases(start, end)

    def expense_categories(self, start: date, end: date) -> dict[int, tuple[str, str, int]]:
        """Every category with an expense in `[start, end]`, summed from the day ×
        category buckets — never a fresh pass over the raw expense list."""
        totals: dict[int, tuple[str, str, int]] = {}
        for d in _days(start, end):
            day_categories = self.expenses_by_day_category.get(d)
            if day_categories is None:
                continue
            for category_id, (name, name_key, amount) in day_categories.items():
                existing_name, existing_key, existing_total = totals.get(
                    category_id, (name, name_key, 0)
                )
                totals[category_id] = (existing_name, existing_key, existing_total + amount)
        return totals

"""The one computation every period figure goes through (ADR-0020; ADR-0013 amendment
GH-70; CONTEXT.md: Sales, Cost of goods sold, Stock shortfall, Expenses, Profit, Cash,
Margin, Margin percentage, Average margin, Best week, Best weekday).

Scans each ledger once into day buckets (`Buckets`, via the public `scan`); every
window — the chosen month, the last 8 weeks, the last 12 months, the 7 weekdays, since
the first record, and now Inicio's Hoy/Semana/Mes through `totals_between` — reads
those buckets, never a second sum over the ledgers themselves. No `float`, `round()`
or `Decimal.quantize` anywhere here.
"""

from __future__ import annotations

from collections.abc import Mapping, Sequence
from dataclasses import dataclass, field, replace
from datetime import date
from typing import Literal, assert_never

from app.results.domain.buckets import (
    ZERO,
    _CostDayTotals,
    _days,
    _DayTotals,
    _line_cost,
    _pending_by_unit,
    _quantity_by_unit,
    _UnitCostDayTotals,
    _VarietyDayTotals,
    merged,
    row_cost,
)
from app.results.domain.costed_sales import costed_sales
from app.results.domain.figures import (
    AmountWithPending,
    AnalysisFigures,
    AnalysisGiftCost,
    AverageMarginFigure,
    CostFigure,
    ExpenseBreakdown,
    ExpenseCategoryTotal,
    GiftCost,
    MarginFigure,
    MonthFigures,
    MonthRowFigures,
    PeriodTotals,
    ReasonCost,
    RowCost,
    SinceFirstRecordFigures,
    VarietyRow,
    WeekdayFigures,
    WeekFigures,
)
from app.results.domain.ledger import (
    DrawRow,
    ExpenseRecord,
    PaymentRecord,
    PurchaseRecord,
    ReasonRecord,
    SaleRecord,
)
from app.shared.average import average_sale
from app.shared.calendar import Month, Week
from app.shared.quantity import Quantity
from app.shared.rounding import percent
from app.shared.unit import QuantityByUnit, Unit


@dataclass
class Buckets:
    """Everything `period_figures` scans each ledger into, once; every window below
    reads from here, never from the ledgers again."""

    day_totals: dict[date, _DayTotals] = field(default_factory=dict)
    variety_day_totals: dict[tuple[date, int], _VarietyDayTotals] = field(default_factory=dict)
    shortfall_totals: dict[date, _UnitCostDayTotals] = field(default_factory=dict)
    withdrawal_totals: dict[tuple[date, int], _UnitCostDayTotals] = field(default_factory=dict)
    # The Gifts' own cost per day, written in the gifted branch of `_add_sale_line` beside
    # the `day_totals` write: Cost of goods sold and Profit still carry the Gifts.
    gift_totals: dict[date, _CostDayTotals] = field(default_factory=dict)
    # The Gifts' pending quantity per day, per Product, written beside `gift_totals` from the
    # same rows: the only place it is accumulated across Products, read by `gift_pending_by_unit`.
    gift_pending_by_day: dict[date, dict[int, Quantity]] = field(default_factory=dict)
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
    # Gifted quantity per day, per Product: the only place a gift is accumulated across
    # Products. Every cross-Product gifted figure is derived from it at read time.
    gifted_by_day: dict[date, dict[int, Quantity]] = field(default_factory=dict)
    # Sold quantity per day, per Product, the twin of `gifted_by_day`: written only in the sold
    # branch of `_add_sale_line`, the only place a sale is accumulated across Products.
    sold_by_day: dict[date, dict[int, Quantity]] = field(default_factory=dict)
    # The Unit of every Product any draw took from, as `scan` was handed it: one read per
    # request, indexed strictly, never defaulted.
    product_units: Mapping[int, Unit] = field(default_factory=dict)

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

    def quantity_sold_by_unit(
        self, start: date, end: date, units: Mapping[int, Unit]
    ) -> QuantityByUnit:
        """The quantity sold in `[start, end]` per Unit, never adding two Units, zeros dropped,
        in enum order; Gifts are never in it. Built only from `sold_by_day`. `units` is indexed
        strictly for every Product sold in the window, never defaulted."""
        return QuantityByUnit(
            (units[product_id], quantity)
            for day in _days(start, end)
            for product_id, quantity in self.sold_by_day.get(day, {}).items()
        )

    def gifted_product_ids(self) -> frozenset[int]:
        """Every Product with a Gift in any day, archived ones included."""
        return frozenset(
            product_id for gifted in self.gifted_by_day.values() for product_id in gifted
        )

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

    def shortfall(self, start: date, end: date, units: Mapping[int, Unit]) -> RowCost | None:
        """The stock shortfall's costed amount and pending quantity per Unit in
        `[start, end]`, `None` exactly when no shortfall draw falls in the window. `units` is
        indexed strictly, never defaulted."""
        return _line_cost(self._shortfall_days(start, end), units)

    def gift_cost(self, start: date, end: date, units: Mapping[int, Unit]) -> GiftCost:
        """What the Gifts in `[start, end]` cost: `GiftCost(0, False, False)` with none, no
        amount when every quantity given is pending. The only place a `GiftCost` is built;
        `row_cost` decides `all_pending` from the Gifts' pending and total quantity per Unit."""
        days = [found for d in _days(start, end) if (found := self.gift_totals.get(d)) is not None]
        if not days:
            return GiftCost(0, False, False)
        pending = self.gift_pending_by_unit(start, end, units)
        line = row_cost(
            sum(t.costed for t in days), pending, self._gift_quantity_by_unit(start, end, units)
        )
        return GiftCost(
            amount=None if line.all_pending else line.amount,
            any_pending=pending != QuantityByUnit(()),
            all_pending=line.all_pending,
        )

    def _gift_quantity_by_unit(
        self, start: date, end: date, units: Mapping[int, Unit]
    ) -> QuantityByUnit:
        """The quantity of the Gifts in `[start, end]` per Unit, `units` indexed strictly for
        every Product given."""
        return QuantityByUnit(
            (units[product_id], quantity)
            for day in _days(start, end)
            for product_id, quantity in self.gifted_by_day.get(day, {}).items()
        )

    def gift_pending_by_unit(
        self, start: date, end: date, units: Mapping[int, Unit]
    ) -> QuantityByUnit:
        """The pending quantity of the Gifts in `[start, end]` grouped by the Unit of their
        Product, never adding two Units, zeros dropped, in enum order. The only place it is
        built. `units` is indexed strictly: a Product with pending Gifts and no Unit is a
        broken read and raises, never a default Unit; `product_units` is never read."""
        return QuantityByUnit(
            (units[product_id], quantity)
            for day in _days(start, end)
            for product_id, quantity in self.gift_pending_by_day.get(day, {}).items()
        )

    def withdrawals(
        self, start: date, end: date, units: Mapping[int, Unit]
    ) -> tuple[ReasonCost, ...]:
        """One cost per reason with a withdrawal in `[start, end]`, in the order of the
        business's reasons. The only place a reason's cost is worked out: Home and
        Análisis read this and never order or add anything of their own. A withdrawal
        whose reason is not in the list is a broken read and raises, never dropped."""
        by_reason: dict[int, list[_UnitCostDayTotals]] = {}
        for (day, reason_id), totals in self.withdrawal_totals.items():
            if start <= day <= end:
                by_reason.setdefault(reason_id, []).append(totals)
        listed = {reason.reason_id for reason in self.reasons}
        unknown = by_reason.keys() - listed
        if unknown:
            raise ValueError(f"a withdrawal is filed under an unknown reason: {sorted(unknown)}")
        costs: list[ReasonCost] = []
        for reason in self.reasons:
            line = _line_cost(by_reason.get(reason.reason_id, []), units)
            if line is None:
                continue
            costs.append(
                ReasonCost(
                    reason_id=reason.reason_id,
                    name=reason.name,
                    amount=None if line.all_pending else line.amount,
                    pending_quantity_by_unit=line.pending_quantity_by_unit,
                    pending=line.pending_quantity_by_unit != QuantityByUnit(()),
                )
            )
        return tuple(costs)

    def _cost_of_goods_days(self, start: date, end: date) -> list[_DayTotals]:
        return [found for d in _days(start, end) if (found := self.day_totals.get(d)) is not None]

    def _shortfall_days(self, start: date, end: date) -> list[_UnitCostDayTotals]:
        return [
            found for d in _days(start, end) if (found := self.shortfall_totals.get(d)) is not None
        ]

    def _reason_days(self, start: date, end: date, reason_id: int) -> list[_UnitCostDayTotals]:
        if reason_id not in {reason.reason_id for reason in self.reasons}:
            raise ValueError(f"a withdrawal is filed under an unknown reason: {[reason_id]}")
        return [
            found
            for d in _days(start, end)
            if (found := self.withdrawal_totals.get((d, reason_id))) is not None
        ]

    def cost_of_goods_pending_by_unit(
        self, start: date, end: date, units: Mapping[int, Unit]
    ) -> QuantityByUnit:
        """The pending quantity of the sold and gifted draws in `[start, end]` per Unit, never
        adding two Units. `units` is indexed strictly (never `.get`, never `product_units`,
        never a default Unit) and only for a Product with a positive pending quantity."""
        return _pending_by_unit(self._cost_of_goods_days(start, end), units)

    def cost_of_goods_quantity_by_unit(
        self, start: date, end: date, units: Mapping[int, Unit]
    ) -> QuantityByUnit:
        """The quantity of the sold and gifted draws in `[start, end]` per Unit, never adding
        two Units. `units` is indexed strictly (never `.get`, never `product_units`, never a
        default Unit) for every Product drawn in the window."""
        return _quantity_by_unit(self._cost_of_goods_days(start, end), units)

    def shortfall_pending_by_unit(
        self, start: date, end: date, units: Mapping[int, Unit]
    ) -> QuantityByUnit:
        """The pending quantity of the stock shortfall in `[start, end]` per Unit. `units` is
        indexed strictly (never `.get`, never `product_units`, never a default Unit) and only
        for a Product with a positive pending quantity."""
        return _pending_by_unit(self._shortfall_days(start, end), units)

    def shortfall_quantity_by_unit(
        self, start: date, end: date, units: Mapping[int, Unit]
    ) -> QuantityByUnit:
        """The quantity of the stock shortfall in `[start, end]` per Unit. `units` is indexed
        strictly (never `.get`, never `product_units`, never a default Unit) for every Product
        drawn in the window."""
        return _quantity_by_unit(self._shortfall_days(start, end), units)

    def withdrawal_pending_by_unit(
        self, start: date, end: date, reason_id: int, units: Mapping[int, Unit]
    ) -> QuantityByUnit:
        """The pending quantity of one reason's withdrawals in `[start, end]` per Unit; a
        listed reason with none gives an empty map, one the business does not list raises as
        `withdrawals` does. `units` is indexed strictly (never `.get`, never `product_units`,
        never a default Unit) and only for a Product with a positive pending quantity."""
        return _pending_by_unit(self._reason_days(start, end, reason_id), units)

    def withdrawal_quantity_by_unit(
        self, start: date, end: date, reason_id: int, units: Mapping[int, Unit]
    ) -> QuantityByUnit:
        """The quantity of one reason's withdrawals in `[start, end]` per Unit; a listed reason
        with none gives an empty map, one the business does not list raises as `withdrawals`
        does. `units` is indexed strictly (never `.get`, never `product_units`, never a default
        Unit) for every Product drawn in the window."""
        return _quantity_by_unit(self._reason_days(start, end, reason_id), units)

    def cost_of_goods_row(self, start: date, end: date, units: Mapping[int, Unit]) -> RowCost:
        """Cost of goods as an Análisis row reads it: the costed cost and the pending
        quantity per Unit of the sold and gifted draws in `[start, end]`, never `None`."""
        return row_cost(
            self.costed_cost(start, end),
            self.cost_of_goods_pending_by_unit(start, end, units),
            self.cost_of_goods_quantity_by_unit(start, end, units),
        )

    def profit(self, start: date, end: date, units: Mapping[int, Unit]) -> AmountWithPending:
        sales_total = self.sales(start, end)
        sales_no_shipping = self.sales_without_shipping(start, end)
        sales_costed = self.sales_of_costed(start, end)
        sales_pending = sales_no_shipping - sales_costed
        cost = self.costed_cost(start, end)
        spent = self.expenses(start, end)
        amount = sales_total - sales_pending - cost - spent
        shortfall = self.shortfall(start, end, units)
        reasons = self.withdrawals(start, end, units)
        amount -= 0 if shortfall is None else shortfall.amount
        amount -= sum(reason_cost.amount or 0 for reason_cost in reasons)
        pending = merged(
            self.cost_of_goods_pending_by_unit(start, end, units),
            QuantityByUnit(()) if shortfall is None else shortfall.pending_quantity_by_unit,
            *(reason_cost.pending_quantity_by_unit for reason_cost in reasons),
        )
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


def _add_by_product(
    pending: dict[int, Quantity], quantity: dict[int, Quantity], row: DrawRow
) -> None:
    """Adds one draw to a day's per-Product maps: its quantity always, its pending quantity
    only when positive. Keyed by Product id: `scan` never reads a Unit."""
    quantity[row.variety_id] = quantity.get(row.variety_id, ZERO) + row.quantity
    if row.pending.is_positive:
        pending[row.variety_id] = pending.get(row.variety_id, ZERO) + row.pending


def _add_cost_draw(totals: _UnitCostDayTotals, row: DrawRow) -> None:
    """Adds one shortfall or withdrawal draw to its day's totals, costed and per-Product."""
    totals.costed += row.costed or 0
    _add_by_product(totals.pending_by_product, totals.quantity_by_product, row)


def _add_sale_line(buckets: Buckets, row: DrawRow, kind: Literal["sold", "gifted"]) -> None:
    if row.line_total is None:
        raise ValueError("a sale-line draw row always carries its line total")
    if row.variety_name is not None:
        buckets.variety_names[row.variety_id] = row.variety_name
    sold_amount = costed_sales(row.line_total, row.quantity, row.pending)

    day = buckets.day_totals.setdefault(row.day, _DayTotals())
    day.sales_without_shipping += row.line_total
    day.quantity = day.quantity + row.quantity
    _add_by_product(day.pending_by_product, day.quantity_by_product, row)
    match kind:
        case "sold":
            day.quantity_sold = day.quantity_sold + row.quantity
            sold_today = buckets.sold_by_day.setdefault(row.day, {})
            sold_today[row.variety_id] = sold_today.get(row.variety_id, ZERO) + row.quantity
        case "gifted":
            gifted_today = buckets.gifted_by_day.setdefault(row.day, {})
            gifted_today[row.variety_id] = gifted_today.get(row.variety_id, ZERO) + row.quantity
            gift_day = buckets.gift_totals.setdefault(row.day, _CostDayTotals())
            gift_day.costed += row.costed or 0
            if row.pending.is_positive:
                pending_today = buckets.gift_pending_by_day.setdefault(row.day, {})
                pending_today[row.variety_id] = (
                    pending_today.get(row.variety_id, ZERO) + row.pending
                )
        case _:
            assert_never(kind)
    day.costed_cost += row.costed or 0
    day.sales_of_costed += sold_amount

    vday = buckets.variety_day_totals.setdefault((row.day, row.variety_id), _VarietyDayTotals())
    vday.sales_without_shipping += row.line_total
    match kind:
        case "sold":
            vday.quantity_sold = vday.quantity_sold + row.quantity
        case "gifted":
            vday.quantity_gifted = vday.quantity_gifted + row.quantity
        case _:
            assert_never(kind)
    vday.costed_cost += row.costed or 0
    vday.sales_of_costed += sold_amount
    vday.pending_quantity = vday.pending_quantity + row.pending


def scan(
    draws: Sequence[DrawRow],
    sales: Sequence[SaleRecord],
    payments: Sequence[PaymentRecord],
    expenses: Sequence[ExpenseRecord],
    purchases: Sequence[PurchaseRecord],
    earliest_entry_day: date | None,
    reasons: Sequence[ReasonRecord] = (),
    *,
    units: Mapping[int, Unit],
) -> tuple[Buckets, date | None]:
    """Scans every ledger exactly once: each loop below both fills its own buckets
    and folds its own days into `first_record` — the minimum date across sales,
    stock entries, stock withdrawals, payments and expenses (ADR-0020) — so nothing is
    scanned a second time just to find it."""
    ordered = sorted(reasons, key=lambda reason: (reason.position, reason.reason_id))
    buckets = Buckets(reasons=tuple(ordered), product_units=units)
    first_record = earliest_entry_day

    for row in draws:
        match row.kind:
            case "shortfall":
                _add_cost_draw(
                    buckets.shortfall_totals.setdefault(row.day, _UnitCostDayTotals()), row
                )
            case "withdrawal":
                # A withdrawal is neither a sale nor a shortfall: it writes only its
                # own bucket, and its date counts as a first record.
                if row.reason_id is None:
                    raise ValueError("a withdrawal draw always carries its reason")
                withdrawn = buckets.withdrawal_totals.setdefault(
                    (row.day, row.reason_id), _UnitCostDayTotals()
                )
                _add_cost_draw(withdrawn, row)
                if first_record is None or row.day < first_record:
                    first_record = row.day
            case "sold" | "gifted":
                _add_sale_line(buckets, row, row.kind)
            case _:
                assert_never(row.kind)

    for sale in sales:
        buckets.sales_by_day[sale.day] = buckets.sales_by_day.get(sale.day, 0) + sale.total
        buckets.sales_count_by_day[sale.day] = buckets.sales_count_by_day.get(sale.day, 0) + 1
        weekday = sale.day.isoweekday()
        buckets.weekday_sales[weekday] = buckets.weekday_sales.get(weekday, 0) + sale.total
        buckets.weekday_counts[weekday] = buckets.weekday_counts.get(weekday, 0) + 1
        if first_record is None or sale.day < first_record:
            first_record = sale.day

    for payment in payments:
        previous_amount = buckets.payments_by_day.get(payment.day, 0)
        buckets.payments_by_day[payment.day] = previous_amount + payment.amount
        day_methods = buckets.payments_by_day_method.setdefault(payment.day, {})
        day_methods[payment.payment_method_id] = (
            day_methods.get(payment.payment_method_id, 0) + payment.amount
        )
        if first_record is None or payment.day < first_record:
            first_record = payment.day

    for expense in expenses:
        previous_expense = buckets.expenses_by_day.get(expense.day, 0)
        buckets.expenses_by_day[expense.day] = previous_expense + expense.amount
        day_categories = buckets.expenses_by_day_category.setdefault(expense.day, {})
        existing_name, existing_key, existing_total = day_categories.get(
            expense.category_id, (expense.name, expense.name_key, 0)
        )
        day_categories[expense.category_id] = (
            existing_name,
            existing_key,
            existing_total + expense.amount,
        )
        if first_record is None or expense.day < first_record:
            first_record = expense.day

    for purchase in purchases:
        buckets.purchases_by_day[purchase.day] = (
            buckets.purchases_by_day.get(purchase.day, 0) + purchase.total_cost
        )

    return buckets, first_record


def gifted_all_units(buckets: Buckets, start: date, end: date) -> Quantity:
    """The Gifts in `[start, end]` summed across Products whatever their Unit: the scalar
    the wire still carries, derived from `gifted_by_day`."""
    total = ZERO
    for day in _days(start, end):
        for quantity in buckets.gifted_by_day.get(day, {}).values():
            total = total + quantity
    return total


def product_units(units: Mapping[int, Unit]) -> tuple[Unit, ...]:
    """The distinct Units of a Business's Products in `Unit` enum order, empty with no
    Products. The only place it is derived, from the one Unit read of the request."""
    present = set(units.values())
    return tuple(unit for unit in Unit if unit in present)


def totals_between(
    buckets: Buckets, start: date, end: date, units: Mapping[int, Unit]
) -> PeriodTotals:
    """One `[start, end]` window's figures, read off an already-`scan`ned `Buckets`
    (ADR-0013 amendment GH-70): sales, sales count, grams sold and gifted, cost of
    goods, stock shortfall, each withdrawal reason, expenses, purchases, profit and cash — the one
    computation Inicio's panel and Análisis's weeks/months/since-first-record all
    read, never a second sum of their own. Profit and cash stay written once, in
    `Buckets.profit`/`Buckets.cash` above. `units` is the one Unit read of the request,
    indexed strictly for every Product drawn in the window."""
    return PeriodTotals(
        sales=buckets.sales(start, end),
        sales_count=buckets.sales_count(start, end),
        quantity_sold=buckets.quantity_sold(start, end),
        quantity_sold_by_unit=buckets.quantity_sold_by_unit(start, end, units),
        quantity_gifted_all_units=gifted_all_units(buckets, start, end),
        gift_cost=buckets.gift_cost(start, end, units),
        cost_of_goods_row=buckets.cost_of_goods_row(start, end, units),
        shortfall=buckets.shortfall(start, end, units),
        withdrawals=buckets.withdrawals(start, end, units),
        expenses=buckets.expenses(start, end),
        purchases=buckets.purchases(start, end),
        profit=buckets.profit(start, end, units),
        cash=buckets.cash(start, end),
    )


def _variety_rows(
    buckets: Buckets, month: Month, units: Mapping[int, Unit]
) -> tuple[VarietyRow, ...]:
    totals_by_variety: dict[int, _VarietyDayTotals] = {}
    for (day, variety_id), vday in buckets.variety_day_totals.items():
        if not (month.first_day <= day <= month.last_day):
            continue
        totals = totals_by_variety.setdefault(variety_id, _VarietyDayTotals())
        totals.sales_without_shipping += vday.sales_without_shipping
        totals.quantity_sold = totals.quantity_sold + vday.quantity_sold
        totals.quantity_gifted = totals.quantity_gifted + vday.quantity_gifted
        totals.costed_cost += vday.costed_cost
        totals.sales_of_costed += vday.sales_of_costed
        totals.pending_quantity = totals.pending_quantity + vday.pending_quantity

    month_sales_without_shipping = sum(t.sales_without_shipping for t in totals_by_variety.values())

    rows = []
    for variety_id, totals in totals_by_variety.items():
        margin_amount = totals.sales_of_costed - totals.costed_cost
        unit = units[variety_id]
        rows.append(
            VarietyRow(
                variety_id=variety_id,
                name=buckets.variety_names.get(variety_id, ""),
                sales_without_shipping=totals.sales_without_shipping,
                share_percent=percent(totals.sales_without_shipping, month_sales_without_shipping),
                quantity_sold=totals.quantity_sold,
                quantity_gifted=totals.quantity_gifted,
                cost=CostFigure(totals.costed_cost, totals.pending_quantity, unit),
                margin=MarginFigure(
                    amount=margin_amount,
                    percent=percent(margin_amount, totals.sales_of_costed),
                    pending_quantity=totals.pending_quantity,
                    unit=unit,
                ),
            )
        )
    rows.sort(key=lambda row: (-row.margin.amount, row.name))
    return tuple(rows)


def _month_figures(
    buckets: Buckets,
    month: Month,
    first_month: Month | None,
    current_month: Month,
    units: Mapping[int, Unit],
) -> MonthFigures:
    varieties = _variety_rows(buckets, month, units)
    total_margin = sum(v.margin.amount for v in varieties)
    total_sales_costed = sum(v.margin.amount + v.cost.costed for v in varieties)

    totals = totals_between(buckets, month.first_day, month.last_day, units)
    previous = (
        None if first_month is None else (month.previous if month.previous >= first_month else None)
    )
    following = month.next if month.next <= current_month else None

    return MonthFigures(
        month=month,
        previous=previous,
        next=following,
        sales=buckets.sales(month.first_day, month.last_day),
        sales_without_shipping=sum(v.sales_without_shipping for v in varieties),
        quantity_sold=sum((v.quantity_sold for v in varieties), ZERO),
        quantity_sold_by_unit=totals.quantity_sold_by_unit,
        quantity_gifted=totals.quantity_gifted_all_units,
        gift_cost=AnalysisGiftCost(
            totals.gift_cost, buckets.gift_pending_by_unit(month.first_day, month.last_day, units)
        ),
        average_sale=average_sale(totals.sales, totals.sales_count),
        purchases=totals.purchases,
        cash=totals.cash,
        average_margin=AverageMarginFigure(
            amount=total_margin,
            percent=percent(total_margin, total_sales_costed),
            pending_quantity_by_unit=QuantityByUnit(
                (v.margin.unit, v.margin.pending_quantity) for v in varieties
            ),
        ),
        shortfall=totals.shortfall,
        withdrawals=totals.withdrawals,
        varieties=varieties,
    )


def _weeks(
    buckets: Buckets, today: date, first_record: date | None, units: Mapping[int, Unit]
) -> tuple[WeekFigures, ...]:
    if first_record is None:
        return ()
    first_week = Week.containing(first_record)
    span = []
    week = Week.containing(today)
    for _ in range(8):
        if week.first_day < first_week.first_day:
            break
        span.append(week)
        week = week.previous
    span.reverse()

    rows = []
    for w in span:
        totals = totals_between(buckets, w.first_day, w.last_day, units)
        rows.append(
            WeekFigures(
                first_day=w.first_day,
                last_day=w.last_day,
                sales=totals.sales,
                quantity=totals.quantity_sold + totals.quantity_gifted_all_units,
                average_sale=average_sale(totals.sales, totals.sales_count),
                quantity_sold=totals.quantity_sold,
                quantity_sold_by_unit=totals.quantity_sold_by_unit,
                quantity_gifted=totals.quantity_gifted_all_units,
                gift_cost=AnalysisGiftCost(
                    totals.gift_cost, buckets.gift_pending_by_unit(w.first_day, w.last_day, units)
                ),
                purchases=totals.purchases,
                expenses=totals.expenses,
                cost_of_goods=totals.cost_of_goods_row,
                shortfall=totals.shortfall,
                withdrawals=totals.withdrawals,
                profit=totals.profit,
                cash=totals.cash,
                best=False,
            )
        )
    best_index = _best_index([row.sales for row in rows])
    if best_index is not None:
        rows[best_index] = replace(rows[best_index], best=True)
    return tuple(rows)


def _best_index(values: list[int]) -> int | None:
    """The index of the highest value, the last one on a tie (the plan's "most
    recent week wins"); `None` when every value is 0 or the list is empty."""
    if not values or max(values) == 0:
        return None
    best = max(values)
    for index in range(len(values) - 1, -1, -1):
        if values[index] == best:
            return index
    return None


def _months(
    buckets: Buckets, today: date, first_record: date | None, units: Mapping[int, Unit]
) -> tuple[MonthRowFigures, ...]:
    if first_record is None:
        return ()
    first_month = Month.containing(first_record)
    span = []
    month = Month.containing(today)
    for _ in range(12):
        if month < first_month:
            break
        span.append(month)
        month = month.previous
    span.reverse()

    rows = []
    for m in span:
        totals = totals_between(buckets, m.first_day, m.last_day, units)
        rows.append(
            MonthRowFigures(
                month=m,
                first_day=m.first_day,
                last_day=m.last_day,
                sales=totals.sales,
                quantity=totals.quantity_sold + totals.quantity_gifted_all_units,
                average_sale=average_sale(totals.sales, totals.sales_count),
                quantity_sold=totals.quantity_sold,
                quantity_sold_by_unit=totals.quantity_sold_by_unit,
                quantity_gifted=totals.quantity_gifted_all_units,
                gift_cost=AnalysisGiftCost(
                    totals.gift_cost, buckets.gift_pending_by_unit(m.first_day, m.last_day, units)
                ),
                purchases=totals.purchases,
                expenses=totals.expenses,
                cost_of_goods=totals.cost_of_goods_row,
                shortfall=totals.shortfall,
                withdrawals=totals.withdrawals,
                profit=totals.profit,
                cash=totals.cash,
            )
        )
    return tuple(rows)


def _weekdays(buckets: Buckets) -> tuple[WeekdayFigures, ...]:
    sales = [buckets.weekday_sales.get(w, 0) for w in range(1, 8)]
    best_index = _best_earliest_on_tie(sales)
    return tuple(
        WeekdayFigures(
            weekday=w,
            sales=sales[w - 1],
            count=buckets.weekday_counts.get(w, 0),
            best=(best_index == w - 1),
        )
        for w in range(1, 8)
    )


def _best_earliest_on_tie(values: list[int]) -> int | None:
    if not values or max(values) == 0:
        return None
    best = max(values)
    return values.index(best)


def _expense_breakdown(buckets: Buckets, start: date, end_inclusive: date) -> ExpenseBreakdown:
    totals = buckets.expense_categories(start, end_inclusive)
    ordered = sorted(totals.items(), key=lambda item: item[1][1])
    base = sum(total for _, (_, _, total) in ordered)
    categories = tuple(
        ExpenseCategoryTotal(
            category_id=category_id, name=name, total=total, share=percent(total, base)
        )
        for category_id, (name, name_key, total) in ordered
    )
    return ExpenseBreakdown(
        categories=categories,
        total=base,
        purchases=buckets.purchases(start, end_inclusive),
    )


def analysis_figures(
    buckets: Buckets,
    first_record: date | None,
    *,
    today: date,
    month: Month,
    units: Mapping[int, Unit],
) -> AnalysisFigures:
    """Análisis's figures read off an already-`scan`ned `Buckets`: `units` holds the Unit
    of every drawn Product, which the caller reads once per request."""
    first_month = None if first_record is None else Month.containing(first_record)
    current_month = Month.containing(today)

    month_figures = _month_figures(buckets, month, first_month, current_month, units)
    weeks = _weeks(buckets, today, first_record, units)
    months = _months(buckets, today, first_record, units)
    weekdays = _weekdays(buckets)

    since_first_record = None
    since_first_record_expenses = ExpenseBreakdown((), 0, 0)
    if first_record is not None:
        since_totals = totals_between(buckets, first_record, today, units)
        since_first_record = SinceFirstRecordFigures(
            sales=since_totals.sales,
            expenses=since_totals.expenses,
            profit=since_totals.profit,
            cash=since_totals.cash,
            shortfall=since_totals.shortfall,
            withdrawals=since_totals.withdrawals,
        )
        since_first_record_expenses = _expense_breakdown(buckets, first_record, today)

    month_expenses = _expense_breakdown(buckets, month.first_day, month.last_day)

    return AnalysisFigures(
        first_record=first_record,
        month=month_figures,
        weeks=weeks,
        months=months,
        weekdays=weekdays,
        since_first_record=since_first_record,
        month_expenses=month_expenses,
        since_first_record_expenses=since_first_record_expenses,
    )

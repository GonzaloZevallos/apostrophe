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

from collections.abc import Sequence
from dataclasses import replace
from datetime import date
from typing import Literal, assert_never

from app.results.domain.buckets import (
    ZERO,
    Buckets,
    _CostDayTotals,
    _DayTotals,
    _VarietyDayTotals,
)
from app.results.domain.costed_sales import costed_sales
from app.results.domain.figures import (
    AnalysisFigures,
    CostFigure,
    ExpenseBreakdown,
    ExpenseCategoryTotal,
    MarginFigure,
    MonthFigures,
    MonthRowFigures,
    PeriodTotals,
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
from app.shared.rounding import percent


def _add_sale_line(buckets: Buckets, row: DrawRow, kind: Literal["sold", "gifted"]) -> None:
    if row.variety_id is None or row.line_total is None:
        raise ValueError("a sale-line draw row always carries its variety and line total")
    if row.variety_name is not None:
        buckets.variety_names[row.variety_id] = row.variety_name
    sold_amount = costed_sales(row.line_total, row.quantity, row.pending)

    day = buckets.day_totals.setdefault(row.day, _DayTotals())
    day.sales_without_shipping += row.line_total
    day.quantity = day.quantity + row.quantity
    match kind:
        case "sold":
            day.quantity_sold = day.quantity_sold + row.quantity
        case "gifted":
            day.quantity_gifted = day.quantity_gifted + row.quantity
        case _:
            assert_never(kind)
    day.costed_cost += row.costed or 0
    day.sales_of_costed += sold_amount
    day.pending_quantity = day.pending_quantity + row.pending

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
) -> tuple[Buckets, date | None]:
    """Scans every ledger exactly once: each loop below both fills its own buckets
    and folds its own days into `first_record` — the minimum date across sales,
    stock entries, stock withdrawals, payments and expenses (ADR-0020) — so nothing is
    scanned a second time just to find it."""
    ordered = sorted(reasons, key=lambda reason: (reason.position, reason.reason_id))
    buckets = Buckets(reasons=tuple(ordered))
    first_record = earliest_entry_day

    for row in draws:
        match row.kind:
            case "shortfall":
                agg = buckets.shortfall_totals.setdefault(row.day, _CostDayTotals())
                agg.costed += row.costed or 0
                agg.pending_quantity = agg.pending_quantity + row.pending
                agg.quantity = agg.quantity + row.quantity
            case "withdrawal":
                # A withdrawal is neither a sale nor a shortfall: it writes only its
                # own bucket, and its date counts as a first record.
                if row.reason_id is None:
                    raise ValueError("a withdrawal draw always carries its reason")
                withdrawn = buckets.withdrawal_totals.setdefault(
                    (row.day, row.reason_id), _CostDayTotals()
                )
                withdrawn.costed += row.costed or 0
                withdrawn.pending_quantity = withdrawn.pending_quantity + row.pending
                withdrawn.quantity = withdrawn.quantity + row.quantity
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


def totals_between(buckets: Buckets, start: date, end: date) -> PeriodTotals:
    """One `[start, end]` window's figures, read off an already-`scan`ned `Buckets`
    (ADR-0013 amendment GH-70): sales, sales count, grams sold and gifted, cost of
    goods, stock shortfall, each withdrawal reason, expenses, purchases, profit and cash — the one
    computation Inicio's panel and Análisis's weeks/months/since-first-record all
    read, never a second sum of their own. Profit and cash stay written once, in
    `Buckets.profit`/`Buckets.cash` (buckets.py)."""
    return PeriodTotals(
        sales=buckets.sales(start, end),
        sales_count=buckets.sales_count(start, end),
        quantity_sold=buckets.quantity_sold(start, end),
        quantity_gifted=buckets.quantity_gifted(start, end),
        cost_of_goods=CostFigure(
            costed=buckets.costed_cost(start, end),
            pending_quantity=buckets.pending_quantity(start, end),
        ),
        cost_of_goods_row=buckets.cost_of_goods_row(start, end),
        shortfall=buckets.shortfall(start, end),
        withdrawals=buckets.withdrawals(start, end),
        expenses=buckets.expenses(start, end),
        purchases=buckets.purchases(start, end),
        profit=buckets.profit(start, end),
        cash=buckets.cash(start, end),
    )


def _variety_rows(buckets: Buckets, month: Month) -> tuple[VarietyRow, ...]:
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
        rows.append(
            VarietyRow(
                variety_id=variety_id,
                name=buckets.variety_names.get(variety_id, ""),
                sales_without_shipping=totals.sales_without_shipping,
                share_percent=percent(totals.sales_without_shipping, month_sales_without_shipping),
                quantity_sold=totals.quantity_sold,
                quantity_gifted=totals.quantity_gifted,
                cost=CostFigure(totals.costed_cost, totals.pending_quantity),
                margin=MarginFigure(
                    amount=margin_amount,
                    percent=percent(margin_amount, totals.sales_of_costed),
                    pending_quantity=totals.pending_quantity,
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
) -> MonthFigures:
    varieties = _variety_rows(buckets, month)
    total_margin = sum(v.margin.amount for v in varieties)
    total_sales_costed = sum(v.margin.amount + v.cost.costed for v in varieties)
    pending_sold_gifted = ZERO
    for v in varieties:
        pending_sold_gifted = pending_sold_gifted + v.margin.pending_quantity

    totals = totals_between(buckets, month.first_day, month.last_day)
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
        quantity_gifted=sum((v.quantity_gifted for v in varieties), ZERO),
        average_sale=average_sale(totals.sales, totals.sales_count),
        purchases=totals.purchases,
        cash=totals.cash,
        average_margin=MarginFigure(
            amount=total_margin,
            percent=percent(total_margin, total_sales_costed),
            pending_quantity=pending_sold_gifted,
        ),
        shortfall=buckets.shortfall(month.first_day, month.last_day),
        withdrawals=buckets.withdrawals(month.first_day, month.last_day),
        varieties=varieties,
    )


def _weeks(buckets: Buckets, today: date, first_record: date | None) -> tuple[WeekFigures, ...]:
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
        totals = totals_between(buckets, w.first_day, w.last_day)
        rows.append(
            WeekFigures(
                first_day=w.first_day,
                last_day=w.last_day,
                sales=totals.sales,
                quantity=totals.quantity_sold + totals.quantity_gifted,
                average_sale=average_sale(totals.sales, totals.sales_count),
                quantity_sold=totals.quantity_sold,
                quantity_gifted=totals.quantity_gifted,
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
    buckets: Buckets, today: date, first_record: date | None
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
        totals = totals_between(buckets, m.first_day, m.last_day)
        rows.append(
            MonthRowFigures(
                month=m,
                first_day=m.first_day,
                last_day=m.last_day,
                sales=totals.sales,
                quantity=totals.quantity_sold + totals.quantity_gifted,
                average_sale=average_sale(totals.sales, totals.sales_count),
                quantity_sold=totals.quantity_sold,
                quantity_gifted=totals.quantity_gifted,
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
) -> AnalysisFigures:
    buckets, first_record = scan(
        draws, sales, payments, expenses, purchases, earliest_entry_day, reasons
    )

    first_month = None if first_record is None else Month.containing(first_record)
    current_month = Month.containing(today)

    month_figures = _month_figures(buckets, month, first_month, current_month)
    weeks = _weeks(buckets, today, first_record)
    months = _months(buckets, today, first_record)
    weekdays = _weekdays(buckets)

    since_first_record = None
    since_first_record_expenses = ExpenseBreakdown((), 0, 0)
    if first_record is not None:
        since_totals = totals_between(buckets, first_record, today)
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

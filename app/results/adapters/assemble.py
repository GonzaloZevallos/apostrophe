"""Turns `period_figures`'s domain result into `AnalysisOut` (ADR-0020). The only
place `AnalysisFigures` becomes JSON; the schemas themselves stay exactly as
`analysis-contract` pinned them."""

from __future__ import annotations

from datetime import date
from decimal import Decimal

from app.results.adapters.schemas import (
    AmountWithPendingOut,
    AnalysisGiftCostOut,
    AnalysisMonthOut,
    AnalysisOut,
    AnalysisProductOut,
    AverageMarginOut,
    CostOut,
    ExpenseBreakdownOut,
    ExpenseCategoryTotalOut,
    MonthRowOut,
    ProductMarginOut,
    ProductRowOut,
    RowCostOut,
    SinceFirstRecordOut,
    WeekdayOut,
    WeekOut,
    pending_by_unit,
    reason_costs,
)
from app.results.application.analyse import Analysis
from app.results.domain.figures import (
    AmountWithPending,
    AverageMarginFigure,
    CostFigure,
    ExpenseBreakdown,
    MarginFigure,
    RowCost,
)


def _margin(figure: MarginFigure) -> ProductMarginOut:
    return ProductMarginOut(
        amount=Decimal(figure.amount),
        percent=figure.percent,
        pending_quantity=figure.pending_quantity.as_decimal(),
        unit=figure.unit,
    )


def _average_margin(figure: AverageMarginFigure) -> AverageMarginOut:
    return AverageMarginOut(
        amount=Decimal(figure.amount),
        percent=figure.percent,
        pending_quantity_by_unit=pending_by_unit(figure.pending_quantity_by_unit),
    )


def _cost(figure: CostFigure) -> CostOut:
    return CostOut(
        costed=Decimal(figure.costed),
        pending_quantity=figure.pending_quantity.as_decimal(),
        unit=figure.unit,
    )


def _amount_with_pending(figure: AmountWithPending) -> AmountWithPendingOut:
    return AmountWithPendingOut.of(figure)


def _row_cost(figure: RowCost) -> RowCostOut:
    """Copies `all_pending`; only `row_cost` in the domain decides it."""
    return RowCostOut(
        amount=Decimal(figure.amount),
        pending_quantity_by_unit=pending_by_unit(figure.pending_quantity_by_unit),
        all_pending=figure.all_pending,
    )


def _optional(figure: RowCost | None) -> RowCostOut | None:
    return None if figure is None else _row_cost(figure)


def _optional_money(amount: int | None) -> Decimal | None:
    return None if amount is None else Decimal(amount)


def _breakdown(breakdown: ExpenseBreakdown) -> ExpenseBreakdownOut:
    return ExpenseBreakdownOut(
        categories=[
            ExpenseCategoryTotalOut(
                category_id=c.category_id, name=c.name, total=Decimal(c.total), share=c.share
            )
            for c in breakdown.categories
        ],
        total=Decimal(breakdown.total),
        purchases=Decimal(breakdown.purchases),
    )


def assemble(today: date, analysis: Analysis) -> AnalysisOut:
    figures = analysis.figures
    month = figures.month
    since = figures.since_first_record
    return AnalysisOut(
        today=today,
        first_record=figures.first_record,
        month=AnalysisMonthOut(
            month=str(month.month),
            previous=None if month.previous is None else str(month.previous),
            next=None if month.next is None else str(month.next),
            sales=Decimal(month.sales),
            sales_without_shipping=Decimal(month.sales_without_shipping),
            quantity_sold=month.quantity_sold.as_decimal(),
            quantity_sold_by_unit=pending_by_unit(month.quantity_sold_by_unit),
            quantity_gifted=month.quantity_gifted.as_decimal(),
            gift_cost=AnalysisGiftCostOut.of(month.gift_cost),
            average_sale=_optional_money(month.average_sale),
            purchases=Decimal(month.purchases),
            cash=Decimal(month.cash),
            average_margin=_average_margin(month.average_margin),
            shortfall=_optional(month.shortfall),
            withdrawals=reason_costs(month.withdrawals),
            products=[
                ProductRowOut(
                    product_id=v.variety_id,
                    name=v.name,
                    sales_without_shipping=Decimal(v.sales_without_shipping),
                    share_percent=v.share_percent,
                    quantity_sold=v.quantity_sold.as_decimal(),
                    unit=v.unit,
                    quantity_gifted=v.quantity_gifted.as_decimal(),
                    cost=_cost(v.cost),
                    margin=_margin(v.margin),
                )
                for v in month.varieties
            ],
        ),
        weeks=[
            WeekOut(
                first_day=w.first_day,
                last_day=w.last_day,
                sales=Decimal(w.sales),
                quantity=w.quantity.as_decimal(),
                average_sale=_optional_money(w.average_sale),
                quantity_sold=w.quantity_sold.as_decimal(),
                quantity_sold_by_unit=pending_by_unit(w.quantity_sold_by_unit),
                quantity_gifted=w.quantity_gifted.as_decimal(),
                gift_cost=AnalysisGiftCostOut.of(w.gift_cost),
                purchases=Decimal(w.purchases),
                cost_of_goods=_row_cost(w.cost_of_goods),
                shortfall=_optional(w.shortfall),
                withdrawals=reason_costs(w.withdrawals),
                expenses=Decimal(w.expenses),
                profit=_amount_with_pending(w.profit),
                cash=Decimal(w.cash),
                best=w.best,
            )
            for w in figures.weeks
        ],
        months=[
            MonthRowOut(
                month=str(m.month),
                first_day=m.first_day,
                last_day=m.last_day,
                sales=Decimal(m.sales),
                quantity=m.quantity.as_decimal(),
                average_sale=_optional_money(m.average_sale),
                quantity_sold=m.quantity_sold.as_decimal(),
                quantity_sold_by_unit=pending_by_unit(m.quantity_sold_by_unit),
                quantity_gifted=m.quantity_gifted.as_decimal(),
                gift_cost=AnalysisGiftCostOut.of(m.gift_cost),
                purchases=Decimal(m.purchases),
                cost_of_goods=_row_cost(m.cost_of_goods),
                shortfall=_optional(m.shortfall),
                withdrawals=reason_costs(m.withdrawals),
                expenses=Decimal(m.expenses),
                profit=_amount_with_pending(m.profit),
                cash=Decimal(m.cash),
            )
            for m in figures.months
        ],
        weekdays=[
            WeekdayOut(weekday=w.weekday, sales=Decimal(w.sales), count=w.count, best=w.best)
            for w in figures.weekdays
        ],
        since_first_record=(
            None
            if since is None
            else SinceFirstRecordOut(
                sales=Decimal(since.sales),
                expenses=Decimal(since.expenses),
                profit=_amount_with_pending(since.profit),
                cash=Decimal(since.cash),
                shortfall=_optional(since.shortfall),
                withdrawals=reason_costs(since.withdrawals),
            )
        ),
        month_expenses=_breakdown(figures.month_expenses),
        since_first_record_expenses=_breakdown(figures.since_first_record_expenses),
        stock=[AnalysisProductOut.of_row(row) for row in analysis.stock],
        product_units=list(analysis.product_units),
    )

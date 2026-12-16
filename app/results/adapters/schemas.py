"""`GET /panel`'s HTTP shape (`web/src/api/fixtures/panel.json`, plan: "Answer
shape"). Adapters may import anything (CODING_STANDARDS section 1): `PanelProductOut`
reuses stock's own `Status` and `QuantityOut`, rather than a second quantity or
status format.

`GET /analysis`'s response shape (docs/adr/0020, plan: Response contract).

Pinned ahead of `period_figures` and the route so the front (`analysis-front`) and the
backend (`results-backend`) build against the same frozen contract. Bare (ADR-0005):
no length or pattern constraint, so a refusal is always the domain's, never pydantic's.

Money is `MoneyOut`: the value in currency units, an integer on the wire while it is whole
(docs/adr/0058). Quantity reuse `QuantityOut` (`app/products/adapters/schemas.py`) rather than
a second float-serialising decimal. Percentages are `int | None`, never a float: this
file answers results figures (CODING_STANDARDS.md's "no float ... in any results money,
grams or percentage path"), it does not compute them.
"""

from __future__ import annotations

from collections.abc import Mapping
from datetime import date
from decimal import Decimal
from typing import Any, Literal

from pydantic import BaseModel

from app.money_schema import MoneyOut
from app.products.adapters.schemas import QuantityOut
from app.results.application.ports import DebtorRow, StockRow
from app.results.application.read_panel import (
    CostLineFigures,
    DebtsSummary,
    Panel,
    PeriodFigures,
    TodayFigures,
)
from app.results.domain.figures import AmountWithPending, AnalysisGiftCost, GiftCost, ReasonCost
from app.results.domain.today_ordering import AgeLevel, BestSeller, LowStock, OwedRow, OwedSummary
from app.results.domain.today_series import MoneyIn
from app.shared.unit import QuantityByUnit, Unit
from app.stock.adapters.schemas import Status


class _StockRowOut(BaseModel):
    """The keys of stock's `ProductStockOut` plus `name`; the row's internal id is mapped to
    `product_id` here, in the adapter."""

    product_id: int
    quantity: QuantityOut
    status: Status
    sold_out_since: date | None
    threshold: QuantityOut | None
    days_left: int | None
    name: str


def _stock_fields(row: StockRow) -> dict[str, Any]:
    return {
        "product_id": row.variety_id,
        "name": row.name,
        "quantity": row.quantity.as_decimal(),
        "status": row.status,
        "sold_out_since": row.sold_out_since,
        "threshold": row.threshold.as_decimal() if row.threshold is not None else None,
        "days_left": row.days_left,
    }


class AnalysisProductOut(_StockRowOut):
    """`GET /analysis`'s stock row: it carries no Unit."""

    @classmethod
    def of_row(cls, row: StockRow) -> AnalysisProductOut:
        return cls(**_stock_fields(row))


class PanelProductOut(_StockRowOut):
    """`GET /panel`'s stock row: the same keys plus its Product's Unit, which the caller
    hands in: this row never looks one up or defaults one."""

    unit: Unit

    @classmethod
    def of_row(cls, row: StockRow, unit: Unit) -> PanelProductOut:
        return cls(**_stock_fields(row), unit=unit)


class DebtorOut(BaseModel):
    customer_id: int
    name: str
    balance: MoneyOut
    owing_since: date

    @classmethod
    def of(cls, row: DebtorRow) -> DebtorOut:
        return cls(
            customer_id=row.customer_id,
            name=row.name,
            balance=Decimal(row.balance),
            owing_since=row.owing_since,
        )


class DebtsOut(BaseModel):
    total_owed: MoneyOut
    sales_owing_count: int
    oldest: date | None
    teaser: list[DebtorOut]

    @classmethod
    def of(cls, debts: DebtsSummary) -> DebtsOut:
        return cls(
            total_owed=Decimal(debts.total_owed),
            sales_owing_count=debts.sales_owing_count,
            oldest=debts.oldest,
            teaser=[DebtorOut.of(row) for row in debts.teaser],
        )


class CostLineOut(BaseModel):
    """A period's stock shortfall cost (CONTEXT.md), `null`
    exactly when the period has none of that line's records. `pending` is decided from
    that line's own pending grams (plan invariant); no grams cross the wire (PM)."""

    amount: MoneyOut
    pending: bool

    @classmethod
    def of(cls, line: CostLineFigures | None) -> CostLineOut | None:
        return None if line is None else cls(amount=Decimal(line.amount), pending=line.pending)


class PendingQuantityOut(BaseModel):
    """What is still without a cost in one Unit: `unit` is the Unit's key, `quantity` the usual
    wire quantity. A list of these is a figure's pending part, one entry per Unit, never added."""

    unit: Unit
    quantity: QuantityOut


def pending_by_unit(by_unit: QuantityByUnit) -> list[PendingQuantityOut]:
    """The list form of a `QuantityByUnit`, in the enum order it already keeps; `[]` when nothing
    is pending. The only place a wire pending list is built."""
    return [
        PendingQuantityOut(unit=unit, quantity=quantity.as_decimal())
        for unit, quantity in by_unit.items()
    ]


class ReasonCostOut(BaseModel):
    """One withdrawal reason's cost line, in the list order `period_figures` answered
    it: Home's Week, Month and Today and every Análisis row serialise it through here
    and nowhere else. `amount` is `null` when every gram is pending, never 0."""

    reason_id: int
    name: str
    amount: MoneyOut | None
    pending: bool
    pending_quantity_by_unit: list[PendingQuantityOut]

    @classmethod
    def from_domain(cls, cost: ReasonCost) -> ReasonCostOut:
        return cls(
            reason_id=cost.reason_id,
            name=cost.name,
            amount=None if cost.amount is None else Decimal(cost.amount),
            pending=cost.pending,
            pending_quantity_by_unit=pending_by_unit(cost.pending_quantity_by_unit),
        )


def reason_costs(costs: tuple[ReasonCost, ...]) -> list[ReasonCostOut]:
    return [ReasonCostOut.from_domain(cost) for cost in costs]


class GiftCostOut(BaseModel):
    """What a closed period's Gifts cost (ADR-0058: the amount serialises as `cost_of_goods`
    does). It only copies the domain `GiftCost`: `amount` is `null` exactly when every gram
    given is pending, never 0."""

    amount: MoneyOut | None
    any_pending: bool
    all_pending: bool

    @classmethod
    def of(cls, cost: GiftCost) -> GiftCostOut:
        return cls(
            amount=None if cost.amount is None else Decimal(cost.amount),
            any_pending=cost.any_pending,
            all_pending=cost.all_pending,
        )


class AnalysisGiftCostOut(BaseModel):
    """What the Gifts of an Análisis week, month row or month header cost. It only copies the
    domain `AnalysisGiftCost`: `amount` is `null` exactly when `all_pending`, never 0, and
    `pending_by_unit` lists each Unit with pending Gifts in enum order, never adding two."""

    amount: MoneyOut | None
    pending_by_unit: list[PendingQuantityOut]
    all_pending: bool

    @classmethod
    def of(cls, figure: AnalysisGiftCost) -> AnalysisGiftCostOut:
        cost = figure.cost
        return cls(
            amount=None if cost.amount is None else Decimal(cost.amount),
            pending_by_unit=pending_by_unit(figure.pending_by_unit),
            all_pending=cost.all_pending,
        )


class PeriodBaseOut(BaseModel):
    start: date
    end: date
    sales: MoneyOut
    sales_count: int
    average_sale: MoneyOut | None
    quantity_sold: QuantityOut
    quantity_sold_by_unit: list[PendingQuantityOut]
    cost_of_goods: MoneyOut
    pending_cost: bool
    shortfall: CostLineOut | None
    withdrawals: list[ReasonCostOut]
    expenses: MoneyOut
    purchases: MoneyOut
    profit: MoneyOut
    profit_pending: bool
    cash: MoneyOut


class TodayPeriodOut(PeriodBaseOut):
    """`periods.today`: keeps the gifted quantity and carries no `gift_cost`."""

    quantity_gifted: QuantityOut

    @classmethod
    def of(cls, figures: PeriodFigures) -> TodayPeriodOut:
        return cls(
            start=figures.period.start,
            end=figures.period.end,
            sales=Decimal(figures.sales),
            sales_count=figures.sales_count,
            average_sale=(None if figures.average_sale is None else Decimal(figures.average_sale)),
            quantity_sold=figures.quantity_sold.as_decimal(),
            quantity_sold_by_unit=pending_by_unit(figures.quantity_sold_by_unit),
            cost_of_goods=Decimal(figures.cost_of_goods),
            pending_cost=figures.pending_cost,
            shortfall=CostLineOut.of(figures.shortfall),
            withdrawals=reason_costs(figures.withdrawals),
            expenses=Decimal(figures.expenses),
            purchases=Decimal(figures.purchases),
            profit=Decimal(figures.profit),
            profit_pending=figures.profit_pending,
            cash=Decimal(figures.cash),
            quantity_gifted=figures.quantity_gifted.as_decimal(),
        )


class PeriodOut(PeriodBaseOut):
    """`periods.week` and `periods.month`: the Gifts' cost replaces the gifted quantity."""

    gift_cost: GiftCostOut

    @classmethod
    def of(cls, figures: PeriodFigures) -> PeriodOut:
        return cls(
            start=figures.period.start,
            end=figures.period.end,
            sales=Decimal(figures.sales),
            sales_count=figures.sales_count,
            average_sale=(None if figures.average_sale is None else Decimal(figures.average_sale)),
            quantity_sold=figures.quantity_sold.as_decimal(),
            quantity_sold_by_unit=pending_by_unit(figures.quantity_sold_by_unit),
            cost_of_goods=Decimal(figures.cost_of_goods),
            pending_cost=figures.pending_cost,
            shortfall=CostLineOut.of(figures.shortfall),
            withdrawals=reason_costs(figures.withdrawals),
            expenses=Decimal(figures.expenses),
            purchases=Decimal(figures.purchases),
            profit=Decimal(figures.profit),
            profit_pending=figures.profit_pending,
            cash=Decimal(figures.cash),
            gift_cost=GiftCostOut.of(figures.gift_cost),
        )


class PeriodsOut(BaseModel):
    today: TodayPeriodOut
    week: PeriodOut
    month: PeriodOut


class HourlyPointOut(BaseModel):
    hour: int
    total: MoneyOut


def hourly_points(totals: tuple[int, ...]) -> list[HourlyPointOut]:
    return [HourlyPointOut(hour=hour, total=Decimal(total)) for hour, total in enumerate(totals)]


class DaySalesOut(BaseModel):
    day: date
    sales: MoneyOut | None


class MethodMoneyOut(BaseModel):
    payment_method_id: int
    name: str
    amount: MoneyOut


class MoneyInOut(BaseModel):
    """Today's Payments by method, only methods with a Payment today, in list order."""

    total: MoneyOut
    methods: list[MethodMoneyOut]

    @classmethod
    def of(cls, figures: MoneyIn) -> MoneyInOut:
        return cls(
            total=Decimal(figures.total),
            methods=[
                MethodMoneyOut(
                    payment_method_id=line.payment_method_id,
                    name=line.name,
                    amount=Decimal(line.amount),
                )
                for line in figures.methods
            ],
        )


class AmountWithPendingOut(BaseModel):
    """A money figure (profit) together with what is still pending behind it, for one
    period: one entry per Unit, never added; `[]` when nothing is pending."""

    amount: MoneyOut
    pending_quantity_by_unit: list[PendingQuantityOut]

    @classmethod
    def of(cls, figure: AmountWithPending) -> AmountWithPendingOut:
        return cls(
            amount=Decimal(figure.amount),
            pending_quantity_by_unit=pending_by_unit(figure.pending_quantity_by_unit),
        )


class LowStockRowOut(BaseModel):
    """A Product to restock: Stock as stored (negatives included) and its status, the
    values `GET /stock` gives the same Product."""

    product_id: int
    name: str
    quantity: QuantityOut
    status: Literal["sold_out", "low"]
    unit: Unit

    @classmethod
    def of(cls, row: StockRow, unit: Unit) -> LowStockRowOut:
        if row.status not in ("sold_out", "low"):
            raise ValueError("only a sold out or low row is listed")
        return cls(
            product_id=row.variety_id,
            name=row.name,
            quantity=row.quantity.as_decimal(),
            status=row.status,
            unit=unit,
        )


class LowStockOut(BaseModel):
    count: int
    rows: list[LowStockRowOut]

    @classmethod
    def of(cls, low: LowStock[StockRow], units: Mapping[int, Unit]) -> LowStockOut:
        return cls(
            count=low.count,
            rows=[LowStockRowOut.of(row, units[row.variety_id]) for row in low.rows],
        )


class BestSellerOut(BaseModel):
    product_id: int
    name: str
    sales: MoneyOut

    @classmethod
    def of(cls, seller: BestSeller) -> BestSellerOut:
        return cls(product_id=seller.variety_id, name=seller.name, sales=Decimal(seller.sales))


class OwedDebtorOut(BaseModel):
    """One of the oldest debtors on the panel: the only schema that carries a Customer's
    stored `phone` (`null` when it has none)."""

    customer_id: int
    name: str
    balance: MoneyOut
    owing_since: date
    age_days: int
    age_level: AgeLevel
    phone: str | None

    @classmethod
    def of(cls, row: OwedRow) -> OwedDebtorOut:
        return cls(
            customer_id=row.customer_id,
            name=row.name,
            balance=Decimal(row.balance),
            owing_since=row.owing_since,
            age_days=row.age_days,
            age_level=row.age_level,
            phone=row.phone,
        )


class OwedOut(BaseModel):
    """What the debts block already reports (`total_owed`, `sales_owing_count`), the
    number of Customers owing and the oldest few of them, never `null`."""

    total_owed: MoneyOut
    debtor_count: int
    sales_owing_count: int
    debtors: list[OwedDebtorOut]

    @classmethod
    def of(cls, summary: OwedSummary) -> OwedOut:
        return cls(
            total_owed=Decimal(summary.total_owed),
            debtor_count=summary.debtor_count,
            sales_owing_count=summary.sales_owing_count,
            debtors=[OwedDebtorOut.of(row) for row in summary.debtors],
        )


class TodayOut(BaseModel):
    """Today's Sales and the so-far comparison against the same weekday last week.
    `change_percent` is `null` when last week's so-far is 0, never 0 or infinite.
    `hourly_today` ends at the current hour and can end below `sales` (a Sale recorded
    on another day than its date counts at hour 23); `hourly_last_week` runs 0..23."""

    sales: MoneyOut
    sales_count: int
    so_far: MoneyOut
    last_week_so_far: MoneyOut
    last_week_day: date
    change_percent: int | None
    hourly_today: list[HourlyPointOut]
    hourly_last_week: list[HourlyPointOut]
    last_7_days: list[DaySalesOut] | None
    money_in: MoneyInOut
    low_stock: LowStockOut
    best_sellers: list[BestSellerOut]
    month_profit: AmountWithPendingOut
    owed: OwedOut

    @classmethod
    def of(cls, figures: TodayFigures, units: Mapping[int, Unit]) -> TodayOut:
        return cls(
            sales=Decimal(figures.sales),
            sales_count=figures.sales_count,
            so_far=Decimal(figures.so_far),
            last_week_so_far=Decimal(figures.last_week_so_far),
            last_week_day=figures.last_week_day,
            change_percent=figures.change_percent,
            hourly_today=hourly_points(figures.hourly_today),
            hourly_last_week=hourly_points(figures.hourly_last_week),
            last_7_days=None
            if figures.last_7_days is None
            else [
                DaySalesOut(day=item.day, sales=None if item.sales is None else Decimal(item.sales))
                for item in figures.last_7_days
            ],
            money_in=MoneyInOut.of(figures.money_in),
            low_stock=LowStockOut.of(figures.low_stock, units),
            best_sellers=[BestSellerOut.of(seller) for seller in figures.best_sellers],
            month_profit=AmountWithPendingOut.of(figures.month_profit),
            owed=OwedOut.of(figures.owed),
        )


class PanelOut(BaseModel):
    periods: PeriodsOut
    today: TodayOut
    debts: DebtsOut
    stock: list[PanelProductOut]
    product_units: list[Unit]

    @classmethod
    def of(cls, panel: Panel) -> PanelOut:
        return cls(
            periods=PeriodsOut(
                today=TodayPeriodOut.of(panel.today),
                week=PeriodOut.of(panel.week),
                month=PeriodOut.of(panel.month),
            ),
            today=TodayOut.of(panel.today_block, panel.stock_units),
            debts=DebtsOut.of(panel.debts),
            stock=[
                PanelProductOut.of_row(row, panel.stock_units[row.variety_id])
                for row in panel.stock
            ],
            product_units=list(panel.product_units),
        )


class ProductMarginOut(BaseModel):
    """A Product's own margin in pesos, worked out over costed quantity only (ADR-0020).
    `percent` is `null` when the sales it is taken over are $0; `pending_quantity` is the
    sold-or-gifted quantity behind it that is not costed yet, counted in the Product's `unit`."""

    amount: MoneyOut
    percent: int | None
    pending_quantity: QuantityOut
    unit: Unit


class AverageMarginOut(BaseModel):
    """The chosen month's average margin in pesos, over costed quantity only (ADR-0020).
    `pending_quantity_by_unit` lists what is still without a cost, one entry per Unit, never
    added; `[]` when nothing is pending."""

    amount: MoneyOut
    percent: int | None
    pending_quantity_by_unit: list[PendingQuantityOut]


class CostOut(BaseModel):
    costed: MoneyOut
    pending_quantity: QuantityOut
    unit: Unit


class RowCostOut(BaseModel):
    """One Análisis cost line (cost of goods or stock shortfall): its costed `amount` and
    what is still pending, one entry per Unit in `pending_quantity_by_unit`. `all_pending` is
    the domain's answer (`row_cost`) that everything behind the line is pending, so the
    screen says "N g sin costo" and never "$ 0"."""

    amount: MoneyOut
    pending_quantity_by_unit: list[PendingQuantityOut]
    all_pending: bool


class ProductRowOut(BaseModel):
    product_id: int
    name: str
    sales_without_shipping: MoneyOut
    share_percent: int | None
    quantity_sold: QuantityOut
    unit: Unit
    quantity_gifted: QuantityOut
    cost: CostOut
    margin: ProductMarginOut


class AnalysisMonthOut(BaseModel):
    month: str
    previous: str | None
    next: str | None
    sales: MoneyOut
    sales_without_shipping: MoneyOut
    quantity_sold: QuantityOut
    quantity_sold_by_unit: list[PendingQuantityOut]
    quantity_gifted: QuantityOut
    average_sale: MoneyOut | None
    purchases: MoneyOut
    cash: MoneyOut
    average_margin: AverageMarginOut
    shortfall: RowCostOut | None
    withdrawals: list[ReasonCostOut]
    products: list[ProductRowOut]
    gift_cost: AnalysisGiftCostOut


class WeekOut(BaseModel):
    first_day: date
    last_day: date
    sales: MoneyOut
    quantity: QuantityOut
    average_sale: MoneyOut | None
    quantity_sold: QuantityOut
    quantity_sold_by_unit: list[PendingQuantityOut]
    quantity_gifted: QuantityOut
    purchases: MoneyOut
    cost_of_goods: RowCostOut
    shortfall: RowCostOut | None
    withdrawals: list[ReasonCostOut]
    expenses: MoneyOut
    profit: AmountWithPendingOut
    cash: MoneyOut
    best: bool
    gift_cost: AnalysisGiftCostOut


class MonthRowOut(BaseModel):
    month: str
    first_day: date
    last_day: date
    sales: MoneyOut
    quantity: QuantityOut
    average_sale: MoneyOut | None
    quantity_sold: QuantityOut
    quantity_sold_by_unit: list[PendingQuantityOut]
    quantity_gifted: QuantityOut
    purchases: MoneyOut
    cost_of_goods: RowCostOut
    shortfall: RowCostOut | None
    withdrawals: list[ReasonCostOut]
    expenses: MoneyOut
    profit: AmountWithPendingOut
    cash: MoneyOut
    gift_cost: AnalysisGiftCostOut


class WeekdayOut(BaseModel):
    weekday: int
    sales: MoneyOut
    count: int
    best: bool


class SinceFirstRecordOut(BaseModel):
    sales: MoneyOut
    expenses: MoneyOut
    profit: AmountWithPendingOut
    cash: MoneyOut
    shortfall: RowCostOut | None
    withdrawals: list[ReasonCostOut]


class ExpenseCategoryTotalOut(BaseModel):
    category_id: int
    name: str
    total: MoneyOut
    share: int | None


class ExpenseBreakdownOut(BaseModel):
    """Categories ordered by the stored `name_key`, as Gastos does (ADR-0020).
    `purchases` is always present, $0 included, and never counted inside `total`."""

    categories: list[ExpenseCategoryTotalOut]
    total: MoneyOut
    purchases: MoneyOut


class AnalysisOut(BaseModel):
    today: date
    first_record: date | None
    month: AnalysisMonthOut
    weeks: list[WeekOut]
    months: list[MonthRowOut]
    weekdays: list[WeekdayOut]
    since_first_record: SinceFirstRecordOut | None
    month_expenses: ExpenseBreakdownOut
    since_first_record_expenses: ExpenseBreakdownOut
    stock: list[AnalysisProductOut]
    product_units: list[Unit]

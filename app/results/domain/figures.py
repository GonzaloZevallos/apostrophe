"""What `period_figures` answers (ADR-0020, CONTEXT.md: Margin, Margin percentage,
Average margin, Stock shortfall, Best week, Best weekday). Plain, frozen value
objects; the adapter schemas (`app/results/adapters/schemas.py`) are the only place
these turn into JSON."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date

from app.shared.calendar import Month
from app.shared.quantity import Quantity
from app.shared.unit import QuantityByUnit, Unit


@dataclass(frozen=True)
class MarginFigure:
    """A margin in pesos, worked out over costed grams only. `percent` is `None` when
    the sales it is taken over are $0; `pending_quantity` is the sold-or-gifted grams
    behind it that are not costed yet. `unit` is the Product's own, there so that #1483 can
    expose it on the wire."""

    amount: int
    percent: int | None
    pending_quantity: Quantity
    unit: Unit


@dataclass(frozen=True)
class CostFigure:
    """A Product's costed amount and its pending quantity, in the Product's own `unit`
    (there so that #1483 can expose it on the wire)."""

    costed: int
    pending_quantity: Quantity
    unit: Unit


def _check_positive(by_unit: QuantityByUnit, what: str) -> None:
    for _, quantity in by_unit.items():
        if not quantity.is_positive:
            raise ValueError(f"{what} are positive in every Unit")


@dataclass(frozen=True)
class AverageMarginFigure:
    """The month's average margin in pesos; the sold-or-gifted quantity behind it that is
    not costed yet is kept per Unit and never added across Units."""

    amount: int
    percent: int | None
    pending_quantity_by_unit: QuantityByUnit

    def __post_init__(self) -> None:
        _check_positive(self.pending_quantity_by_unit, "an average margin's pending quantities")


@dataclass(frozen=True)
class AmountWithPending:
    """A money figure (profit) together with the quantity behind it that is not costed
    yet, per Unit and never added across Units, for one period."""

    amount: int
    pending_quantity_by_unit: QuantityByUnit

    def __post_init__(self) -> None:
        _check_positive(self.pending_quantity_by_unit, "a profit's pending quantities")


@dataclass(frozen=True)
class RowCost:
    """One Análisis cost line (cost of goods or stock shortfall):
    its costed amount, its own pending quantity per Unit and whether *every* quantity behind
    it is pending, so the screen reads "N g sin costo" and never "$ 0". `row_cost` in
    `buckets` is the only place `all_pending` is decided."""

    amount: int
    pending_quantity_by_unit: QuantityByUnit
    all_pending: bool

    def __post_init__(self) -> None:
        if self.amount < 0:
            raise ValueError("a cost line's amount cannot be negative")
        _check_positive(self.pending_quantity_by_unit, "a cost line's pending quantities")
        if self.all_pending and self.pending_quantity_by_unit == QuantityByUnit(()):
            raise ValueError("a fully pending cost line has pending quantity")


@dataclass(frozen=True)
class GiftCost:
    """What the Gifts of a window cost: `amount` is the costed amount, `None` exactly when
    every gram given is still pending (so no screen reads "$ 0"); `any_pending` says some
    grams are not costed yet and `all_pending` that all of them are. `Buckets.gift_cost` is
    the only place one is built; everything else copies it."""

    amount: int | None
    any_pending: bool
    all_pending: bool

    def __post_init__(self) -> None:
        if self.all_pending and not self.any_pending:
            raise ValueError("a gift cost with all pending also has any pending")
        if (self.amount is None) != self.all_pending:
            raise ValueError("a gift cost has no amount exactly when all of it is pending")


@dataclass(frozen=True)
class AnalysisGiftCost:
    """The Gift cost of one Análisis window: the `GiftCost` that `Buckets.gift_cost` built
    and the pending quantity of those Gifts per Unit, never adding two Units. They must
    agree: some quantity is pending exactly when the list has entries, otherwise the read
    is broken and fails whole, never a partial figure."""

    cost: GiftCost
    pending_by_unit: QuantityByUnit

    def __post_init__(self) -> None:
        listed = any(True for _ in self.pending_by_unit.items())
        if self.cost.any_pending != listed:
            raise ValueError("any_pending holds exactly when the list has entries")


@dataclass(frozen=True)
class ReasonCost:
    """One withdrawal reason's cost over a window: its costed `amount`, `None` exactly
    when every gram withdrawn under it is still pending (so no screen reads "$ 0"), its
    own pending quantity per Unit and `pending`, whether it has any entry. `period_figures` is
    the only place one is built, in the list order of the business's reasons."""

    reason_id: int
    name: str
    amount: int | None
    pending_quantity_by_unit: QuantityByUnit
    pending: bool

    def __post_init__(self) -> None:
        if self.amount is not None and self.amount < 0:
            raise ValueError("a reason's cost cannot be negative")
        if self.amount is None and not self.pending:
            raise ValueError("a reason with no costed amount is fully pending")
        _check_positive(self.pending_quantity_by_unit, "a reason's pending quantities")
        if self.pending != (self.pending_quantity_by_unit != QuantityByUnit(())):
            raise ValueError("pending is exactly whether the pending quantity has entries")


@dataclass(frozen=True)
class VarietyRow:
    variety_id: int
    name: str
    sales_without_shipping: int
    share_percent: int | None
    quantity_sold: Quantity
    quantity_gifted: Quantity
    cost: CostFigure
    margin: MarginFigure

    def __post_init__(self) -> None:
        if self.cost.unit != self.margin.unit:
            raise ValueError("a row's cost and margin share one Unit")

    @property
    def unit(self) -> Unit:
        """The Product's own Unit, the strict `units[variety_id]` that built `cost` and
        `margin`."""
        return self.cost.unit


@dataclass(frozen=True)
class MonthFigures:
    month: Month
    previous: Month | None
    next: Month | None
    sales: int
    sales_without_shipping: int
    quantity_sold: Quantity
    quantity_sold_by_unit: QuantityByUnit
    quantity_gifted: Quantity
    gift_cost: AnalysisGiftCost
    average_sale: int | None
    purchases: int
    cash: int
    average_margin: AverageMarginFigure
    shortfall: RowCost | None
    withdrawals: tuple[ReasonCost, ...]
    varieties: tuple[VarietyRow, ...]


@dataclass(frozen=True)
class WeekFigures:
    first_day: date
    last_day: date
    sales: int
    quantity: Quantity
    average_sale: int | None
    quantity_sold: Quantity
    quantity_sold_by_unit: QuantityByUnit
    quantity_gifted: Quantity
    gift_cost: AnalysisGiftCost
    purchases: int
    expenses: int
    cost_of_goods: RowCost
    shortfall: RowCost | None
    withdrawals: tuple[ReasonCost, ...]
    profit: AmountWithPending
    cash: int
    best: bool


@dataclass(frozen=True)
class MonthRowFigures:
    month: Month
    first_day: date
    last_day: date
    sales: int
    quantity: Quantity
    average_sale: int | None
    quantity_sold: Quantity
    quantity_sold_by_unit: QuantityByUnit
    quantity_gifted: Quantity
    gift_cost: AnalysisGiftCost
    purchases: int
    expenses: int
    cost_of_goods: RowCost
    shortfall: RowCost | None
    withdrawals: tuple[ReasonCost, ...]
    profit: AmountWithPending
    cash: int


@dataclass(frozen=True)
class WeekdayFigures:
    weekday: int
    sales: int
    count: int
    best: bool


@dataclass(frozen=True)
class SinceFirstRecordFigures:
    sales: int
    expenses: int
    profit: AmountWithPending
    cash: int
    shortfall: RowCost | None
    withdrawals: tuple[ReasonCost, ...]


@dataclass(frozen=True)
class ExpenseCategoryTotal:
    category_id: int
    name: str
    total: int
    share: int | None


@dataclass(frozen=True)
class ExpenseBreakdown:
    categories: tuple[ExpenseCategoryTotal, ...]
    total: int
    purchases: int


@dataclass(frozen=True)
class PeriodTotals:
    """One `[start, end]` window's figures, answered by `period_figures.totals_between`
    over a `scan`ned `Buckets` (ADR-0013 amendment GH-70, ADR-0020): Inicio's panel and
    Análisis's weeks/months/since-first-record all read the same computation through
    here, never a second sum of their own."""

    sales: int
    sales_count: int
    quantity_sold: Quantity
    quantity_sold_by_unit: QuantityByUnit
    quantity_gifted_all_units: Quantity
    gift_cost: GiftCost
    cost_of_goods_row: RowCost
    shortfall: RowCost | None
    withdrawals: tuple[ReasonCost, ...]
    expenses: int
    purchases: int
    profit: AmountWithPending
    cash: int


@dataclass(frozen=True)
class AnalysisFigures:
    first_record: date | None
    month: MonthFigures
    weeks: tuple[WeekFigures, ...]
    months: tuple[MonthRowFigures, ...]
    weekdays: tuple[WeekdayFigures, ...]
    since_first_record: SinceFirstRecordFigures | None
    month_expenses: ExpenseBreakdown
    since_first_record_expenses: ExpenseBreakdown

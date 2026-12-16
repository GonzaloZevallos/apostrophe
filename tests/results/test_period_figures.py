"""`period_figures` with no infrastructure (CODING_STANDARDS §5, ADR-0020): the
margin matrix, best-and-ties, profit's pending N, sparse/empty history and the
variety-identity (docs/product/analysis.md's "Métricas")."""

import time
from datetime import date, timedelta
from typing import Literal, Protocol

import pytest

from app.results.domain.figures import (
    AmountWithPending,
    AnalysisFigures,
    MonthRowFigures,
    ReasonCost,
    RowCost,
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
from app.results.domain.period_figures import Buckets, scan, totals_between
from app.shared.average import average_sale
from app.shared.calendar import Month
from app.shared.quantity import Quantity
from app.shared.unit import QuantityByUnit, Unit
from tests.results.factories import ALL_GRAM, grams_by_unit, period_figures, sale_record

TODAY = date(2026, 10, 4)  # a Sunday
MONTH = Month.containing(TODAY)

MARKETING = 1
OWN_USE = 2
REASONS = [ReasonRecord(MARKETING, "Marketing", 0), ReasonRecord(OWN_USE, "Own use", 1)]
_NAMES = {MARKETING: "Marketing", OWN_USE: "Own use"}


class _HasWithdrawals(Protocol):
    @property
    def withdrawals(self) -> tuple[ReasonCost, ...]: ...


def _reason(figure: _HasWithdrawals, reason_id: int) -> ReasonCost | None:
    """The cost line of one reason in a figure's `withdrawals`, `None` when absent."""
    return next((c for c in figure.withdrawals if c.reason_id == reason_id), None)


def _cost(reason_id: int, amount: int | None, pending: str) -> ReasonCost:
    pending_by_unit = grams_by_unit(pending)
    return ReasonCost(
        reason_id, _NAMES[reason_id], amount, pending_by_unit, pending_by_unit != QuantityByUnit(())
    )


def _figures(
    *,
    today: date = TODAY,
    month: Month = MONTH,
    draws: list[DrawRow] | None = None,
    sales: list[SaleRecord] | None = None,
    payments: list[PaymentRecord] | None = None,
    expenses: list[ExpenseRecord] | None = None,
    purchases: list[PurchaseRecord] | None = None,
    earliest_entry_day: date | None = None,
) -> AnalysisFigures:
    return period_figures(
        today=today,
        month=month,
        draws=draws or [],
        sales=sales or [],
        payments=payments or [],
        expenses=expenses or [],
        purchases=purchases or [],
        earliest_entry_day=earliest_entry_day,
        reasons=REASONS,
    )


def _sold(
    *,
    day: date,
    variety_id: int,
    name: str,
    sale_id: int,
    line_total: int,
    quantity: str,
    costed: int | None,
    pending: str,
) -> DrawRow:
    return DrawRow(
        kind="sold",
        day=day,
        variety_id=variety_id,
        variety_name=name,
        sale_id=sale_id,
        line_total=line_total,
        quantity=Quantity.of(quantity),
        costed=costed,
        pending=Quantity.of(pending),
    )


def _gifted(
    *,
    day: date,
    variety_id: int,
    name: str,
    sale_id: int,
    quantity: str,
    costed: int | None,
    pending: str,
) -> DrawRow:
    return DrawRow(
        kind="gifted",
        day=day,
        variety_id=variety_id,
        variety_name=name,
        sale_id=sale_id,
        line_total=0,
        quantity=Quantity.of(quantity),
        costed=costed,
        pending=Quantity.of(pending),
    )


def _shortfall(*, day: date, costed: int | None, pending: str) -> DrawRow:
    return DrawRow(
        kind="shortfall",
        day=day,
        variety_id=1,
        variety_name=None,
        sale_id=None,
        line_total=None,
        quantity=Quantity.of("2"),
        costed=costed,
        pending=Quantity.of(pending),
    )


def _withdrawal(
    *,
    kind: Literal["promotion", "own_use"],
    day: date,
    quantity: str,
    costed: int | None,
    pending: str,
) -> DrawRow:
    return DrawRow(
        kind="withdrawal",
        reason_id=MARKETING if kind == "promotion" else OWN_USE,
        day=day,
        variety_id=1,
        variety_name=None,
        sale_id=None,
        line_total=None,
        quantity=Quantity.of(quantity),
        costed=costed,
        pending=Quantity.of(pending),
    )


def _scan(
    draws: list[DrawRow],
    sales: list[SaleRecord] | None = None,
    earliest_entry_day: date | None = None,
) -> tuple[Buckets, date | None]:
    return scan(
        draws=draws,
        sales=sales or [],
        payments=[],
        expenses=[],
        purchases=[],
        earliest_entry_day=earliest_entry_day,
        reasons=REASONS,
        units=ALL_GRAM,
    )


# --- DrawRow is an enforcement artefact: its own __post_init__ must reject a draw
# that mixes a shortfall's shape with a sale line's fields. ---


def _shortfall_with(
    *, variety_id: int = 1, variety_name: str | None = None, sale_id: int | None = None
) -> DrawRow:
    return DrawRow(
        kind="shortfall",
        day=TODAY,
        variety_id=variety_id,
        variety_name=variety_name,
        sale_id=sale_id,
        line_total=None,
        quantity=Quantity.of("2"),
        costed=1000,
        pending=Quantity.of("0"),
    )


def test_a_shortfall_draw_carries_its_variety() -> None:
    assert _shortfall_with(variety_id=4).variety_id == 4


def test_a_shortfall_draw_with_a_sale_or_a_variety_name_is_rejected() -> None:
    with pytest.raises(ValueError, match="carries no sale or variety name"):
        _shortfall_with(sale_id=1)
    with pytest.raises(ValueError, match="carries no sale or variety name"):
        _shortfall_with(variety_name="V")


def test_a_withdrawal_draw_with_a_sale_or_a_line_total_is_rejected() -> None:
    for sale_id, line_total in ((1, None), (None, 1_000)):
        with pytest.raises(ValueError, match="no sale or variety name|no line total"):
            DrawRow(
                kind="withdrawal",
                reason_id=MARKETING,
                day=TODAY,
                variety_id=1,
                variety_name=None,
                sale_id=sale_id,
                line_total=line_total,
                quantity=Quantity.of("2"),
                costed=1000,
                pending=Quantity.of("0"),
            )


def test_a_sale_line_draw_with_no_sale_is_rejected() -> None:
    with pytest.raises(ValueError, match="carries its sale and line total"):
        DrawRow(
            kind="sold",
            day=TODAY,
            variety_id=1,
            variety_name="V",
            sale_id=None,
            line_total=1000,
            quantity=Quantity.of("2"),
            costed=1000,
            pending=Quantity.of("0"),
        )


# --- Margin matrix (docs/product/analysis.md: Matriz de Margin) ---


def test_a_variety_only_gifted_has_a_negative_margin_and_no_percentage() -> None:
    draws = [
        _gifted(
            day=TODAY,
            variety_id=1,
            name="Flor Gift",
            sale_id=1,
            quantity="5",
            costed=2000,
            pending="0",
        )
    ]
    figures = _figures(
        draws=draws, sales=[sale_record(1, TODAY, total=0)], earliest_entry_day=TODAY
    )

    [row] = figures.month.varieties
    assert row.sales_without_shipping == 0
    assert row.margin.amount == -2000
    assert row.margin.percent is None
    assert row.share_percent is None  # the month's sales without shipping are $0


def _units_month(units: dict[int, Unit], draws: list[DrawRow]) -> AnalysisFigures:
    """A month over an explicit Unit map (never `ALL_GRAM`, which would pass any Unit check)."""
    sales = [sale_record(draw.sale_id or 0, TODAY, total=draw.line_total or 0) for draw in draws]
    return period_figures(
        today=TODAY,
        month=MONTH,
        draws=draws,
        sales=sales,
        payments=[],
        expenses=[],
        purchases=[],
        earliest_entry_day=TODAY,
        units=units,
    )


def _pending_sale(variety_id: int, name: str, pending: str) -> DrawRow:
    return _sold(
        day=TODAY,
        variety_id=variety_id,
        name=name,
        sale_id=variety_id,
        line_total=10_000,
        quantity="10",
        costed=1_000,
        pending=pending,
    )


def test_a_gram_and_a_liter_product_keep_their_own_pending_and_unit_in_the_average_margin() -> None:
    draws = [_pending_sale(1, "Flor", "4"), _pending_sale(2, "Aceite", "3")]

    figures = _units_month({1: Unit.GRAM, 2: Unit.LITER}, draws)

    rows = {row.variety_id: row for row in figures.month.varieties}
    assert (rows[1].cost.unit, rows[1].margin.unit) == (Unit.GRAM, Unit.GRAM)
    assert (rows[2].cost.unit, rows[2].margin.unit) == (Unit.LITER, Unit.LITER)
    assert figures.month.average_margin.pending_quantity_by_unit == QuantityByUnit(
        [
            (Unit.GRAM, rows[1].margin.pending_quantity),
            (Unit.LITER, rows[2].margin.pending_quantity),
        ]
    )
    assert dict(figures.month.average_margin.pending_quantity_by_unit.items()) == {
        Unit.GRAM: Quantity.of("4"),
        Unit.LITER: Quantity.of("3"),
    }


def test_two_gram_products_fold_into_one_gram_entry_of_the_average_margin() -> None:
    draws = [_pending_sale(1, "Flor", "4"), _pending_sale(2, "Rama", "3")]

    figures = _units_month({1: Unit.GRAM, 2: Unit.GRAM}, draws)

    assert list(figures.month.average_margin.pending_quantity_by_unit.items()) == [
        (Unit.GRAM, Quantity.of("7"))
    ]


def test_a_product_with_nothing_pending_adds_no_entry_to_the_average_margin() -> None:
    draws = [_pending_sale(1, "Flor", "0"), _pending_sale(2, "Aceite", "3")]

    figures = _units_month({1: Unit.GRAM, 2: Unit.LITER}, draws)

    assert list(figures.month.average_margin.pending_quantity_by_unit.items()) == [
        (Unit.LITER, Quantity.of("3"))
    ]


def test_a_product_with_a_sale_line_and_no_unit_is_a_broken_read_not_a_default() -> None:
    draws = [_pending_sale(1, "Flor", "4"), _pending_sale(2, "Aceite", "3")]

    with pytest.raises(KeyError):
        _units_month({1: Unit.GRAM}, draws)


def test_a_mix_of_sold_and_gifted_sums_within_the_variety() -> None:
    draws = [
        _sold(
            day=TODAY,
            variety_id=1,
            name="Flor",
            sale_id=1,
            line_total=10_000,
            quantity="10",
            costed=3_000,
            pending="0",
        ),
        _gifted(
            day=TODAY, variety_id=1, name="Flor", sale_id=2, quantity="2", costed=600, pending="0"
        ),
    ]
    sales = [sale_record(1, TODAY, total=10_000), sale_record(2, TODAY, total=0)]
    figures = _figures(draws=draws, sales=sales, earliest_entry_day=TODAY)

    [row] = figures.month.varieties
    assert row.quantity_sold == Quantity.of("10")
    assert row.quantity_gifted == Quantity.of("2")
    assert row.cost.costed == 3_600
    assert row.margin.amount == 10_000 - 3_600


def test_pending_grams_are_marked_sorted_by_the_shown_figure() -> None:
    # 10 g sold for $10.000, 6 g costed $3.000, 4 g pending: $3.000 "y 4 g", 50%.
    pending_line = _sold(
        day=TODAY,
        variety_id=1,
        name="Pending",
        sale_id=1,
        line_total=10_000,
        quantity="10",
        costed=3_000,
        pending="4",
    )
    clean_line = _sold(
        day=TODAY,
        variety_id=2,
        name="Clean",
        sale_id=2,
        line_total=5_000,
        quantity="5",
        costed=1_000,
        pending="0",
    )
    sales = [sale_record(1, TODAY, total=10_000), sale_record(2, TODAY, total=5_000)]
    figures = _figures(draws=[pending_line, clean_line], sales=sales, earliest_entry_day=TODAY)

    pending_row = next(v for v in figures.month.varieties if v.name == "Pending")
    assert pending_row.margin.amount == 3_000
    assert pending_row.margin.percent == 50
    assert pending_row.margin.pending_quantity == Quantity.of("4")

    # Clean's margin ($4.000) beats Pending's ($3.000): sorted by the shown figure.
    assert [v.name for v in figures.month.varieties] == ["Clean", "Pending"]


def test_a_negative_adjustment_is_kept_out_of_the_variety_table_and_counted_as_shortfall() -> None:
    sold = _sold(
        day=TODAY,
        variety_id=1,
        name="Flor",
        sale_id=1,
        line_total=10_000,
        quantity="10",
        costed=3_000,
        pending="0",
    )
    shortfall = _shortfall(day=TODAY, costed=1_000, pending="0")
    figures = _figures(
        draws=[sold, shortfall],
        sales=[sale_record(1, TODAY, total=10_000)],
        earliest_entry_day=TODAY,
    )

    assert len(figures.month.varieties) == 1
    assert figures.month.shortfall is not None
    assert figures.month.shortfall.amount == 1_000


def test_a_month_with_only_gifts_has_no_share_and_no_average_percentage() -> None:
    draws = [
        _gifted(
            day=TODAY, variety_id=1, name="Flor", sale_id=1, quantity="5", costed=2_000, pending="0"
        )
    ]
    figures = _figures(
        draws=draws, sales=[sale_record(1, TODAY, total=0)], earliest_entry_day=TODAY
    )

    assert figures.month.average_margin.percent is None
    assert figures.month.varieties[0].share_percent is None


# --- Identity (docs/product/analysis.md: Un solo cálculo (criterio 2)) ---


def test_variety_sales_without_shipping_plus_shipping_equal_the_month_s_sales() -> None:
    draws = [
        _sold(
            day=TODAY,
            variety_id=1,
            name="A",
            sale_id=1,
            line_total=8_000,
            quantity="8",
            costed=2_000,
            pending="0",
        ),
    ]
    sales = [sale_record(1, TODAY, total=9_500, shipping=1_500)]
    figures = _figures(draws=draws, sales=sales, earliest_entry_day=TODAY)

    total_variety_sales = sum(v.sales_without_shipping for v in figures.month.varieties)
    assert total_variety_sales + 1_500 == figures.month.sales


# --- Profit's pending N (docs/product/analysis.md: Costo honesto (criterio 3)) ---


def test_profit_s_pending_n_counts_sold_gifted_and_shortfall_grams_in_its_own_week() -> None:
    sold = _sold(
        day=TODAY,
        variety_id=1,
        name="Flor",
        sale_id=1,
        line_total=4_000,
        quantity="4",
        costed=None,
        pending="4",
    )
    shortfall = _shortfall(day=TODAY, costed=None, pending="2")
    figures = _figures(
        draws=[sold, shortfall],
        sales=[sale_record(1, TODAY, total=4_000)],
        earliest_entry_day=TODAY,
    )

    [week] = [w for w in figures.weeks if w.first_day <= TODAY <= w.last_day]
    assert week.profit.pending_quantity_by_unit == grams_by_unit("6")
    assert figures.month.shortfall is not None
    assert figures.month.shortfall.pending_quantity_by_unit == grams_by_unit("2")


# --- Best and ties (docs/product/analysis.md: Best week y Best weekday) ---


def test_best_week_is_by_sales_not_profit() -> None:
    week1_day = date(2026, 9, 21)  # Monday, two weeks before TODAY's week
    week2_day = date(2026, 9, 28)  # Monday, the week before TODAY's week
    sales = [
        sale_record(1, week1_day, total=5_000),
        sale_record(2, week2_day, total=9_000),
    ]
    figures = _figures(sales=sales, earliest_entry_day=week1_day)

    best = [w for w in figures.weeks if w.best]
    assert len(best) == 1
    assert best[0].sales == 9_000


def test_a_week_tie_goes_to_the_most_recent() -> None:
    week1_day = date(2026, 9, 21)
    week2_day = date(2026, 9, 28)
    sales = [sale_record(1, week1_day, total=5_000), sale_record(2, week2_day, total=5_000)]
    figures = _figures(sales=sales, earliest_entry_day=week1_day)

    best = [w for w in figures.weeks if w.best]
    assert len(best) == 1
    assert best[0].first_day == date(2026, 9, 28)


def test_all_zero_weeks_mark_none_best() -> None:
    figures = _figures(earliest_entry_day=date(2026, 8, 1))

    assert not any(w.best for w in figures.weeks)


def test_a_weekday_tie_goes_to_the_earlier_day() -> None:
    monday = date(2026, 9, 28)
    wednesday = date(2026, 9, 30)
    sales = [sale_record(1, monday, total=3_000), sale_record(2, wednesday, total=3_000)]
    figures = _figures(sales=sales, earliest_entry_day=monday)

    best = [w for w in figures.weekdays if w.best]
    assert len(best) == 1
    assert best[0].weekday == 1  # Monday


def test_all_zero_weekdays_mark_none_best() -> None:
    figures = _figures(earliest_entry_day=date(2026, 8, 1))

    assert not any(w.best for w in figures.weekdays)


# --- Sparse and empty history (docs/product/analysis.md: Historia escasa) ---


def test_no_week_or_month_appears_before_the_first_record() -> None:
    first_record = date(2026, 9, 25)  # inside the current week/month
    figures = _figures(earliest_entry_day=first_record)

    assert all(w.last_day >= first_record for w in figures.weeks)
    assert all(m.last_day >= first_record for m in figures.months)


def test_a_week_with_no_activity_inside_the_history_shows_zero() -> None:
    first_record = date(2026, 8, 1)
    figures = _figures(earliest_entry_day=first_record)

    assert len(figures.weeks) > 0
    assert all(w.sales == 0 and w.expenses == 0 and w.cash == 0 for w in figures.weeks)


def test_a_business_with_no_records_answers_the_empty_shape() -> None:
    figures = _figures(earliest_entry_day=None)

    assert figures.first_record is None
    assert figures.weeks == ()
    assert figures.months == ()
    assert figures.since_first_record is None
    assert figures.month.varieties == ()
    assert all(w.sales == 0 for w in figures.weekdays)


# --- Time guard (docs/product/analysis.md: Velocidad) ---


# --- totals_between (ADR-0013 amendment GH-70: Inicio's panel reads this seam,
# never a second sum of its own) ---


def test_totals_between_splits_sold_and_gifted_grams_and_counts_sales() -> None:
    sold = _sold(
        day=TODAY,
        variety_id=1,
        name="Flor",
        sale_id=1,
        line_total=10_000,
        quantity="10",
        costed=3_000,
        pending="0",
    )
    gifted = _gifted(
        day=TODAY, variety_id=2, name="Regalo", sale_id=2, quantity="2", costed=600, pending="0"
    )
    sales = [sale_record(1, TODAY, total=10_000), sale_record(2, TODAY, total=0)]
    buckets, _ = scan(
        draws=[sold, gifted],
        sales=sales,
        payments=[],
        expenses=[],
        purchases=[],
        earliest_entry_day=TODAY,
        units=ALL_GRAM,
    )

    totals = totals_between(buckets, TODAY, TODAY, ALL_GRAM)

    assert totals.sales == 10_000
    assert totals.sales_count == 2
    assert totals.quantity_sold == Quantity.of("10")
    assert totals.quantity_gifted_all_units == Quantity.of("2")
    assert totals.cost_of_goods_row.amount == 3_600
    assert totals.shortfall is None
    assert totals.profit.amount == 10_000 - 3_600


def test_totals_between_excludes_a_day_outside_the_window() -> None:
    """The enforcement artefact: a sale dated the day before the window must not leak
    into it — proof the window edge, not just "every day scanned", is honoured."""
    outside = TODAY - timedelta(days=1)
    sale = sale_record(1, outside, total=5_000)
    buckets, _ = scan(
        draws=[],
        sales=[sale],
        payments=[],
        expenses=[],
        purchases=[],
        earliest_entry_day=outside,
        units=ALL_GRAM,
    )

    totals = totals_between(buckets, TODAY, TODAY, ALL_GRAM)

    assert totals.sales == 0
    assert totals.sales_count == 0


def test_totals_between_answers_shortfall_none_with_no_negative_adjustment() -> None:
    sold = _sold(
        day=TODAY,
        variety_id=1,
        name="Flor",
        sale_id=1,
        line_total=5_000,
        quantity="5",
        costed=1_000,
        pending="0",
    )
    buckets, _ = scan(
        draws=[sold],
        sales=[sale_record(1, TODAY, total=5_000)],
        payments=[],
        expenses=[],
        purchases=[],
        earliest_entry_day=TODAY,
        units=ALL_GRAM,
    )

    totals = totals_between(buckets, TODAY, TODAY, ALL_GRAM)

    assert totals.shortfall is None


def test_totals_between_carries_the_shortfall_s_own_amount_and_pending_grams() -> None:
    shortfall = _shortfall(day=TODAY, costed=1_000, pending="2")
    buckets, _ = scan(
        draws=[shortfall],
        sales=[],
        payments=[],
        expenses=[],
        purchases=[],
        earliest_entry_day=TODAY,
        units=ALL_GRAM,
    )

    totals = totals_between(buckets, TODAY, TODAY, ALL_GRAM)

    assert totals.shortfall is not None
    assert totals.shortfall.amount == 1_000
    assert totals.shortfall.pending_quantity_by_unit == grams_by_unit("2")


def test_the_domain_time_guard_runs_a_year_of_history_in_under_a_second() -> None:
    draws: list[DrawRow] = []
    sales: list[SaleRecord] = []
    for i in range(300):
        day = TODAY - timedelta(days=i % 400)
        variety_id = i % 30
        draws.append(
            _sold(
                day=day,
                variety_id=variety_id,
                name=f"Variedad {variety_id}",
                sale_id=i,
                line_total=1_000,
                quantity="1",
                costed=800,
                pending="0",
            )
        )
        sales.append(sale_record(i, day, total=1_000))
    for i in range(100):
        day = TODAY - timedelta(days=i % 400)
        draws.append(_shortfall(day=day, costed=10, pending="0"))
    payments = [
        PaymentRecord(day=TODAY - timedelta(days=i % 400), amount=500, payment_method_id=1)
        for i in range(100)
    ]
    expenses = [
        ExpenseRecord(
            day=TODAY - timedelta(days=i % 400),
            amount=50,
            category_id=i % 5,
            name=f"Categoria {i % 5}",
            name_key=f"categoria {i % 5}",
        )
        for i in range(100)
    ]
    purchases = [
        PurchaseRecord(day=TODAY - timedelta(days=i % 400), total_cost=1_000) for i in range(100)
    ]

    # CPU time, not wall time: the budget is about the work done, and a busy machine
    # stretches the wall clock without making the code slower.
    started = time.process_time()
    figures = _figures(
        draws=draws,
        sales=sales,
        payments=payments,
        expenses=expenses,
        purchases=purchases,
        earliest_entry_day=TODAY - timedelta(days=399),
    )
    elapsed = time.process_time() - started

    assert elapsed < 1.0, elapsed
    assert len(figures.month.varieties) > 0
    assert figures.since_first_record is not None


# --- Stock withdrawals: Promoción and Consumo propio (ADR-0031) ---

YESTERDAY = TODAY - timedelta(days=1)


def test_a_promotion_and_an_own_use_each_lower_profit_by_their_costed_amount_on_their_date() -> (
    None
):
    sold = _sold(
        day=TODAY,
        variety_id=1,
        name="Flor",
        sale_id=1,
        line_total=10_000,
        quantity="10",
        costed=3_000,
        pending="0",
    )
    promotion = _withdrawal(kind="promotion", day=YESTERDAY, quantity="2", costed=600, pending="0")
    own_use = _withdrawal(kind="own_use", day=TODAY, quantity="1", costed=300, pending="0")
    buckets, _ = _scan([sold, promotion, own_use], [sale_record(1, TODAY, total=10_000)], TODAY)

    on_yesterday = totals_between(buckets, YESTERDAY, YESTERDAY, ALL_GRAM)
    on_today = totals_between(buckets, TODAY, TODAY, ALL_GRAM)

    assert on_yesterday.profit.amount == -600
    assert _reason(on_yesterday, MARKETING) == _cost(MARKETING, 600, "0")
    assert _reason(on_yesterday, OWN_USE) is None
    assert on_today.profit.amount == 10_000 - 3_000 - 300
    assert _reason(on_today, OWN_USE) == _cost(OWN_USE, 300, "0")
    assert _reason(on_today, MARKETING) is None


def test_a_withdrawal_leaves_cost_of_goods_shortfall_sales_and_grams_sold_untouched() -> None:
    sold = _sold(
        day=TODAY,
        variety_id=1,
        name="Flor",
        sale_id=1,
        line_total=10_000,
        quantity="10",
        costed=3_000,
        pending="0",
    )
    sales = [sale_record(1, TODAY, total=10_000)]
    without, _ = _scan([sold], sales, TODAY)
    withdrawals = [
        _withdrawal(kind="promotion", day=TODAY, quantity="2", costed=600, pending="1"),
        _withdrawal(kind="own_use", day=TODAY, quantity="3", costed=None, pending="3"),
    ]
    with_them, _ = _scan([sold, *withdrawals], sales, TODAY)

    before = totals_between(without, TODAY, TODAY, ALL_GRAM)
    after = totals_between(with_them, TODAY, TODAY, ALL_GRAM)

    assert after.cost_of_goods_row == before.cost_of_goods_row
    assert after.shortfall is None
    assert after.sales == before.sales
    assert after.sales_count == before.sales_count
    assert after.quantity_sold == before.quantity_sold
    assert after.quantity_gifted_all_units == before.quantity_gifted_all_units
    assert with_them.variety_day_totals == without.variety_day_totals
    assert with_them.day_totals == without.day_totals
    assert with_them.sales_by_day == without.sales_by_day
    assert with_them.weekday_sales == without.weekday_sales
    assert with_them.weekday_counts == without.weekday_counts


def test_a_withdrawal_never_enters_the_month_s_variety_table_or_shortfall() -> None:
    sold = _sold(
        day=TODAY,
        variety_id=1,
        name="Flor",
        sale_id=1,
        line_total=10_000,
        quantity="10",
        costed=3_000,
        pending="0",
    )
    promotion = _withdrawal(kind="promotion", day=TODAY, quantity="2", costed=600, pending="0")
    figures = _figures(
        draws=[sold, promotion],
        sales=[sale_record(1, TODAY, total=10_000)],
        earliest_entry_day=TODAY,
    )

    [row] = figures.month.varieties
    assert row.quantity_sold == Quantity.of("10")
    assert row.margin.amount == 7_000
    assert figures.month.shortfall is None
    assert figures.month.average_margin.amount == 7_000


def test_a_pending_only_withdrawal_gives_profit_a_pending_count_and_cost_of_goods_none() -> None:
    promotion = _withdrawal(kind="promotion", day=TODAY, quantity="4", costed=None, pending="4")
    buckets, _ = _scan([promotion], earliest_entry_day=TODAY)

    totals = totals_between(buckets, TODAY, TODAY, ALL_GRAM)

    assert totals.profit == AmountWithPending(0, grams_by_unit("4"))
    assert _reason(totals, MARKETING) == _cost(MARKETING, None, "4")
    assert totals.cost_of_goods_row == RowCost(0, grams_by_unit("0"), False)


def test_each_reason_counts_only_its_own_pending_grams_and_profit_adds_every_one() -> None:
    sold = _sold(
        day=TODAY,
        variety_id=1,
        name="Flor",
        sale_id=1,
        line_total=1_000,
        quantity="1",
        costed=None,
        pending="1",
    )
    promotion = _withdrawal(kind="promotion", day=TODAY, quantity="4", costed=None, pending="4")
    own_use = _withdrawal(kind="own_use", day=TODAY, quantity="2", costed=None, pending="2")
    buckets, _ = _scan([sold, promotion, own_use], [sale_record(1, TODAY, total=1_000)], TODAY)

    totals = totals_between(buckets, TODAY, TODAY, ALL_GRAM)

    assert _reason(totals, MARKETING) == _cost(MARKETING, None, "4")
    assert _reason(totals, OWN_USE) == _cost(OWN_USE, None, "2")
    assert totals.profit.pending_quantity_by_unit == grams_by_unit("7")


def test_a_withdrawal_dated_before_every_other_record_moves_the_first_record() -> None:
    earlier = TODAY - timedelta(days=20)
    sold = _sold(
        day=TODAY,
        variety_id=1,
        name="Flor",
        sale_id=1,
        line_total=1_000,
        quantity="1",
        costed=100,
        pending="0",
    )
    withdrawal = _withdrawal(kind="own_use", day=earlier, quantity="1", costed=100, pending="0")

    _, first_record = _scan([sold, withdrawal], [sale_record(1, TODAY, total=1_000)], TODAY)

    assert first_record == earlier


def test_a_window_with_no_withdrawal_of_a_reason_answers_none_for_it() -> None:
    promotion = _withdrawal(kind="promotion", day=YESTERDAY, quantity="1", costed=100, pending="0")
    buckets, _ = _scan([promotion], earliest_entry_day=YESTERDAY)

    totals = totals_between(buckets, TODAY, TODAY, ALL_GRAM)

    assert _reason(totals, MARKETING) is None
    assert _reason(totals, OWN_USE) is None


def test_a_withdrawal_draw_with_a_variety_name_is_rejected() -> None:
    with pytest.raises(ValueError, match="no sale or variety name"):
        DrawRow(
            kind="withdrawal",
            reason_id=OWN_USE,
            day=TODAY,
            variety_id=1,
            variety_name="V",
            sale_id=None,
            line_total=None,
            quantity=Quantity.of("2"),
            costed=1000,
            pending=Quantity.of("0"),
        )


# --- Windows: the two withdrawal lines in the month, weeks, months and since-first-record ---


def test_the_month_header_shows_each_reason_only_when_present_with_its_own_pending_grams() -> None:
    promotion = _withdrawal(kind="promotion", day=TODAY, quantity="2", costed=600, pending="1")
    figures = _figures(draws=[promotion], earliest_entry_day=TODAY)

    assert _reason(figures.month, MARKETING) == _cost(MARKETING, 600, "1")
    assert _reason(figures.month, OWN_USE) is None


def test_a_week_and_a_month_row_carry_the_lines_and_profit_equals_totals_between() -> None:
    promotion = _withdrawal(kind="promotion", day=TODAY, quantity="2", costed=600, pending="0")
    own_use = _withdrawal(kind="own_use", day=TODAY, quantity="3", costed=None, pending="3")
    figures = _figures(draws=[promotion, own_use], earliest_entry_day=TODAY)
    buckets, _ = _scan([promotion, own_use], earliest_entry_day=TODAY)

    [week] = [w for w in figures.weeks if w.first_day <= TODAY <= w.last_day]
    [month_row] = [m for m in figures.months if m.month == MONTH]
    week_totals = totals_between(buckets, week.first_day, week.last_day, ALL_GRAM)
    month_totals = totals_between(buckets, month_row.first_day, month_row.last_day, ALL_GRAM)

    assert _reason(week, MARKETING) == _cost(MARKETING, 600, "0")
    assert _reason(week, OWN_USE) == _cost(OWN_USE, None, "3")
    assert week.profit == week_totals.profit == AmountWithPending(-600, grams_by_unit("3"))
    assert month_row.withdrawals == week.withdrawals
    assert month_row.profit == month_totals.profit


def test_since_the_first_record_carries_both_lines() -> None:
    earlier = TODAY - timedelta(days=40)
    promotion = _withdrawal(kind="promotion", day=earlier, quantity="1", costed=100, pending="0")
    own_use = _withdrawal(kind="own_use", day=TODAY, quantity="1", costed=300, pending="0")
    # The stock entry is dated after the withdrawal: only the withdrawal can start the
    # history at `earlier`.
    figures = _figures(draws=[promotion, own_use], earliest_entry_day=TODAY)

    assert figures.first_record == earlier
    assert figures.since_first_record is not None
    assert _reason(figures.since_first_record, MARKETING) == _cost(MARKETING, 100, "0")
    assert _reason(figures.since_first_record, OWN_USE) == _cost(OWN_USE, 300, "0")
    assert figures.since_first_record.profit == AmountWithPending(-400, grams_by_unit("0"))


def test_a_withdrawal_as_the_only_record_starts_the_history_with_zero_sales() -> None:
    promotion = _withdrawal(kind="promotion", day=YESTERDAY, quantity="2", costed=600, pending="0")
    figures = _figures(draws=[promotion])

    assert figures.first_record == YESTERDAY
    assert figures.since_first_record is not None
    assert figures.since_first_record.sales == 0
    assert figures.since_first_record.profit == AmountWithPending(-600, grams_by_unit("0"))
    assert figures.weeks[0].first_day <= YESTERDAY <= figures.weeks[0].last_day
    assert figures.months[0].month == Month.containing(YESTERDAY)
    assert figures.weeks[-1].profit == AmountWithPending(-600, grams_by_unit("0"))


def test_a_withdrawal_moves_no_variety_row_share_average_margin_best_week_or_weekday() -> None:
    sold = _sold(
        day=TODAY,
        variety_id=1,
        name="Flor",
        sale_id=1,
        line_total=1_000,
        quantity="1",
        costed=400,
        pending="0",
    )
    promotion = _withdrawal(kind="promotion", day=TODAY, quantity="5", costed=900, pending="0")
    sales = [sale_record(1, TODAY, total=1_000)]
    alone = _figures(draws=[sold], sales=sales, earliest_entry_day=TODAY)
    with_withdrawal = _figures(draws=[sold, promotion], sales=sales, earliest_entry_day=TODAY)

    assert with_withdrawal.month.varieties == alone.month.varieties
    assert with_withdrawal.month.average_margin == alone.month.average_margin
    assert with_withdrawal.month.quantity_sold == alone.month.quantity_sold
    assert with_withdrawal.month.quantity_gifted == alone.month.quantity_gifted
    assert with_withdrawal.weekdays == alone.weekdays
    assert [w.best for w in with_withdrawal.weeks] == [w.best for w in alone.weeks]
    assert [w.quantity for w in with_withdrawal.weeks] == [w.quantity for w in alone.weeks]


def test_a_week_with_7_g_sold_2_g_promoted_and_1_g_own_use_pending_reads_exactly_so() -> None:
    sold = _sold(
        day=TODAY,
        variety_id=1,
        name="Flor",
        sale_id=1,
        line_total=7_000,
        quantity="7",
        costed=None,
        pending="7",
    )
    promotion = _withdrawal(kind="promotion", day=TODAY, quantity="2", costed=None, pending="2")
    own_use = _withdrawal(kind="own_use", day=TODAY, quantity="1", costed=None, pending="1")
    figures = _figures(
        draws=[sold, promotion, own_use],
        sales=[sale_record(1, TODAY, total=7_000)],
        earliest_entry_day=TODAY,
    )

    [week] = [w for w in figures.weeks if w.first_day <= TODAY <= w.last_day]
    assert _reason(week, MARKETING) == _cost(MARKETING, None, "2")
    assert _reason(week, OWN_USE) == _cost(OWN_USE, None, "1")
    assert week.profit.pending_quantity_by_unit == grams_by_unit("10")


# --- One cost line per reason, in list order (the `withdrawals` seam) ---


def _filed(reason_id: int, quantity: str, costed: int | None, pending: str) -> DrawRow:
    return DrawRow(
        kind="withdrawal",
        reason_id=reason_id,
        day=TODAY,
        variety_id=1,
        variety_name=None,
        sale_id=None,
        line_total=None,
        quantity=Quantity.of(quantity),
        costed=costed,
        pending=Quantity.of(pending),
    )


def test_withdrawals_answer_the_reasons_in_list_order_renamed_and_without_empty_ones() -> None:
    # Three reasons: Own use first (reordered), Marketing renamed in the database to
    # "Ads", and a third with no withdrawal in the window.
    reasons = [
        ReasonRecord(OWN_USE, "Own use", 0),
        ReasonRecord(MARKETING, "Ads", 1),
        ReasonRecord(3, "Samples", 2),
    ]
    draws = [
        _filed(MARKETING, "2", 600, "0"),
        _filed(OWN_USE, "3", None, "3"),
        _filed(MARKETING, "1", 100, "0"),
    ]
    buckets, _ = scan(draws, [], [], [], [], TODAY, reasons, units=ALL_GRAM)

    assert buckets.withdrawals(TODAY, TODAY, ALL_GRAM) == (
        ReasonCost(OWN_USE, "Own use", None, grams_by_unit("3"), True),
        ReasonCost(MARKETING, "Ads", 700, grams_by_unit("0"), False),
    )
    assert buckets.withdrawals(YESTERDAY, YESTERDAY, ALL_GRAM) == ()
    assert buckets.profit(TODAY, TODAY, ALL_GRAM) == AmountWithPending(-700, grams_by_unit("3"))


def test_a_withdrawal_under_a_reason_missing_from_the_list_is_refused_not_dropped() -> None:
    buckets, _ = scan([_filed(9, "1", 100, "0")], [], [], [], [], TODAY, REASONS, units=ALL_GRAM)

    with pytest.raises(ValueError, match="unknown reason"):
        buckets.withdrawals(TODAY, TODAY, ALL_GRAM)


def test_a_withdrawal_draw_needs_a_reason_and_no_other_draw_has_one() -> None:
    with pytest.raises(ValueError, match="carries its reason"):
        DrawRow(
            kind="withdrawal",
            day=TODAY,
            variety_id=1,
            variety_name=None,
            sale_id=None,
            line_total=None,
            quantity=Quantity.of("1"),
            costed=100,
            pending=Quantity.of("0"),
        )
    with pytest.raises(ValueError, match="carries its reason"):
        DrawRow(
            kind="shortfall",
            reason_id=MARKETING,
            day=TODAY,
            variety_id=1,
            variety_name=None,
            sale_id=None,
            line_total=None,
            quantity=Quantity.of("1"),
            costed=100,
            pending=Quantity.of("0"),
        )


# --- Analysis's weeks, months and month header carry Home's period figures: Average
# sale, quantity sold and gifted, Purchases and the header's Cash, all read from the
# window's `totals_between` (GH-878). ---


def _week_and_month_row(figures: AnalysisFigures) -> tuple[WeekFigures, MonthRowFigures]:
    [week] = [w for w in figures.weeks if w.first_day <= TODAY <= w.last_day]
    [month_row] = [m for m in figures.months if m.month == MONTH]
    return week, month_row


def test_average_sale_is_absent_with_no_sales_and_rounds_half_up_otherwise() -> None:
    empty = _figures(earliest_entry_day=TODAY)
    empty_week, empty_month_row = _week_and_month_row(empty)
    assert empty_week.average_sale is None
    assert empty_month_row.average_sale is None
    assert empty.month.average_sale is None

    sales = [
        sale_record(1, TODAY, total=1_000, shipping=0),
        sale_record(2, TODAY, total=1_501, shipping=100),
    ]
    figures = _figures(sales=sales)
    week, month_row = _week_and_month_row(figures)

    # 2501 / 2 = 1250.5, rounded half up
    assert week.average_sale == 1_251
    assert month_row.average_sale == 1_251
    assert figures.month.average_sale == 1_251


def test_average_sale_of_a_past_week_is_that_week_s_own() -> None:
    last_week = TODAY - timedelta(days=7)
    sales = [
        sale_record(1, last_week, total=900, shipping=0),
        sale_record(2, TODAY, total=300, shipping=0),
    ]
    figures = _figures(sales=sales)
    buckets, _ = _scan([], sales)

    for week in figures.weeks:
        totals = totals_between(buckets, week.first_day, week.last_day, ALL_GRAM)
        assert week.average_sale == average_sale(totals.sales, totals.sales_count)
        assert week.purchases == totals.purchases
        assert week.quantity_sold == totals.quantity_sold
        assert week.quantity_gifted == totals.quantity_gifted_all_units
    past = [w for w in figures.weeks if w.first_day <= last_week <= w.last_day][0]
    assert past.average_sale == 900
    assert figures.weeks[-1].average_sale == 300


def test_quantity_sold_and_gifted_are_counted_separately_and_zero_when_none() -> None:
    draws = [
        _sold(
            day=TODAY,
            variety_id=1,
            name="Tomato",
            sale_id=1,
            line_total=1_000,
            quantity="3",
            costed=300,
            pending="0",
        ),
        _gifted(
            day=TODAY, variety_id=1, name="Tomato", sale_id=2, quantity="2", costed=200, pending="0"
        ),
    ]
    figures = _figures(draws=draws, earliest_entry_day=TODAY)
    week, month_row = _week_and_month_row(figures)

    for row in (week, month_row):
        assert row.quantity_sold == Quantity.of("3")
        assert row.quantity_gifted == Quantity.of("2")
        assert row.quantity == row.quantity_sold + row.quantity_gifted

    empty_week, empty_month_row = _week_and_month_row(_figures(earliest_entry_day=TODAY))
    for row in (empty_week, empty_month_row):
        assert row.quantity_sold == Quantity.of("0")
        assert row.quantity_gifted == Quantity.of("0")


def test_purchases_are_a_real_zero_when_none_and_never_inside_expenses() -> None:
    empty_week, empty_month_row = _week_and_month_row(_figures(earliest_entry_day=TODAY))
    assert empty_week.purchases == 0
    assert empty_month_row.purchases == 0

    figures = _figures(
        purchases=[PurchaseRecord(day=TODAY, total_cost=700)],
        expenses=[ExpenseRecord(day=TODAY, amount=50, category_id=1, name="Gas", name_key="gas")],
        earliest_entry_day=TODAY,
    )
    week, month_row = _week_and_month_row(figures)
    assert week.purchases == month_row.purchases == 700
    assert week.expenses == month_row.expenses == 50
    assert figures.month.purchases == figures.month_expenses.purchases == 700


def test_the_month_header_cash_is_signed() -> None:
    figures = _figures(
        payments=[PaymentRecord(day=TODAY, amount=500, payment_method_id=1)],
        expenses=[ExpenseRecord(day=TODAY, amount=300, category_id=1, name="Gas", name_key="gas")],
        purchases=[PurchaseRecord(day=TODAY, total_cost=400)],
    )
    assert figures.month.cash == -200
    _, month_row = _week_and_month_row(figures)
    assert figures.month.cash == month_row.cash

    assert (
        _figures(payments=[PaymentRecord(day=TODAY, amount=500, payment_method_id=1)]).month.cash
        == 500
    )
    assert _figures().month.cash == 0


def test_a_past_month_header_reads_that_month_s_own_totals() -> None:
    september = Month.containing(date(2026, 9, 10))
    sales = [sale_record(1, date(2026, 9, 10), total=800, shipping=0)]
    purchases = [PurchaseRecord(day=date(2026, 9, 12), total_cost=250)]
    figures = _figures(month=september, sales=sales, purchases=purchases)
    buckets, _ = _scan([], sales)
    totals = totals_between(buckets, september.first_day, september.last_day, ALL_GRAM)

    assert figures.month.average_sale == totals.sales // totals.sales_count == 800
    assert figures.month.purchases == 250
    assert figures.month.cash == -250

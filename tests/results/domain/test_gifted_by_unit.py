"""The gifted quantity across Products, per Unit, with no infrastructure (ADR-0020,
ADR-0056): `Buckets.gifted_by_day` is the only accumulator and `gifted_by_unit` the only
place a gifted `QuantityByUnit` is built."""

from datetime import date, timedelta

import pytest

from app.results.domain.ledger import DrawRow
from app.results.domain.period_figures import (
    Buckets,
    analysis_window,
    gifted_all_units,
    gifted_by_unit,
    scan,
    totals_between,
)
from app.shared.calendar import Month
from app.shared.quantity import Quantity
from app.shared.unit import QuantityByUnit, Unit
from tests.results.factories import ALL_GRAM, period_figures, sale_record

TODAY = date(2026, 10, 4)
YESTERDAY = TODAY - timedelta(days=1)

SALT = 1  # sold by the gram
RIBBON = 2  # sold by the meter
EGGS = 3  # sold by the unit, archived


def _gift(day: date, product_id: int, quantity: str, sale_id: int = 1) -> DrawRow:
    return DrawRow(
        kind="gifted",
        day=day,
        variety_id=product_id,
        variety_name=f"Product {product_id}",
        sale_id=sale_id,
        line_total=0,
        quantity=Quantity.of(quantity),
        costed=0,
        pending=Quantity.of("0"),
    )


def _sold(day: date, product_id: int, quantity: str) -> DrawRow:
    return DrawRow(
        kind="sold",
        day=day,
        variety_id=product_id,
        variety_name=f"Product {product_id}",
        sale_id=9,
        line_total=1_000,
        quantity=Quantity.of(quantity),
        costed=0,
        pending=Quantity.of("0"),
    )


def _scan(draws: list[DrawRow]) -> Buckets:
    buckets, _ = scan(
        draws=draws,
        sales=[],
        payments=[],
        expenses=[],
        purchases=[],
        earliest_entry_day=YESTERDAY,
        units=ALL_GRAM,
    )
    return buckets


UNITS = {SALT: Unit.GRAM, RIBBON: Unit.METER, EGGS: Unit.UNIT}


def _items(figure: QuantityByUnit) -> list[tuple[Unit, Quantity]]:
    return list(figure.items())


def test_different_units_are_never_added() -> None:
    buckets = _scan([_gift(TODAY, SALT, "3.5"), _gift(TODAY, RIBBON, "2"), _gift(TODAY, EGGS, "4")])

    figure = gifted_by_unit(buckets, TODAY, TODAY, UNITS)

    assert _items(figure) == [
        (Unit.UNIT, Quantity.of("4.00")),
        (Unit.GRAM, Quantity.of("3.50")),
        (Unit.METER, Quantity.of("2.00")),
    ]


def test_two_products_in_the_same_unit_add_up() -> None:
    units = {SALT: Unit.GRAM, RIBBON: Unit.GRAM}
    buckets = _scan([_gift(TODAY, SALT, "1.5"), _gift(YESTERDAY, RIBBON, "2")])

    figure = gifted_by_unit(buckets, YESTERDAY, TODAY, units)

    assert _items(figure) == [(Unit.GRAM, Quantity.of("3.50"))]


def test_a_unit_whose_total_is_zero_is_dropped() -> None:
    buckets = _scan([_gift(TODAY, SALT, "0"), _gift(TODAY, EGGS, "2")])

    figure = gifted_by_unit(buckets, TODAY, TODAY, UNITS)

    assert _items(figure) == [(Unit.UNIT, Quantity.of("2.00"))]


def test_an_archived_products_gift_counts_in_the_unit_it_is_given() -> None:
    # The map handed in is the Product's current Unit, archived Products included.
    buckets = _scan([_gift(TODAY, EGGS, "6")])

    figure = gifted_by_unit(buckets, TODAY, TODAY, {EGGS: Unit.UNIT})

    assert _items(figure) == [(Unit.UNIT, Quantity.of("6.00"))]


def test_only_the_days_of_the_window_count() -> None:
    buckets = _scan([_gift(YESTERDAY, SALT, "1"), _gift(TODAY, SALT, "2")])

    assert _items(gifted_by_unit(buckets, TODAY, TODAY, UNITS)) == [
        (Unit.GRAM, Quantity.of("2.00"))
    ]


def test_an_empty_window_gives_an_empty_figure() -> None:
    buckets = _scan([_gift(TODAY, SALT, "2")])

    assert gifted_by_unit(buckets, YESTERDAY, YESTERDAY, UNITS) == QuantityByUnit(())
    assert gifted_by_unit(buckets, TODAY, YESTERDAY, UNITS) == QuantityByUnit(())
    assert gifted_by_unit(_scan([]), TODAY, TODAY, {}) == QuantityByUnit(())


def test_a_gifted_product_without_a_unit_is_a_broken_read() -> None:
    buckets = _scan([_gift(TODAY, SALT, "2")])

    with pytest.raises(KeyError):
        gifted_by_unit(buckets, TODAY, TODAY, {})


def test_a_sold_line_is_not_gifted() -> None:
    buckets = _scan([_sold(TODAY, SALT, "5")])

    assert gifted_by_unit(buckets, TODAY, TODAY, {}) == QuantityByUnit(())
    assert gifted_all_units(buckets, TODAY, TODAY) == Quantity.of("0")


def test_gifted_product_ids_lists_every_product_with_a_gift() -> None:
    buckets = _scan(
        [_gift(TODAY, SALT, "2"), _gift(YESTERDAY, EGGS, "1"), _sold(TODAY, RIBBON, "3")]
    )

    assert buckets.gifted_product_ids() == frozenset({SALT, EGGS})
    assert _scan([]).gifted_product_ids() == frozenset()


def test_gifted_all_units_sums_across_products() -> None:
    buckets = _scan([_gift(TODAY, SALT, "3.5"), _gift(YESTERDAY, EGGS, "2")])

    assert gifted_all_units(buckets, YESTERDAY, TODAY) == Quantity.of("5.5")
    assert gifted_all_units(buckets, TODAY, TODAY) == Quantity.of("3.5")


def test_a_gram_only_business_keeps_its_scalar_on_every_week_month_and_header() -> None:
    draws = [_gift(TODAY, SALT, "2", sale_id=2), _gift(YESTERDAY, SALT, "1.5", sale_id=3)]
    sales = [sale_record(2, TODAY, total=0), sale_record(3, YESTERDAY, total=0)]

    figures = period_figures(
        today=TODAY,
        month=Month.containing(TODAY),
        draws=draws,
        sales=sales,
        payments=[],
        expenses=[],
        purchases=[],
        earliest_entry_day=YESTERDAY,
    )

    assert figures.weeks[-1].quantity_gifted == Quantity.of("3.5")
    assert figures.months[-1].quantity_gifted == Quantity.of("3.5")
    assert figures.month.quantity_gifted == Quantity.of("3.5")


def test_the_month_header_reads_the_months_totals_not_the_rows() -> None:
    draws = [_gift(TODAY, SALT, "2", sale_id=2), _gift(TODAY, EGGS, "1", sale_id=3)]
    buckets = _scan(draws)
    month = Month.containing(TODAY)

    figures = period_figures(
        today=TODAY,
        month=month,
        draws=draws,
        sales=[],
        payments=[],
        expenses=[],
        purchases=[],
        earliest_entry_day=YESTERDAY,
    )

    assert (
        figures.month.quantity_gifted
        == totals_between(buckets, month.first_day, month.last_day).quantity_gifted_all_units
        == Quantity.of("3")
    )


def test_gifts_in_two_units_one_archived_reach_the_week_the_month_row_and_the_header() -> None:
    # SALT is sold by the gram and EGGS by the unit, from an Archived Product.
    draws = [
        _gift(TODAY, SALT, "2", sale_id=2),
        _gift(YESTERDAY, EGGS, "6", sale_id=3),
        _gift(TODAY, EGGS, "0", sale_id=4),
    ]
    sales = [sale_record(2, TODAY, total=0), sale_record(3, YESTERDAY, total=0)]
    month = Month.containing(TODAY)

    figures = period_figures(
        today=TODAY,
        month=month,
        draws=draws,
        sales=sales,
        payments=[],
        expenses=[],
        purchases=[],
        earliest_entry_day=YESTERDAY,
        units={SALT: Unit.GRAM, EGGS: Unit.UNIT},
    )

    expected = [(Unit.UNIT, Quantity.of("6.00")), (Unit.GRAM, Quantity.of("2.00"))]
    assert _items(figures.weeks[-1].quantity_gifted_by_unit) == expected
    assert _items(figures.months[-1].quantity_gifted_by_unit) == expected
    assert _items(figures.month.quantity_gifted_by_unit) == expected


def test_analysis_window_pairs_the_totals_with_the_gifts_per_unit() -> None:
    buckets = _scan([_gift(TODAY, SALT, "2"), _gift(TODAY, EGGS, "1")])

    window = analysis_window(buckets, TODAY, TODAY, UNITS)

    assert window.totals == totals_between(buckets, TODAY, TODAY)
    assert _items(window.quantity_gifted_by_unit) == [
        (Unit.UNIT, Quantity.of("1.00")),
        (Unit.GRAM, Quantity.of("2.00")),
    ]

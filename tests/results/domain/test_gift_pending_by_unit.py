"""The pending quantity of the Gifts across Products, per Unit, with no infrastructure
(ADR-0020, ADR-0056): `Buckets.gift_pending_by_day` is the only accumulator and
`Buckets.gift_pending_by_unit` the only place a Gift's pending `QuantityByUnit` is built;
`AnalysisGiftCost` pairs it with the `GiftCost` and refuses a disagreement."""

from datetime import date, timedelta

import pytest

from app.results.domain.figures import AnalysisGiftCost, GiftCost
from app.results.domain.ledger import DrawRow
from app.results.domain.period_figures import (
    Buckets,
    gifted_all_units,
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


def _gift(
    day: date,
    product_id: int,
    quantity: str,
    sale_id: int = 1,
    *,
    costed: int | None = 0,
    pending: str = "0",
) -> DrawRow:
    return DrawRow(
        kind="gifted",
        day=day,
        variety_id=product_id,
        variety_name=f"Product {product_id}",
        sale_id=sale_id,
        line_total=0,
        quantity=Quantity.of(quantity),
        costed=costed,
        pending=Quantity.of(pending),
    )


def _sold(day: date, product_id: int, quantity: str, *, pending: str = "0") -> DrawRow:
    return DrawRow(
        kind="sold",
        day=day,
        variety_id=product_id,
        variety_name=f"Product {product_id}",
        sale_id=9,
        line_total=1_000,
        quantity=Quantity.of(quantity),
        costed=0,
        pending=Quantity.of(pending),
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


def test_pending_of_different_units_is_never_added_and_comes_in_enum_order() -> None:
    buckets = _scan(
        [
            _gift(TODAY, SALT, "3.5", costed=None, pending="3.5"),
            _gift(TODAY, RIBBON, "2", costed=None, pending="2"),
            _gift(TODAY, EGGS, "4", costed=None, pending="4"),
        ]
    )

    figure = buckets.gift_pending_by_unit(TODAY, TODAY, UNITS)

    assert _items(figure) == [
        (Unit.UNIT, Quantity.of("4.00")),
        (Unit.GRAM, Quantity.of("3.50")),
        (Unit.METER, Quantity.of("2.00")),
    ]


def test_two_products_in_the_same_unit_add_up_across_days() -> None:
    units = {SALT: Unit.GRAM, RIBBON: Unit.GRAM}
    buckets = _scan(
        [
            _gift(TODAY, SALT, "1.5", costed=None, pending="1.5"),
            _gift(YESTERDAY, RIBBON, "2", costed=None, pending="2"),
        ]
    )

    figure = buckets.gift_pending_by_unit(YESTERDAY, TODAY, units)

    assert _items(figure) == [(Unit.GRAM, Quantity.of("3.50"))]


def test_only_the_pending_part_of_a_gift_counts() -> None:
    buckets = _scan([_gift(TODAY, SALT, "5", costed=300, pending="2")])

    assert _items(buckets.gift_pending_by_unit(TODAY, TODAY, UNITS)) == [
        (Unit.GRAM, Quantity.of("2.00"))
    ]


def test_a_fully_costed_gift_has_no_pending_entry() -> None:
    buckets = _scan([_gift(TODAY, SALT, "0", costed=0), _gift(TODAY, EGGS, "2", costed=500)])

    assert buckets.gift_pending_by_unit(TODAY, TODAY, UNITS) == QuantityByUnit(())


def test_a_sold_line_pending_is_not_a_gift_pending() -> None:
    buckets = _scan([_sold(TODAY, SALT, "5", pending="5")])

    assert buckets.gift_pending_by_unit(TODAY, TODAY, {}) == QuantityByUnit(())
    assert gifted_all_units(buckets, TODAY, TODAY) == Quantity.of("0")


def test_only_the_days_of_the_window_count() -> None:
    buckets = _scan(
        [
            _gift(YESTERDAY, SALT, "1", costed=None, pending="1"),
            _gift(TODAY, SALT, "2", costed=None, pending="2"),
        ]
    )

    assert _items(buckets.gift_pending_by_unit(TODAY, TODAY, UNITS)) == [
        (Unit.GRAM, Quantity.of("2.00"))
    ]


def test_an_empty_window_gives_an_empty_figure() -> None:
    buckets = _scan([_gift(TODAY, SALT, "2", costed=None, pending="2")])

    assert buckets.gift_pending_by_unit(YESTERDAY, YESTERDAY, UNITS) == QuantityByUnit(())
    assert buckets.gift_pending_by_unit(TODAY, YESTERDAY, UNITS) == QuantityByUnit(())
    assert _scan([]).gift_pending_by_unit(TODAY, TODAY, {}) == QuantityByUnit(())


def test_a_pending_gifted_product_without_a_unit_is_a_broken_read() -> None:
    buckets = _scan([_gift(TODAY, SALT, "2", costed=None, pending="2")])

    with pytest.raises(KeyError):
        buckets.gift_pending_by_unit(TODAY, TODAY, {})


def test_it_resolves_units_from_its_argument_never_from_the_scanned_units() -> None:
    # `scan` was handed ALL_GRAM: a read of `product_units` would answer grams.
    buckets = _scan([_gift(TODAY, EGGS, "6", costed=None, pending="6")])

    assert _items(buckets.gift_pending_by_unit(TODAY, TODAY, {EGGS: Unit.UNIT})) == [
        (Unit.UNIT, Quantity.of("6.00"))
    ]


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
        == totals_between(
            buckets, month.first_day, month.last_day, ALL_GRAM
        ).quantity_gifted_all_units
        == Quantity.of("3")
    )


def test_gift_costs_in_two_units_one_archived_reach_the_week_the_month_row_and_the_header() -> None:
    # SALT is sold by the gram and EGGS by the unit, from an Archived Product.
    draws = [
        _gift(TODAY, SALT, "2", sale_id=2, costed=100, pending="0.5"),
        _gift(YESTERDAY, EGGS, "6", sale_id=3, costed=0, pending="6"),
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

    week = figures.weeks[-1].gift_cost
    assert week.cost == GiftCost(amount=100, any_pending=True, all_pending=False)
    assert _items(week.pending_by_unit) == [
        (Unit.UNIT, Quantity.of("6.00")),
        (Unit.GRAM, Quantity.of("0.50")),
    ]
    assert figures.months[-1].gift_cost == week
    assert figures.month.gift_cost == week


def test_analysis_gift_cost_accepts_a_cost_that_agrees_with_its_list() -> None:
    pending = QuantityByUnit([(Unit.GRAM, Quantity.of("1"))])

    assert AnalysisGiftCost(GiftCost(None, True, True), pending).pending_by_unit == pending
    assert AnalysisGiftCost(GiftCost(0, False, False), QuantityByUnit(())).cost.amount == 0


def test_analysis_gift_cost_rejects_pending_with_an_empty_list() -> None:
    with pytest.raises(ValueError, match="any_pending holds exactly when the list has entries"):
        AnalysisGiftCost(GiftCost(None, True, True), QuantityByUnit(()))


def test_analysis_gift_cost_rejects_a_list_with_no_pending_flag() -> None:
    pending = QuantityByUnit([(Unit.GRAM, Quantity.of("1"))])

    with pytest.raises(ValueError, match="any_pending holds exactly when the list has entries"):
        AnalysisGiftCost(GiftCost(0, False, False), pending)

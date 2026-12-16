"""The Sold quantity per Unit, with no infrastructure (ADR-0020, ADR-0056):
`Buckets.sold_by_day` is the only accumulator, written in the sold branch of the scan, and
`Buckets.quantity_sold_by_unit` / `totals_between` the only places a `QuantityByUnit` of
what was sold is built. `product_units` derives the distinct Units of a Business."""

from datetime import date, timedelta
from typing import Literal

import pytest

from app.results.domain.ledger import DrawRow
from app.results.domain.period_figures import Buckets, product_units, scan, totals_between
from app.shared.quantity import Quantity
from app.shared.unit import QuantityByUnit, Unit

TODAY = date(2026, 10, 4)
YESTERDAY = TODAY - timedelta(days=1)

SALT = 1  # sold by the gram
RIBBON = 2  # sold by the meter
EGGS = 3  # sold by the unit
UNITS = {SALT: Unit.GRAM, RIBBON: Unit.METER, EGGS: Unit.UNIT}


def _draw(
    kind: Literal["sold", "gifted"], day: date, product_id: int, quantity: str
) -> DrawRow:
    return DrawRow(
        kind=kind,
        day=day,
        variety_id=product_id,
        variety_name=f"Product {product_id}",
        sale_id=1,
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
        units=UNITS,
    )
    return buckets


def test_a_gift_never_counts_as_sold() -> None:
    buckets = _scan([_draw("gifted", TODAY, SALT, "5")])

    assert buckets.quantity_sold_by_unit(YESTERDAY, TODAY, UNITS) == QuantityByUnit(())
    assert buckets.sold_by_day == {}


def test_a_sold_line_counts_exactly_once() -> None:
    buckets = _scan([_draw("sold", TODAY, SALT, "5")])

    assert buckets.quantity_sold_by_unit(YESTERDAY, TODAY, UNITS) == QuantityByUnit(
        [(Unit.GRAM, Quantity.of("5"))]
    )


def test_a_mixed_unit_window_gives_one_entry_per_unit_in_enum_order_with_no_zero_entry() -> None:
    buckets = _scan(
        [
            _draw("sold", TODAY, RIBBON, "2"),
            _draw("sold", YESTERDAY, SALT, "3"),
            _draw("sold", TODAY, SALT, "4"),
            _draw("gifted", TODAY, EGGS, "9"),
        ]
    )

    totals = totals_between(buckets, YESTERDAY, TODAY, UNITS)

    assert list(totals.quantity_sold_by_unit.items()) == [
        (Unit.GRAM, Quantity.of("7")),
        (Unit.METER, Quantity.of("2")),
    ]
    assert totals.quantity_sold == Quantity.of("9")  # the old scalar is unchanged
    assert Unit.UNIT not in [unit for unit, _ in totals.quantity_sold_by_unit.items()]


def test_a_sold_line_outside_the_window_is_left_out() -> None:
    buckets = _scan([_draw("sold", YESTERDAY, SALT, "3")])

    assert buckets.quantity_sold_by_unit(TODAY, TODAY, UNITS) == QuantityByUnit(())


def test_a_sold_product_with_no_unit_raises_instead_of_defaulting() -> None:
    buckets = _scan([_draw("sold", TODAY, SALT, "3")])

    with pytest.raises(KeyError):
        buckets.quantity_sold_by_unit(TODAY, TODAY, {})


def test_product_units_are_the_distinct_units_in_enum_order() -> None:
    assert product_units({1: Unit.METER, 2: Unit.GRAM, 3: Unit.METER, 4: Unit.UNIT}) == (
        Unit.UNIT,
        Unit.GRAM,
        Unit.METER,
    )


def test_product_units_are_empty_with_no_products() -> None:
    assert product_units({}) == ()

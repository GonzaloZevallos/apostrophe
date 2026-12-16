"""`legacy_total`, the one cross-Unit pending sum the wire scalar is rebuilt from."""

from app.results.adapters.legacy_total import legacy_total
from app.shared.quantity import Quantity
from app.shared.unit import QuantityByUnit, Unit


def test_an_empty_map_totals_zero() -> None:
    assert legacy_total(QuantityByUnit(())) == Quantity(0)


def test_the_entries_of_every_unit_are_added_up() -> None:
    by_unit = QuantityByUnit(
        [
            (Unit.GRAM, Quantity.of("1.5")),
            (Unit.LITER, Quantity.of("2")),
            (Unit.GRAM, Quantity.of("0.5")),
        ]
    )

    assert legacy_total(by_unit) == Quantity.of("4")

"""The Unit enum is pinned to its table (ADR-0056): seven fixed keys, each with the decimals
that validate and display a quantity in it."""

import pytest

from app.shared.quantity import Quantity, QuantityTooManyDecimals
from app.shared.unit import QuantityByUnit, Unit


@pytest.mark.parametrize(
    ("key", "decimals"),
    [
        ("unit", 0),
        ("gram", 2),
        ("kilogram", 2),
        ("liter", 2),
        ("milliliter", 0),
        ("meter", 2),
        ("centimeter", 0),
    ],
)
def test_each_unit_has_its_decimals(key: str, decimals: int) -> None:
    assert Unit(key).decimals == decimals


def test_the_seven_keys_are_these_and_in_this_order() -> None:
    assert [unit.value for unit in Unit] == [
        "unit",
        "gram",
        "kilogram",
        "liter",
        "milliliter",
        "meter",
        "centimeter",
    ]


def test_an_unknown_key_is_refused() -> None:
    with pytest.raises(ValueError, match="'ounce' is not a valid Unit"):
        Unit("ounce")


@pytest.mark.parametrize("unit", list(Unit))
@pytest.mark.parametrize("hundredths", [0, 100, -100, 150, -150, 1])
def test_a_unit_admits_a_quantity_only_within_its_decimals(unit: Unit, hundredths: int) -> None:
    quantity = Quantity(hundredths)
    admitted = hundredths % unit.step_hundredths == 0

    assert unit.admits(quantity) is admitted
    if admitted:
        assert unit.check(quantity) is quantity
    else:
        with pytest.raises(QuantityTooManyDecimals) as exc_info:
            unit.check(quantity)
        assert exc_info.value.code == "quantity.too_many_decimals"


def test_the_step_is_one_hundredth_for_two_decimals_and_a_whole_unit_for_none() -> None:
    assert Unit.GRAM.step_hundredths == 1
    assert Unit.UNIT.step_hundredths == 100


def test_a_whole_unit_refuses_a_half_and_a_two_decimal_unit_admits_it() -> None:
    assert not Unit.UNIT.admits(Quantity(150))
    assert Unit.GRAM.admits(Quantity(150))
    assert Unit.METER.admits(Quantity(1))
    assert not Unit.CENTIMETER.admits(Quantity(1))


def test_quantity_by_unit_lists_in_enum_order_whatever_the_input_order() -> None:
    by_unit = QuantityByUnit(
        [(Unit.CENTIMETER, Quantity(100)), (Unit.GRAM, Quantity(5)), (Unit.UNIT, Quantity(200))]
    )

    assert list(by_unit.items()) == [
        (Unit.UNIT, Quantity(200)),
        (Unit.GRAM, Quantity(5)),
        (Unit.CENTIMETER, Quantity(100)),
    ]


def test_quantity_by_unit_drops_zero_amounts_and_zero_totals() -> None:
    by_unit = QuantityByUnit(
        [
            (Unit.GRAM, Quantity(0)),
            (Unit.LITER, Quantity(300)),
            (Unit.LITER, Quantity(-300)),
            (Unit.METER, Quantity(1)),
        ]
    )

    assert list(by_unit.items()) == [(Unit.METER, Quantity(1))]


def test_quantity_by_unit_adds_the_same_unit_and_never_merges_different_ones() -> None:
    by_unit = QuantityByUnit(
        [(Unit.GRAM, Quantity(100)), (Unit.KILOGRAM, Quantity(100)), (Unit.GRAM, Quantity(50))]
    )

    assert list(by_unit.items()) == [
        (Unit.GRAM, Quantity(150)),
        (Unit.KILOGRAM, Quantity(100)),
    ]


def test_quantity_by_unit_of_is_zero_for_a_unit_whose_amounts_summed_to_zero() -> None:
    by_unit = QuantityByUnit([(Unit.GRAM, Quantity(5)), (Unit.GRAM, Quantity(-5))])

    assert by_unit.of(Unit.GRAM) == Quantity(0)


def test_quantity_by_unit_of_is_zero_for_an_absent_unit_and_exact_for_a_present_one() -> None:
    by_unit = QuantityByUnit([(Unit.GRAM, Quantity(150))])

    assert by_unit.of(Unit.KILOGRAM) == Quantity(0)
    assert by_unit.of(Unit.GRAM) == Quantity(150)


@pytest.mark.parametrize(
    ("unit", "text", "admitted"),
    [
        (Unit.UNIT, "2.5", False),
        (Unit.UNIT, "-2.5", False),
        (Unit.UNIT, "3", True),
        (Unit.UNIT, "-3", True),
        (Unit.KILOGRAM, "2.5", True),
        (Unit.KILOGRAM, "-2.5", True),
    ],
)
def test_check_judges_the_signed_quantity_as_received(
    unit: Unit, text: str, admitted: bool
) -> None:
    quantity = Quantity.of(text)

    if admitted:
        assert unit.check(quantity) is quantity
    else:
        with pytest.raises(QuantityTooManyDecimals):
            unit.check(quantity)

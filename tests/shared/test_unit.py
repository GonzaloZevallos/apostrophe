"""The Unit enum is pinned to its table (ADR-0056): seven fixed keys, each with the decimals
that validate and display a quantity in it."""

import pytest

from app.shared.unit import Unit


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

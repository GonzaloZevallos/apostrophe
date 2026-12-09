"""The seven Units a Product can be measured in (ADR-0056). A Unit only validates what is
entered and decides how it is shown: a quantity is stored as a whole number of hundredths
whatever the Unit. Standard library only, so the shared quantity code never needs it."""

from enum import StrEnum


class Unit(StrEnum):
    UNIT = "unit"
    GRAM = "gram"
    KILOGRAM = "kilogram"
    LITER = "liter"
    MILLILITER = "milliliter"
    METER = "meter"
    CENTIMETER = "centimeter"

    @property
    def decimals(self) -> int:
        return _DECIMALS[self]


_DECIMALS: dict[Unit, int] = {
    Unit.UNIT: 0,
    Unit.GRAM: 2,
    Unit.KILOGRAM: 2,
    Unit.LITER: 2,
    Unit.MILLILITER: 0,
    Unit.METER: 2,
    Unit.CENTIMETER: 0,
}

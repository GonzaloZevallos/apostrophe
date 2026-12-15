"""The seven Units a Product can be measured in (ADR-0056). A Unit only validates what is
entered and decides how it is shown: a quantity is stored as a whole number of hundredths
whatever the Unit.

The import is one-way: this module imports `app.shared.quantity`, which never imports it.
Every Unit check goes only through `Unit.admits` and `Unit.check`; nothing else reads
`decimals` to decide whether a quantity is allowed."""

from __future__ import annotations

from collections.abc import Iterable, Iterator
from enum import StrEnum

from app.shared.quantity import HUNDREDTHS_PER_UNIT, Quantity, QuantityTooManyDecimals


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

    @property
    def step_hundredths(self) -> int:
        """The smallest amount this Unit admits, in hundredths: 1 for two decimals, 100 for none."""
        return int(10 ** (len(str(HUNDREDTHS_PER_UNIT)) - 1 - self.decimals))

    def admits(self, quantity: Quantity) -> bool:
        """Whether the quantity has no more decimals than this Unit. Sign is the caller's rule."""
        return quantity.hundredths % self.step_hundredths == 0

    def check(self, quantity: Quantity) -> Quantity:
        """The quantity itself when this Unit admits it; never rounds."""
        if not self.admits(quantity):
            raise QuantityTooManyDecimals
        return quantity


_DECIMALS: dict[Unit, int] = {
    Unit.UNIT: 0,
    Unit.GRAM: 2,
    Unit.KILOGRAM: 2,
    Unit.LITER: 2,
    Unit.MILLILITER: 0,
    Unit.METER: 2,
    Unit.CENTIMETER: 0,
}


class QuantityByUnit:
    """An immutable map from Unit to Quantity, holding amounts per Unit (stock, a Sale's
    totals, a Bulk basis): amounts of the same Unit add up, different Units are never
    merged, zero totals are dropped and items come out in enum order."""

    __slots__ = ("_items",)

    def __init__(self, amounts: Iterable[tuple[Unit, Quantity]]) -> None:
        totals: dict[Unit, Quantity] = {}
        for unit, quantity in amounts:
            totals[unit] = totals.get(unit, Quantity(0)) + quantity
        self._items = tuple(
            (unit, totals[unit]) for unit in Unit if unit in totals and totals[unit].hundredths != 0
        )

    def items(self) -> Iterator[tuple[Unit, Quantity]]:
        return iter(self._items)

    def of(self, unit: Unit) -> Quantity:
        """The amount held for this Unit; `Quantity(0)` when it holds none."""
        for held, quantity in self._items:
            if held is unit:
                return quantity
        return Quantity(0)

    def __eq__(self, other: object) -> bool:
        return isinstance(other, QuantityByUnit) and self._items == other._items

    def __hash__(self) -> int:
        return hash(self._items)

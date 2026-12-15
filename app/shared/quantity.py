"""Quantity, to the hundredth (docs/adr/0001).

Stored and compared as whole hundredths so sums never drift the way floats do. Signed:
an adjustment may take grams away. Whether a quantity must be positive is the caller's
rule, not this type's.
"""

from __future__ import annotations

from collections.abc import Mapping
from dataclasses import dataclass
from decimal import Decimal, InvalidOperation
from fractions import Fraction
from typing import ClassVar

HUNDREDTHS_PER_UNIT = 100


class InvalidQuantity(ValueError):
    """A quantity was invalid. The message is a fixed literal, built from no constructor
    argument, so it never repeats what was submitted (CODING_STANDARDS.md section 9)."""

    # The wire code moves with the Product rename on the wire (ADR-0061); it stays until then.
    code: ClassVar[str] = "grams.invalid"


class QuantityTooManyDecimals(InvalidQuantity):
    """A quantity had more decimals than it may. The one decimals refusal: `Quantity.of` and
    `Unit.check` both raise it. Its message is a class-level literal and the constructor
    takes only the name of the field that misfit, never a value, so it never carries what was
    submitted. `refusal_fields` is `{"field": field}` when a field is named, else empty."""

    code: ClassVar[str] = "quantity.too_many_decimals"
    MESSAGE: ClassVar[str] = "the quantity has more decimals than allowed"

    def __init__(self, *, field: str | None = None) -> None:
        super().__init__(self.MESSAGE)
        self.refusal_fields: Mapping[str, object] = {} if field is None else {"field": field}


@dataclass(frozen=True, order=True)
class Quantity:
    hundredths: int

    @classmethod
    def of(cls, value: Decimal | int | str) -> Quantity:
        try:
            amount = Decimal(value)
        except InvalidOperation as exc:
            raise InvalidQuantity("the quantity must be a number") from exc
        if not amount.is_finite():
            raise InvalidQuantity("the quantity must be a number")
        scaled = amount * HUNDREDTHS_PER_UNIT
        if scaled != scaled.to_integral_value():
            raise QuantityTooManyDecimals
        return cls(int(scaled))

    @property
    def is_positive(self) -> bool:
        return self.hundredths > 0

    @property
    def units(self) -> Fraction:
        """The exact quantity in whole units: the one place a domain turns hundredths
        into units (docs/adr/0056)."""
        return Fraction(self.hundredths, HUNDREDTHS_PER_UNIT)

    def as_decimal(self) -> Decimal:
        return Decimal(self.hundredths) / HUNDREDTHS_PER_UNIT

    def __add__(self, other: Quantity) -> Quantity:
        return Quantity(self.hundredths + other.hundredths)

    def __sub__(self, other: Quantity) -> Quantity:
        return Quantity(self.hundredths - other.hundredths)

"""The figures both Catalog layouts write (CONTEXT.md: Catalog): an amount of money and a
bare quantity, with no unit and no words."""

from __future__ import annotations

from app.shared.money import HUNDREDTHS_PER_UNIT, MAX_DECIMALS, Money, MoneyFormat
from app.shared.quantity import Quantity


def money_figure(amount: Money, money: MoneyFormat) -> str:
    """`$11.000`, `US$11.000,50`: the business's symbol attached to the figure, a dot every
    three digits and exactly the business's decimals after a comma. Integer arithmetic
    only: no `float`, `round()` or `Decimal`. A stored amount never has more decimals than the
    format shows (lowering is refused otherwise), so the places cut off are always zeros."""
    sign = "-" if amount.hundredths < 0 else ""
    units, cents = divmod(abs(amount.hundredths), HUNDREDTHS_PER_UNIT)
    figure = f"{units:,}".replace(",", ".")
    if money.decimals > 0:
        figure += "," + f"{cents:0{MAX_DECIMALS}d}"[: money.decimals]
    return f"{money.symbol}{sign}{figure}"


def quantity_figure(quantity: Quantity) -> str:
    """`10` when whole; otherwise a comma with the trailing zeros dropped: `2,5`, `2,25`.
    Reads `Quantity.hundredths`, never a float and never `unit.decimals`: `Unit.check` keeps
    stored digits within the Unit, and a digit it did not admit is shown, never cut or
    rounded. No thousands separator (`1250`)."""
    whole, remainder = divmod(quantity.hundredths, 100)
    if remainder == 0:
        return f"{whole}"
    decimal = f"{remainder:02d}".rstrip("0")
    return f"{whole},{decimal}"

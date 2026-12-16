"""The only cross-Unit pending sum (ADR-0056). The wire still carries one `pending_quantity`
scalar per cost line and per Profit, so the adapters add a `QuantityByUnit` up here, across
Units, to answer exactly what the scalar answered before pending was kept per Unit. #1483
deletes this module together with the scalar; nothing else in results adds two Units."""

from __future__ import annotations

from app.shared.quantity import Quantity
from app.shared.unit import QuantityByUnit


def legacy_total(by_unit: QuantityByUnit) -> Quantity:
    """The sum of every entry of `by_unit`, whatever its Unit; zero when it is empty."""
    total = Quantity(0)
    for _, quantity in by_unit.items():
        total = total + quantity
    return total

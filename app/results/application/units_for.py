"""The Unit of any set of Products (ADR-0056): `analyse` and `read_panel` reach it only
through `units_for`, one read per request, never a default Unit."""

from __future__ import annotations

from collections.abc import Collection, Mapping

from app.results.application.ports import ProductUnits
from app.shared.unit import Unit


class UnitMissing(LookupError):
    """A Product has no readable Unit. It carries no wire code, so it ends as a 500: a
    Product's Unit is mandatory, and results never reads a missing one as a Unit of its
    own choosing."""

    def __init__(self, product_ids: frozenset[int]) -> None:
        super().__init__(f"no Unit for products {sorted(product_ids)}")


def units_for(product_ids: Collection[int], port: ProductUnits) -> Mapping[int, Unit]:
    """Every Product's Unit, in one `units()` call, even when `product_ids` is empty. Raises
    `UnitMissing` if any of `product_ids` has none; answers the whole map."""
    ids = frozenset(product_ids)
    units = port.units()
    missing = ids - set(units)
    if missing:
        raise UnitMissing(frozenset(missing))
    return units

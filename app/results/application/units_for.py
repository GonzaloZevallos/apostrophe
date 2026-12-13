"""The Unit of any set of Products (ADR-0056): `analyse` reaches it only through
`units_for`, one read per request, never a default Unit; `read_panel` reads none."""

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
    """The Unit of each of `product_ids`, in one `units_of` call; no call at all when
    there are none. Raises `UnitMissing` if any of them has none."""
    ids = frozenset(product_ids)
    if not ids:
        return {}
    units = port.units_of(ids)
    missing = ids - units.keys()
    if missing:
        raise UnitMissing(frozenset(missing))
    return units

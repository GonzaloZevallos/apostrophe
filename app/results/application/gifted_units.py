"""The Unit of every Product with a Gift (ADR-0056): `analyse` reaches it only through
`gifted_units`, one read per request, never a default Unit. `GET /panel` reads none."""

from __future__ import annotations

from collections.abc import Mapping

from app.results.application.ports import ProductUnits
from app.results.domain.period_figures import Buckets
from app.shared.unit import Unit


class UnitMissing(LookupError):
    """A Product with a Gift has no readable Unit. It carries no wire code, so it ends as
    a 500: a Product's Unit is mandatory, and results never reads a missing one as a
    Unit of its own choosing."""

    def __init__(self, product_ids: frozenset[int]) -> None:
        super().__init__(f"no Unit for gifted products {sorted(product_ids)}")


def gifted_units(buckets: Buckets, port: ProductUnits) -> Mapping[int, Unit]:
    """The Unit of each Product with a Gift in `buckets`, in one `units_of` call; no call
    at all when there is no Gift. Raises `UnitMissing` if any of them has none."""
    product_ids = buckets.gifted_product_ids()
    if not product_ids:
        return {}
    units = port.units_of(product_ids)
    missing = product_ids - units.keys()
    if missing:
        raise UnitMissing(frozenset(missing))
    return units

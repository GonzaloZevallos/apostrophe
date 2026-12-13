"""The Unit of every Product any draw took from (ADR-0056): `read_panel` and `analyse` both
reach it only through `units_of_drawn`, one read per request and before `scan`, never a
default Unit."""

from __future__ import annotations

from collections.abc import Iterable, Mapping

from app.results.application.ports import ProductUnits
from app.results.domain.ledger import DrawRow, drawn_product_ids
from app.shared.unit import Unit


class UnitMissing(LookupError):
    """A drawn Product has no readable Unit. It carries no wire code, so it ends as a
    500: a Product's Unit is mandatory, and results never reads a missing one as a Unit
    of its own choosing."""

    def __init__(self, product_ids: frozenset[int]) -> None:
        super().__init__(f"no Unit for products {sorted(product_ids)}")


def units_of_drawn(rows: Iterable[DrawRow], port: ProductUnits) -> Mapping[int, Unit]:
    """The Unit of each Product any of `rows` drew from (sold, gifted, shortfall or
    withdrawal), in one `units_of` call; no call at all when there are no draws. Raises
    `UnitMissing` if any of them has none."""
    product_ids = drawn_product_ids(rows)
    if not product_ids:
        return {}
    units = port.units_of(product_ids)
    missing = product_ids - units.keys()
    if missing:
        raise UnitMissing(frozenset(missing))
    return units

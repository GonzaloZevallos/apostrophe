"""The one archived-variety check of stock's use cases (docs/adr/0032).

Nothing new is recorded against an archived variety, but a record that already names it
stays workable (docs/adr/0009): `keeps` says the caller's record already had it. Every use
case that needs this check calls `require_usable`; none reads the catalog's `usable`
itself.
"""

from __future__ import annotations

from collections.abc import Collection, Mapping, Sequence

from app.shared.quantity import Quantity
from app.shared.unit import Unit
from app.stock.application.errors import UnitMissing, VarietyArchived, VarietyNotFound
from app.stock.application.ports import VarietyCatalog


def require_usable(catalog: VarietyCatalog, variety_id: int, *, keeps: bool) -> None:
    """Raises stock's internal `VarietyArchived` when the variety is archived and the
    record does not already keep it. The caller has checked that the variety exists."""
    if not keeps and not catalog.usable(variety_id):
        raise VarietyArchived(variety_id)


def check_quantity(catalog: VarietyCatalog, variety_id: int, quantity: Quantity) -> None:
    """Judges the quantity as received (signed, never rounded) against the Unit of the
    variety it is entered for. The variety is missing (404) when the catalog has no Unit
    for it, so a foreign id never answers a decimals 422."""
    unit = catalog.units([variety_id]).get(variety_id)
    if unit is None:
        raise VarietyNotFound()
    unit.check(quantity)


def check_quantities(units: Mapping[int, Unit], lines: Sequence[tuple[int, Quantity]]) -> None:
    """Judges each line's quantity against the Unit of its own variety. A use case reads
    `units` once, with one `VarietyCatalog.units` call, after it has checked that every
    variety exists, so a missing Unit here is a programming error, not a 404."""
    for variety_id, quantity in lines:
        unit = units.get(variety_id)
        assert unit is not None, "every line's variety was checked to exist before its Unit"
        unit.check(quantity)


def require_units(catalog: VarietyCatalog, ids: Collection[int]) -> dict[int, Unit]:
    """The Unit of every id in `ids`, in one call through the port built for one business.
    Raises `UnitMissing` for an id the port leaves out: a Unit is never defaulted."""
    units = catalog.units(ids)
    if any(variety_id not in units for variety_id in ids):
        raise UnitMissing
    return units

"""The words the catalog text is written in (CONTEXT.md: Catalog): plain strings plus small
format callables for the lines with holes. The domain imports no translation library, so
whatever builds this value hands it over already translated; the callables receive money,
quantities and shares already formatted by the domain and only place them in the line.
"""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass
from typing import Protocol

from app.shared.unit import Unit


class PriceLine(Protocol):
    def __call__(self, *, price: str, abbr: str) -> str: ...


class BulkLine(Protocol):
    def __call__(self, *, quantity: str, price: str, abbr: str) -> str: ...


@dataclass(frozen=True)
class CatalogWords:
    nothing_to_offer: str
    indica: Callable[[str, str], str]
    """The line of the indica and sativa shares, in that order."""
    aroma: Callable[[str], str]
    price_per_unit: PriceLine
    """The price line: the price already formatted and the unit's abbreviation."""
    bulk: BulkLine
    """The line of the bulk minimum and the bulk price, each with the unit's abbreviation."""
    unit_abbr: Callable[[Unit], str]

    def __post_init__(self) -> None:
        if self.nothing_to_offer.strip() == "":
            raise ValueError("A CatalogWords needs a non-blank nothing_to_offer line")

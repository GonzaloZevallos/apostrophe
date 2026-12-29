"""One Product as the Catalog text writes it (CONTEXT.md: Catalog), whatever the layout."""

from __future__ import annotations

from dataclasses import dataclass

from app.catalog.domain.attributes import CatalogAttributes
from app.catalog.domain.product import CatalogPrice
from app.shared.unit import Unit


@dataclass(frozen=True)
class CatalogEntry:
    name: str
    attributes: CatalogAttributes
    price: CatalogPrice
    unit: Unit

"""Results' `ProductUnits` port over the products hexagon (ADR-0006): a thin adapter
over `SqlProducts.units_of`, one query, archived Products included. Built for one
business."""

from __future__ import annotations

from collections.abc import Collection, Mapping

from sqlalchemy.orm import Session

from app.products.adapters.sql_products import SqlProducts
from app.shared.unit import Unit


class SqlResultsProductUnits:
    def __init__(self, session: Session, business_id: int) -> None:
        self._products = SqlProducts(session, business_id)

    def units_of(self, product_ids: Collection[int]) -> Mapping[int, Unit]:
        return self._products.units_of(product_ids)

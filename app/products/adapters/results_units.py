"""Results' `ProductUnits` port over the products hexagon (ADR-0006): a thin adapter
over `SqlProducts.all_units`, one query, archived Products included. Built for one
business."""

from __future__ import annotations

from collections.abc import Mapping

from sqlalchemy.orm import Session

from app.products.adapters.sql_products import SqlProducts
from app.shared.unit import Unit


class SqlResultsProductUnits:
    def __init__(self, session: Session, business_id: int) -> None:
        self._products = SqlProducts(session, business_id)

    def units(self) -> Mapping[int, Unit]:
        return self._products.all_units()

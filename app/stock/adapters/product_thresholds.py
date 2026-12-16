"""`ProductThresholds`: the products port's reader of a variety's Low-stock threshold, over
`SqlThresholds`. Built for one business; it only reads."""

from __future__ import annotations

from sqlalchemy.orm import Session

from app.shared.quantity import Quantity
from app.stock.adapters.sql_thresholds import SqlThresholds


class SqlProductThresholds:
    def __init__(self, session: Session, business_id: int) -> None:
        self._thresholds = SqlThresholds(session, business_id)

    def threshold_of(self, product_id: int) -> Quantity | None:
        threshold = self._thresholds.get(product_id)
        return None if threshold is None else threshold.quantity

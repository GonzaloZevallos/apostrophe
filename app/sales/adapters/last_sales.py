"""`LastSales` for one business (docs/adr/0004): one grouped read of the Sales of the
given customers. A deleted Sale has no row, so none is left to filter out."""

from collections.abc import Collection, Mapping
from datetime import date

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.sales.adapters.tables import SaleRow


class SqlLastSales:
    def __init__(self, session: Session, business_id: int) -> None:
        self._session = session
        self._business_id = business_id

    def last_sold_on(self, customer_ids: Collection[int]) -> Mapping[int, date]:
        statement = (
            select(SaleRow.customer_id, func.max(SaleRow.sold_on))
            .where(
                SaleRow.business_id == self._business_id,
                SaleRow.customer_id.in_(customer_ids),
            )
            .group_by(SaleRow.customer_id)
        )
        return {
            customer_id: sold_on
            for customer_id, sold_on in self._session.execute(statement)
            if customer_id is not None
        }

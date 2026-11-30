"""The Sales group of grouped search, over `sale` rows and the Sales views (GH-1059).

A query that is a Sale number matches `sale.number` exactly. Any other query matches the
Sales of the Customers whose name matches through `name_matches`, never by phone and
never by Notes; a Sale with no customer is reached only by its number. A digits-only
query too long to be a Sale number finds nothing and never falls back to names.

Cost: O(customers) of the business, folded in Python (the Customers group pays the same),
then ceil(N/500) statements of at most 5 rows each, N being the matching customers. The
number lookup is served by `uq_sale_business_id_number`. No index exists on
`sale.customer_id`, so in the worst case a chunk scans the business's Sales; no index is
added, which is fine at a few hundred customers per business.
"""

from __future__ import annotations

from collections.abc import Sequence

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.customers.application.ports import Customers
from app.sales.adapters.tables import SaleRow
from app.sales.application.ports import SaleViews
from app.search.application.ports import SaleHit, SaleHitCustomer, SaleRef
from app.search.domain.query import SearchQuery
from app.shared.names import name_matches

# SQLite binds at most 999 parameters in older builds; 500 ids stay well under it.
MAX_IDS_PER_STATEMENT = 500


class SqlSaleSearch:
    def __init__(self, session: Session, business_id: int, customers: Customers) -> None:
        self._session = session
        self._business_id = business_id
        self._customers = customers

    def find(self, query: SearchQuery, limit: int) -> list[SaleRef]:
        if query.sale_number is not None:
            return self._by_number(query.sale_number)
        if query.is_number_query:
            return []
        ids = [
            c.id
            for c in self._customers.all()
            if c.id is not None and name_matches(c.name.value, query.q)
        ]
        refs: list[SaleRef] = []
        for start in range(0, len(ids), MAX_IDS_PER_STATEMENT):
            refs.extend(self._newest_of(ids[start : start + MAX_IDS_PER_STATEMENT], limit))
        return refs

    def _by_number(self, number: int) -> list[SaleRef]:
        statement = select(SaleRow.id, SaleRow.number, SaleRow.sold_on).where(
            SaleRow.business_id == self._business_id, SaleRow.number == number
        )
        return [SaleRef(*row) for row in self._session.execute(statement).all()]

    def _newest_of(self, customer_ids: Sequence[int], limit: int) -> list[SaleRef]:
        statement = (
            select(SaleRow.id, SaleRow.number, SaleRow.sold_on)
            .where(SaleRow.business_id == self._business_id, SaleRow.customer_id.in_(customer_ids))
            .order_by(SaleRow.sold_on.desc(), SaleRow.number.desc())
            .limit(limit)
        )
        return [SaleRef(*row) for row in self._session.execute(statement).all()]


class SqlSaleReads:
    def __init__(self, views: SaleViews) -> None:
        self._views = views

    def read(self, ids: Sequence[int]) -> list[SaleHit]:
        hits = []
        for view in self._views.views_of(ids):
            sale = view.sale
            assert sale.id is not None, "only stored sales are read"
            hits.append(
                SaleHit(
                    id=sale.id,
                    number=view.number,
                    sold_on=sale.date,
                    customer=None
                    if view.customer is None
                    else SaleHitCustomer(view.customer.id, view.customer.name),
                    total=sale.total,
                )
            )
        return hits

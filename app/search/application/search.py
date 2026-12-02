"""Grouped search: Sales, Customers and Products matching one `SearchQuery` (GH-1059)."""

from __future__ import annotations

from dataclasses import dataclass

from app.search.application.ports import (
    CustomerHit,
    CustomerSearch,
    ProductHit,
    ProductSearch,
    SaleHit,
    SaleReads,
    SaleSearch,
)
from app.search.domain.query import GROUP_LIMIT, SearchQuery


@dataclass(frozen=True)
class SearchResult:
    sales: list[SaleHit]
    customers: list[CustomerHit]
    products: list[ProductHit]


def search(
    query: SearchQuery,
    sales: SaleSearch,
    sale_reads: SaleReads,
    customers: CustomerSearch,
    products: ProductSearch,
) -> SearchResult:
    """A short query answers three empty groups and calls no port."""
    if query.is_short:
        return SearchResult([], [], [])
    return SearchResult(
        _sales_group(query, sales, sale_reads),
        customers.find(query, GROUP_LIMIT),
        products.find(query, GROUP_LIMIT),
    )


def _sales_group(query: SearchQuery, sales: SaleSearch, sale_reads: SaleReads) -> list[SaleHit]:
    """The newest Sales, by (date desc, number desc) and cut to the limit here, whatever
    order the finder or the reader answers in; the cut comes before the read."""
    by_id = {ref.id: ref for ref in sales.find(query, GROUP_LIMIT)}
    winners = sorted(by_id.values(), key=lambda r: (r.sold_on, r.number), reverse=True)
    winners = winners[:GROUP_LIMIT]
    if not winners:
        return []
    rank = {ref.id: position for position, ref in enumerate(winners)}
    hits = [hit for hit in sale_reads.read([ref.id for ref in winners]) if hit.id in rank]
    return sorted(hits, key=lambda hit: rank[hit.id])

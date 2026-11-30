"""What grouped search needs from its three groups, and the hits each answers.

Every port receives the whole `SearchQuery`. An adapter never strips, folds or rewrites
the text: it passes `query.q` to the shared rules (`Customer.matches`, `name_matches` and
`search_order_key`).
"""

from __future__ import annotations

from collections.abc import Sequence
from dataclasses import dataclass
from datetime import date
from typing import Protocol

from app.search.domain.query import SearchQuery
from app.shared.quantity import Quantity


@dataclass(frozen=True)
class CustomerHit:
    id: int
    name: str
    # In the unit of the business's decimals, exactly `CustomerBalance.balance`; signed, so
    # a Credit is below 0. It is never a `Money`: that would read it at the wrong scale.
    balance: int


@dataclass(frozen=True)
class ProductHit:
    id: int
    name: str
    quantity: Quantity


@dataclass(frozen=True)
class SaleRef:
    """A Sale a search port found: just what the use case needs to rank it."""

    id: int
    number: int
    sold_on: date


@dataclass(frozen=True)
class SaleHitCustomer:
    id: int
    name: str


@dataclass(frozen=True)
class SaleHit:
    id: int
    number: int
    sold_on: date
    customer: SaleHitCustomer | None
    # In the unit of the business's decimals, exactly `view.sale.total`, as `SaleOut` reads
    # it; never summed again and never a `Money`, the same rule as `CustomerHit.balance`.
    total: int


class CustomerSearch(Protocol):
    def find(self, query: SearchQuery, limit: int) -> list[CustomerHit]: ...


class ProductSearch(Protocol):
    def find(self, query: SearchQuery, limit: int) -> list[ProductHit]: ...


class SaleSearch(Protocol):
    def find(self, query: SearchQuery, limit: int) -> list[SaleRef]:
        """At most `limit` Sales per statement, in any order: the use case ranks them."""
        ...


class SaleReads(Protocol):
    def read(self, ids: Sequence[int]) -> list[SaleHit]:
        """One hit per id found, in no promised order; an id that no longer exists has
        none."""
        ...

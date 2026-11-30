"""The HTTP shape of grouped search: three groups, each a list of hits."""

from __future__ import annotations

from datetime import date
from decimal import Decimal

from pydantic import BaseModel

from app.money_schema import MoneyOut
from app.products.adapters.schemas import QuantityOut
from app.search.application.ports import CustomerHit, ProductHit, SaleHit
from app.search.application.search import SearchResult


class SearchSaleCustomerOut(BaseModel):
    id: int
    name: str


class SearchSaleOut(BaseModel):
    id: int
    number: int
    date: date
    customer: SearchSaleCustomerOut | None
    total: MoneyOut

    @classmethod
    def of(cls, hit: SaleHit) -> SearchSaleOut:
        return cls(
            id=hit.id,
            number=hit.number,
            date=hit.sold_on,
            customer=None
            if hit.customer is None
            else SearchSaleCustomerOut(id=hit.customer.id, name=hit.customer.name),
            # The domain int, as `SaleOut.of` fills it: `MoneyOut` scales it once.
            total=Decimal(hit.total),
        )


class CustomerHitOut(BaseModel):
    id: int
    name: str
    balance: MoneyOut

    @classmethod
    def of(cls, hit: CustomerHit) -> CustomerHitOut:
        # The domain int, as `CustomerOut.of` fills it: `MoneyOut` scales it once.
        return cls(id=hit.id, name=hit.name, balance=Decimal(hit.balance))


class ProductHitOut(BaseModel):
    id: int
    name: str
    quantity: QuantityOut

    @classmethod
    def of(cls, hit: ProductHit) -> ProductHitOut:
        return cls(id=hit.id, name=hit.name, quantity=hit.quantity.as_decimal())


class SearchOut(BaseModel):
    sales: list[SearchSaleOut]
    customers: list[CustomerHitOut]
    products: list[ProductHitOut]

    @classmethod
    def of(cls, result: SearchResult) -> SearchOut:
        return cls(
            sales=[SearchSaleOut.of(h) for h in result.sales],
            customers=[CustomerHitOut.of(h) for h in result.customers],
            products=[ProductHitOut.of(h) for h in result.products],
        )

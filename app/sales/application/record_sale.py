"""Record a sale (ADR-0003): every reference is resolved and the whole aggregate is
built and validated — payment included — before the first and only repository call,
`Sales.add`. `add_sale` stops there and never commits; `record_sale` commits once, at its
end, through `Transaction`."""

from __future__ import annotations

from collections.abc import Sequence
from dataclasses import dataclass
from datetime import date, datetime
from decimal import Decimal

from app.sales.application.ports import (
    CustomerFacts,
    MoneyFormatReader,
    PriceBook,
    PricingSettingsReader,
    Sales,
)
from app.sales.domain.pricing import VarietyPricing
from app.sales.domain.sale import LineRequest, Sale, UnknownCustomer, UnknownVariety
from app.shared.money import MoneyFormat, domain_amount_within
from app.shared.payment_method import PaymentMethodId
from app.shared.quantity import Quantity
from app.shared.reference import ReferenceRefused
from app.shared.transaction import Transaction


@dataclass(frozen=True)
class LineInput:
    """One line as the request gave it, grams already turned into `Quantity` by
    `Quantity.of` at the HTTP edge; nothing here builds a `Quantity` any other way."""

    variety_id: int
    quantity: Quantity
    gift: bool = False
    special_price: Decimal | None = None


def add_sale(
    sales: Sales,
    price_book: PriceBook,
    customer_facts: CustomerFacts,
    pricing_settings: PricingSettingsReader,
    money_format: MoneyFormatReader,
    transaction: Transaction,
    *,
    sale_date: date,
    today: date,
    customer_id: int | None,
    shipping_charged: Decimal,
    note: str | None,
    lines: Sequence[LineInput],
    method: PaymentMethodId | None,
    left_owing: bool,
    recorded_at: datetime,
) -> Sale:
    # Amounts arrive as typed and become domain amounts only here, checked by value against
    # the business's decimals (docs/adr/0058): a refusal precedes every other read.
    shown = money_format.current()
    shipping = _whole_amount(shipping_charged, shown)
    customer = None
    if customer_id is not None:
        customer = customer_facts.get(customer_id)
        if customer is None:
            raise UnknownCustomer()

    settings = pricing_settings.current()
    type_id = (
        None if customer is None or customer.customer_type is None else customer.customer_type.id
    )
    # Every Product 404 first, then every line's quantity against its Product's Unit, then
    # the Special price amounts: a refusal writes nothing and uses up no Sale number.
    pricings = [_pricing_of(price_book, sale_date, type_id, line) for line in lines]
    for line, pricing in zip(lines, pricings, strict=True):
        pricing.unit.check(line.quantity)
    requests = [
        _resolve_line(pricing, line, shown) for line, pricing in zip(lines, pricings, strict=True)
    ]

    sale = Sale.record(
        sale_date=sale_date,
        today=today,
        customer_id=customer_id,
        customer=customer,
        settings=settings,
        shipping_charged=shipping,
        note=note,
        lines=requests,
        method=method,
        left_owing=left_owing,
        recorded_at=recorded_at,
    )
    try:
        stored = sales.add(sale)
    except ReferenceRefused:
        # A variety deleted since it was priced: undo, then ask again. Gone is the
        # sale's own refusal; any other cause is re-raised as it came.
        transaction.rollback()
        if any(price_book.for_variety(r.variety_id, sale_date, type_id) is None for r in requests):
            raise UnknownVariety from None
        raise
    return stored


def record_sale(
    sales: Sales,
    price_book: PriceBook,
    customer_facts: CustomerFacts,
    pricing_settings: PricingSettingsReader,
    money_format: MoneyFormatReader,
    transaction: Transaction,
    *,
    sale_date: date,
    today: date,
    customer_id: int | None,
    shipping_charged: Decimal,
    note: str | None,
    lines: Sequence[LineInput],
    method: PaymentMethodId | None,
    left_owing: bool,
    recorded_at: datetime,
) -> Sale:
    stored = add_sale(
        sales,
        price_book,
        customer_facts,
        pricing_settings,
        money_format,
        transaction,
        sale_date=sale_date,
        today=today,
        customer_id=customer_id,
        shipping_charged=shipping_charged,
        note=note,
        lines=lines,
        method=method,
        left_owing=left_owing,
        recorded_at=recorded_at,
    )
    transaction.commit()
    return stored


def _whole_amount(amount: Decimal, shown: MoneyFormat) -> int:
    return domain_amount_within(amount, shown)


def _pricing_of(
    price_book: PriceBook, sale_date: date, customer_type_id: int | None, line: LineInput
) -> VarietyPricing:
    pricing = price_book.for_variety(line.variety_id, sale_date, customer_type_id)
    if pricing is None:
        raise UnknownVariety()
    return pricing


def _resolve_line(pricing: VarietyPricing, line: LineInput, shown: MoneyFormat) -> LineRequest:
    return LineRequest(
        variety_id=line.variety_id,
        quantity=line.quantity,
        quote=pricing.current,
        unit=pricing.unit,
        gift=line.gift,
        special_price=(
            None if line.special_price is None else _whole_amount(line.special_price, shown)
        ),
    )

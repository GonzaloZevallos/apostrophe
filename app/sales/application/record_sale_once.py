"""Record a sale once per Save key (CONTEXT.md: Save key).

The order is fixed: fingerprint, `find`, `add_sale`, the answer, `hold`, one commit. A
replay returns before any pricing, Money format or Customer read and writes nothing. The
fingerprint comes only from the content the caller built from the request as sent; this
module never rebuilds it from resolved values. Nothing here logs or carries the key, the
fingerprint or the answer into an error.
"""

from __future__ import annotations

from collections.abc import Callable, Sequence
from dataclasses import dataclass
from datetime import date, datetime
from decimal import Decimal

from app.sales.application.errors import SaveKeyAlreadyUsed, SaveKeyTaken
from app.sales.application.ports import (
    CustomerFacts,
    HeldSaveKey,
    MoneyFormatReader,
    PriceBook,
    PricingSettingsReader,
    Sales,
    SaveKeys,
)
from app.sales.application.record_sale import LineInput, add_sale
from app.sales.domain.sale import Sale
from app.sales.domain.save_key import SaleContent, SaveKey, fingerprint_of
from app.shared.payment_method import PaymentMethodId
from app.shared.transaction import Transaction


@dataclass(frozen=True)
class Recorded:
    answer: str


@dataclass(frozen=True)
class Replayed:
    answer: str


def record_sale_once(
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
    content: SaleContent,
    save_key: SaveKey,
    save_keys: SaveKeys,
    render_answer: Callable[[Sale], str],
) -> Recorded | Replayed:
    fingerprint = fingerprint_of(content)
    held = save_keys.find(save_key)
    if held is not None:
        return _replay(held, fingerprint)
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
    assert stored.id is not None, "a stored sale has an id"
    answer = render_answer(stored)
    try:
        save_keys.hold(save_key, fingerprint, stored.id, answer)
    except SaveKeyTaken:
        transaction.rollback()
        winner = save_keys.find(save_key)
        if winner is None:
            raise SaveKeyAlreadyUsed() from None
        return _replay(winner, fingerprint)
    transaction.commit()
    return Recorded(answer)


def _replay(held: HeldSaveKey, fingerprint: str) -> Replayed:
    if held.fingerprint != fingerprint or held.sale_id is None:
        raise SaveKeyAlreadyUsed()
    return Replayed(held.answer)

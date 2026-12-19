"""The Save key of a Sale in progress and the fingerprint of what a save request says
(CONTEXT.md: Save key).

Pure: the fingerprint reads no clock, no Money format and no business setting. The
canonical text is JSON tagged "v1"; changing it later needs a "v2".
"""

from __future__ import annotations

import hashlib
import json
from dataclasses import dataclass
from datetime import date
from decimal import Decimal
from typing import ClassVar

from app.sales.domain.pricing import SaleRuleBroken
from app.shared.payment_method import PaymentMethodId
from app.shared.quantity import Quantity

_MAX_LENGTH = 128


class SaveKeyInvalid(SaleRuleBroken):
    """The key is not 1 to 128 visible ASCII characters. The message names no key."""

    code: ClassVar[str] = "sale.save_key_invalid"

    def __init__(self) -> None:
        super().__init__("the save key must be 1 to 128 visible ASCII characters")


@dataclass(frozen=True)
class SaveKey:
    value: str

    def __post_init__(self) -> None:
        if not (
            1 <= len(self.value) <= _MAX_LENGTH and all("!" <= char <= "~" for char in self.value)
        ):
            raise SaveKeyInvalid()


@dataclass(frozen=True)
class PaidWith:
    method_id: PaymentMethodId


@dataclass(frozen=True)
class Owing:
    pass


@dataclass(frozen=True)
class NoPayment:
    pass


SalePaymentChoice = PaidWith | Owing | NoPayment


@dataclass(frozen=True)
class SaleContentLine:
    product_id: int
    quantity: Quantity
    gift: bool
    special_price: Decimal | None


@dataclass(frozen=True)
class SaleContent:
    """A save request as sent. Passive: it validates nothing that Sale.record validates."""

    date: date | None
    customer_id: int | None
    shipping_charged: Decimal
    note: str | None
    lines: tuple[SaleContentLine, ...]
    payment: SalePaymentChoice


def _amount(value: Decimal) -> str:
    if value.is_zero():
        return "0"
    return format(value.normalize(), "f")


def _payment_text(payment: SalePaymentChoice) -> str:
    if isinstance(payment, PaidWith):
        return f"paid:{payment.method_id.value}"
    if isinstance(payment, Owing):
        return "owing"
    return "none"


def _line(line: SaleContentLine) -> list[object]:
    special = None if line.special_price is None else _amount(line.special_price)
    return [line.product_id, line.quantity.hundredths, line.gift, special]


def _text(value: object) -> str:
    return json.dumps(value, ensure_ascii=True, separators=(",", ":"))


def fingerprint_of(content: SaleContent) -> str:
    lines = sorted((_line(line) for line in content.lines), key=_text)
    canonical = _text(
        [
            "v1",
            None if content.date is None else content.date.isoformat(),
            content.customer_id,
            _amount(content.shipping_charged),
            content.note,
            _payment_text(content.payment),
            lines,
        ]
    )
    return hashlib.sha256(canonical.encode("utf-8")).hexdigest()

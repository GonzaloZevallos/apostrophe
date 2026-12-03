"""The account's API schema carries a Deposit row (GH-1094). HTTP cannot produce a Deposit
yet, so the seam is `AccountOut.of` on a domain `Account` built to hold one."""

from __future__ import annotations

from datetime import date
from typing import TypedDict

from app.payments.adapters.schemas import AccountOut
from app.payments.application.view_accounts import AccountRead
from app.payments.domain.account import Account, DepositRow, SaleRow
from app.payments.domain.customer_sales import CustomerSales
from app.shared.payment_method import PaymentMethodLabel

CASH = PaymentMethodLabel(1, "Cash", "banknote")
DAY = date(2026, 9, 1)


class _Row(TypedDict, total=False):
    kind: str
    is_partial: bool
    running_balance: float
    sale: dict[str, object]
    deposit: dict[str, object]
    payment: dict[str, object]


class _Dump(TypedDict):
    rows: list[_Row]


def _read(*rows: SaleRow | DepositRow) -> AccountRead:
    return AccountRead(
        account=Account(rows=tuple(rows), balance=70, owing_since=DAY, standing="owes"),
        age_days=0,
        still_owing=(),
        sales=CustomerSales(by_month=(), average_sale=None),
    )


def _dump(read: AccountRead) -> _Dump:
    dumped = AccountOut.of(read).model_dump(mode="json")
    rows = dumped["rows"]
    assert isinstance(rows, list)
    return _Dump(rows=rows)


def test_a_deposit_row_serialises_as_a_deposit_with_no_payment_and_its_sale_reads_deposit() -> None:
    sale = SaleRow(
        date=DAY,
        running_balance=100,
        standing="owes",
        sale_id=7,
        number=3,
        total=100,
        how_paid="deposit",
        payment_method=CASH,
    )
    deposit = DepositRow(
        date=DAY,
        running_balance=70,
        standing="owes",
        sale_id=7,
        amount=30,
        method=CASH,
        is_partial=True,
    )

    sale_out, deposit_out = _dump(_read(sale, deposit))["rows"]

    assert sale_out["kind"] == "sale"
    assert sale_out["sale"]["how_paid"] == "deposit"
    assert deposit_out["kind"] == "deposit"
    assert deposit_out["deposit"]["sale_id"] == 7
    assert deposit_out["deposit"]["amount"] == 30
    assert deposit_out["deposit"]["payment_method"] == {"id": 1, "name": "Cash", "icon": "banknote"}
    assert deposit_out["is_partial"] is True
    assert deposit_out["running_balance"] == 70
    assert "payment" not in deposit_out
    assert "id" not in deposit_out["deposit"]

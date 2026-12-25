"""`void_effect_of`, one test per row of the table of cases
(docs/product/void-effect.md), with no infrastructure. The 404 row is the router's."""

from __future__ import annotations

from dataclasses import replace
from datetime import UTC, date, datetime

import pytest

from app.sales.application.ports import BalanceAfter, SaleView, SaleViewCustomer
from app.sales.application.void_effect import OnTheSpotEffect, VoidEffect, void_effect_of
from app.sales.domain.sale import OnTheSpotPayment, Sale
from app.sales.domain.sale_bill import PaymentState, SalePayment
from app.shared.payment_method import PaymentMethodId, PaymentMethodLabel

DAY = date(2026, 6, 1)
CUSTOMER = SaleViewCustomer(3, "Juana", False)
PAID = SalePayment(PaymentState.PAID, 0, 3_000)
UNPAID = SalePayment(PaymentState.UNPAID, 3_000, 3_000)
OWES = BalanceAfter(1_000, "owes")


def _view(*, on_the_spot: int | None, customer: bool = True) -> SaleView:
    """A sale whose total is far from any amount paid on the spot here."""
    customer_id = CUSTOMER.id if customer else None
    payment = None
    if on_the_spot is not None:
        payment = OnTheSpotPayment(
            DAY,
            on_the_spot,
            PaymentMethodId(1),
            customer_id,
            label=PaymentMethodLabel(1, "Cash", "banknote"),
        )
    sale = Sale(
        date=DAY,
        customer_id=customer_id,
        shipping_charged=3_000,
        note=None,
        lines=(),
        payment=payment,
        recorded_at=datetime(2026, 6, 1, tzinfo=UTC),
        id=9,
        number=7,
    )
    return SaleView(sale, CUSTOMER if customer else None, (), None)


def test_irreconcilable_payment_facts_give_neither_figure() -> None:
    effect = void_effect_of(_view(on_the_spot=400), None, OWES)

    assert effect == VoidEffect(None, None)


def test_a_customers_sale_paid_on_the_spot_gives_the_amount_paid_and_the_balance() -> None:
    effect = void_effect_of(_view(on_the_spot=400), UNPAID, OWES)

    assert effect == VoidEffect(OnTheSpotEffect(400, "Cash"), OWES)


def test_a_customers_sale_with_no_on_the_spot_payment_gives_only_the_balance() -> None:
    zero = BalanceAfter(0, "settled")

    effect = void_effect_of(_view(on_the_spot=None), UNPAID, zero)

    assert effect == VoidEffect(None, zero)


def test_a_sale_without_a_customer_gives_only_its_on_the_spot_payment() -> None:
    effect = void_effect_of(_view(on_the_spot=3_000, customer=False), PAID, None)

    assert effect == VoidEffect(OnTheSpotEffect(3_000, "Cash"), None)


def test_a_sale_missing_from_the_ledger_gives_no_balance() -> None:
    effect = void_effect_of(_view(on_the_spot=3_000), PAID, None)

    assert effect == VoidEffect(OnTheSpotEffect(3_000, "Cash"), None)


def test_a_payment_without_its_method_label_is_refused() -> None:
    view = _view(on_the_spot=3_000)
    assert view.sale.payment is not None
    unlabelled = replace(
        view, sale=replace(view.sale, payment=replace(view.sale.payment, label=None))
    )

    with pytest.raises(AssertionError, match="a sale read for a screen labels its payment method"):
        void_effect_of(unlabelled, PAID, None)

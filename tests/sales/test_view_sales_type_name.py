"""The Customer type name on a listed sale, with no infrastructure: where the Customer
types switch is applied (`customer_type_name_shown`) and what a `SaleView` accepts."""

from datetime import UTC, date, datetime

import pytest

from app.sales.application.ports import SaleView, SaleViewCustomer
from app.sales.application.view_sales import customer_type_name_shown, listed_sale
from app.sales.domain.sale import Sale
from app.shared.pricing_settings import PricingSettings

OFF = PricingSettings(is_bulk_pricing=False, is_vip_customers=False)
ON = PricingSettings(is_bulk_pricing=False, is_vip_customers=True)
CUSTOMER = SaleViewCustomer(id=4, name="Ana", vip=False)


def _view(customer: SaleViewCustomer | None, type_name: str | None) -> SaleView:
    sale = Sale(
        date=date(2026, 6, 1),
        customer_id=None if customer is None else customer.id,
        shipping_charged=0,
        note=None,
        lines=(),
        payment=None,
        recorded_at=datetime(2026, 6, 1, tzinfo=UTC),
        id=1,
        number=1,
    )
    return SaleView(sale=sale, customer=customer, customer_type_name=type_name, lines=())


def test_a_sale_view_without_a_customer_rejects_a_type_name() -> None:
    with pytest.raises(ValueError, match="a sale without a customer has no customer type name"):
        _view(None, "Mayorista")


def test_the_name_is_hidden_with_customer_types_off() -> None:
    assert customer_type_name_shown(_view(CUSTOMER, "Mayorista"), OFF) is None


def test_the_name_shows_with_customer_types_on() -> None:
    assert customer_type_name_shown(_view(CUSTOMER, "Mayorista"), ON) == "Mayorista"


def test_no_type_is_no_name_with_customer_types_on() -> None:
    assert customer_type_name_shown(_view(CUSTOMER, None), ON) is None


def test_no_customer_is_no_name_with_customer_types_on() -> None:
    assert customer_type_name_shown(_view(None, None), ON) is None


def test_listed_sale_sets_the_name_through_the_switch() -> None:
    view = _view(CUSTOMER, "Mayorista")

    assert listed_sale(view, {}, ON).customer_type_name == "Mayorista"
    assert listed_sale(view, {}, OFF).customer_type_name is None

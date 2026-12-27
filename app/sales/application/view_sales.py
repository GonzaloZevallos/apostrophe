"""List and read sales, labelled with what a screen needs (docs/adr/0011); nothing
here writes."""

from collections.abc import Mapping
from dataclasses import dataclass
from datetime import date

from app.sales.application.errors import SaleNotFound
from app.sales.application.ports import (
    BusinessNames,
    CustomerSettlement,
    LineCost,
    LineCosts,
    OwingSales,
    PricingSettingsReader,
    SaleView,
    SaleViews,
)
from app.sales.application.sale_bill import sale_bill_of, view_payment
from app.sales.application.void_effect import VoidEffect, void_effect_of
from app.sales.domain.sale_bill import SaleBill, SalePayment
from app.shared.pricing_settings import PricingSettings
from app.shared.unit import QuantityByUnit


def get_sale(views: SaleViews, sale_id: int) -> SaleView:
    view = views.get_view(sale_id)
    if view is None:
        raise SaleNotFound()
    return view


@dataclass(frozen=True)
class SaleDetail:
    """What `GET /sales/{id}` shows: the labelled sale, each line's cost of goods,
    whether settlement still shows it as owed, its Payment state (`None` when its
    payment facts cannot be reconciled), its sale bill (`None` in the same case) and its
    Void effect (both figures `None` in that case)."""

    view: SaleView
    costs: list[LineCost]
    still_owing: bool
    payment: SalePayment | None
    bill: SaleBill | None
    total_quantity_by_unit: QuantityByUnit
    void_effect: VoidEffect


def get_sale_detail(
    views: SaleViews,
    line_costs: LineCosts,
    owing_sales: OwingSales,
    business_names: BusinessNames,
    sale_id: int,
) -> SaleDetail:
    """`GET /sales/{id}`'s own read (ADR-0009): the labelled sale together with each
    line's cost of goods, allocated fresh from the stock lots as they stand now, and
    its `still_owing`, its Payment state, its sale bill and its Void effect, all from
    one `settlement_of` read — none for a sale without a customer, which settlement
    never sees."""
    view = get_sale(views, sale_id)
    costs = line_costs.for_sale(view.sale)
    settlement = CustomerSettlement(0, {})
    if view.customer is not None:
        settlement = owing_sales.settlement_of(view.customer.id, without_sale_id=sale_id)
    still_owing, payment = _payment_facts(view, settlement.still_owed)
    bill = sale_bill_of(view, payment, settlement.balance, business_names)
    by_unit = QuantityByUnit((line.unit, line.line.quantity) for line in view.lines)
    effect = void_effect_of(view, payment, settlement.without_sale)
    return SaleDetail(view, costs, still_owing, payment, bill, by_unit, effect)


@dataclass(frozen=True)
class ListedSale:
    """A labelled sale with what settlement says of it: whether it is still owing
    (Sales still owing) and its Payment state, `None` when its payment facts cannot be
    reconciled, and its customer's type name as the Customer types switch lets it
    show."""

    view: SaleView
    still_owing: bool
    payment: SalePayment | None
    customer_type_name: str | None


def customer_type_name_shown(view: SaleView, settings: PricingSettings) -> str | None:
    """The customer's type name a Sales list row shows: only with the Customer types
    switch on and a customer on the sale. The one place the switch is applied to the
    name; the adapter reads it whatever the switch says."""
    if not settings.is_vip_customers or view.customer is None:
        return None
    return view.customer_type_name


def _payment_facts(view: SaleView, owed: Mapping[int, int]) -> tuple[bool, SalePayment | None]:
    """`owed` is settlement's map for the sale's customer; both facts come from it."""
    still_owed = None if view.sale.id is None else owed.get(view.sale.id)
    return (still_owed or 0) > 0, view_payment(view, still_owed)


def listed_sale(view: SaleView, owed: Mapping[int, int], settings: PricingSettings) -> ListedSale:
    still_owing, payment = _payment_facts(view, owed)
    return ListedSale(view, still_owing, payment, customer_type_name_shown(view, settings))


def read_sale(
    view: SaleView, owing_sales: OwingSales, pricing_settings: PricingSettingsReader
) -> ListedSale:
    """One sale read back after a write: one `settlement_of` read, none for a sale
    with no customer, and one read of the pricing settings."""
    settings = pricing_settings.current()
    owed: Mapping[int, int] = {}
    if view.customer is not None:
        owed = owing_sales.settlement_of(view.customer.id).still_owed
    return listed_sale(view, owed, settings)


def list_sales(
    views: SaleViews,
    owing_sales: OwingSales,
    pricing_settings: PricingSettingsReader,
    date_from: date | None,
    date_to: date | None,
) -> list[ListedSale]:
    """The sales of a period, each with its Payment state, from one `owed_of` read for
    the listed customers and one read of the pricing settings; a sale whose facts
    cannot be reconciled carries `None` and the others are unaffected."""
    settings = pricing_settings.current()
    listed = views.list_views(date_from, date_to)
    customer_ids = [view.customer.id for view in listed if view.customer is not None]
    owed = owing_sales.owed_of(customer_ids)
    return [listed_sale(view, owed, settings) for view in listed]

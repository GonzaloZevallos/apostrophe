"""The HTTP shapes of a sale. Bare: no pydantic length or value constraint, so every
rule stays the domain's and its message is a fixed string (ADR-0005). Quantity are typed
`Decimal` here and become `Quantity` only through `Quantity.of`, at the router."""

import re
from datetime import date
from decimal import Decimal
from typing import Annotated, Any, Literal

from pydantic import BaseModel, BeforeValidator, ConfigDict, Field

from app.money_schema import MoneyAmount, MoneyOut
from app.payments.adapters.schemas import PaymentMethodLabelOut
from app.products.adapters.schemas import QuantityOut
from app.sales.application.ports import (
    BalanceAfter,
    LineCost,
    SaleView,
    SaleViewCustomer,
    SaleViewLine,
    Standing,
)
from app.sales.application.suggest_for_new_sale import NewSaleSuggestionIds
from app.sales.application.view_sales import SaleDetail
from app.sales.application.void_effect import OnTheSpotEffect, VoidEffect
from app.sales.domain.pricing import PricingRule
from app.sales.domain.sale import Sale
from app.sales.domain.sale_bill import (
    BillPayment,
    BillRule,
    BillState,
    PaymentState,
    SaleBill,
    SaleBillLine,
    SalePayment,
)
from app.shared.unit import Unit


class PaidIn(BaseModel):
    """Money received on the spot, with the method the business chose
    (docs/adr/20261111-payment-methods-by-id)."""

    kind: Literal["paid"]
    payment_method_id: int


class OwingIn(BaseModel):
    kind: Literal["owing"]


# The `kind` union exists only here: the domain sees a method id or a left-owing flag.
PaymentIn = Annotated[PaidIn | OwingIn, Field(discriminator="kind")]
# "Owing" and "none" are adapter-only words for a sale with no `OnTheSpotPayment`.
PaymentOut = Literal["paid", "owing", "none"]

# `SaleIn.date` and `SaleOut.date` name the sale's own date; a bare `date` inside
# either class body would otherwise resolve to the field, not the type (same trap as
# `app.sales.domain.sale.SaleDate`).
SaleDate = date


class LineIn(BaseModel):
    product_id: int
    quantity: Decimal
    gift: bool = False
    special_price: MoneyAmount | None = None


class SaleIn(BaseModel):
    date: SaleDate | None = None
    customer_id: int | None = None
    shipping_charged: MoneyAmount = Decimal(0)
    note: str | None = None
    # Optional (docs/adr/0011): omitted means no method and not left owing, so a $0
    # sale can be sent with no payment at all and `sale.payment_required` is
    # reachable. `"owing"` keeps its own meaning.
    payment: PaymentIn | None = None
    lines: list[LineIn]
    # Optional: with it, a repeated save of this Sale in progress records one Sale
    # (CONTEXT.md: Save key). Its rule is `SaveKey`'s alone.
    save_key: str | None = None


class AssignCustomerIn(BaseModel):
    customer_id: int


class SaleCustomerOut(BaseModel):
    id: int
    name: str
    vip: bool

    @classmethod
    def of(cls, customer: SaleViewCustomer) -> "SaleCustomerOut":
        return cls(id=customer.id, name=customer.name, vip=customer.vip)


class SaleListCustomerOut(SaleCustomerOut):
    """The customer on a Sales list row: the detail's customer plus the Customer
    type's current name, `None` when the Customer types switch is off, the sale has no
    customer or the customer has no type. Only `SaleOut.customer` uses it."""

    type_name: str | None

    @classmethod
    def listed(cls, customer: SaleViewCustomer, type_name: str | None) -> "SaleListCustomerOut":
        return cls(id=customer.id, name=customer.name, vip=customer.vip, type_name=type_name)


class SaleLineOut(BaseModel):
    product_id: int
    product_name: str
    quantity: QuantityOut
    unit: Unit
    pricing_rule: PricingRule
    customer_type_name: str | None
    price_per_gram: MoneyOut
    line_total: MoneyOut

    @classmethod
    def of(cls, view_line: SaleViewLine) -> "SaleLineOut":
        line = view_line.line
        return cls(
            product_id=line.variety_id,
            product_name=view_line.variety_name,
            quantity=line.quantity.as_decimal(),
            unit=view_line.unit,
            pricing_rule=line.pricing_rule,
            customer_type_name=line.customer_type_name,
            price_per_gram=Decimal(line.price_per_gram),
            line_total=Decimal(line.line_total),
        )


class SaleOut(BaseModel):
    id: int
    number: int
    date: SaleDate
    customer: SaleListCustomerOut | None
    shipping_charged: MoneyOut
    note: str | None
    payment: PaymentOut
    payment_method: PaymentMethodLabelOut | None
    total: MoneyOut
    lines: list[SaleLineOut]
    still_owing: bool
    payment_state: PaymentState | None
    still_owed: MoneyOut | None
    paid: MoneyOut | None

    @classmethod
    def of(
        cls,
        view: SaleView,
        still_owing: bool,
        payment: SalePayment | None,
        customer_type_name: str | None,
    ) -> "SaleOut":
        sale = view.sale
        assert sale.id is not None, "only stored sales go out"
        return cls(
            id=sale.id,
            number=view.number,
            date=sale.date,
            customer=None
            if view.customer is None
            else SaleListCustomerOut.listed(view.customer, customer_type_name),
            shipping_charged=Decimal(sale.shipping_charged),
            note=sale.note,
            payment=_payment_out(sale),
            payment_method=_method_out(sale),
            total=Decimal(sale.total),
            lines=[SaleLineOut.of(line) for line in view.lines],
            still_owing=still_owing,
            payment_state=_state_out(payment),
            still_owed=_owed_out(payment),
            paid=_paid_out(payment),
        )


def _money_or_none(units: int | None) -> Decimal | None:
    return None if units is None else Decimal(units)


def _state_out(payment: SalePayment | None) -> PaymentState | None:
    return None if payment is None else payment.state


def _owed_out(payment: SalePayment | None) -> Decimal | None:
    return None if payment is None else Decimal(payment.still_owed)


def _paid_out(payment: SalePayment | None) -> Decimal | None:
    if payment is None or payment.paid is None:
        return None
    return Decimal(payment.paid)


def _method_out(sale: Sale) -> PaymentMethodLabelOut | None:
    if sale.payment is None or sale.payment.label is None:
        return None
    return PaymentMethodLabelOut.of(sale.payment.label)


def _payment_out(sale: Sale) -> PaymentOut:
    if sale.payment is not None:
        return "paid"
    return "none" if sale.total <= 0 else "owing"


class LineCostOut(BaseModel):
    """A sale line's cost of goods (ADR-0009): `costed` is `None` exactly when none of
    the line's grams is costed yet; `pending_quantity` is the part with no lot behind it,
    never folded into `costed` as a $0 cost."""

    costed: MoneyOut | None
    pending_quantity: QuantityOut

    @classmethod
    def of(cls, cost: LineCost) -> "LineCostOut":
        return cls(
            costed=_money_or_none(cost.costed), pending_quantity=cost.pending_quantity.as_decimal()
        )


class SaleLineDetailOut(SaleLineOut):
    """`SaleLineOut`'s fields plus the line's cost of goods (ADR-0009)."""

    cost: LineCostOut

    @classmethod
    def detailed(cls, view_line: SaleViewLine, cost: LineCost) -> "SaleLineDetailOut":
        return cls(**SaleLineOut.of(view_line).model_dump(), cost=LineCostOut.of(cost))


class BillPaymentOut(BaseModel):
    model_config = ConfigDict(extra="forbid")

    state: BillState
    still_owed: MoneyOut | None
    paid: MoneyOut | None

    @classmethod
    def of(cls, payment: BillPayment) -> "BillPaymentOut":
        return cls(
            state=payment.state,
            still_owed=_money_or_none(payment.still_owed),
            paid=_money_or_none(payment.paid),
        )


class SaleBillLineOut(BaseModel):
    model_config = ConfigDict(extra="forbid")

    product: str
    quantity: QuantityOut
    unit: Unit
    amount: MoneyOut
    rule: BillRule | None
    unit_price: MoneyOut | None

    @classmethod
    def of(cls, line: SaleBillLine) -> "SaleBillLineOut":
        return cls(
            product=line.product,
            quantity=line.quantity.as_decimal(),
            unit=line.unit,
            amount=Decimal(line.amount),
            rule=line.rule,
            unit_price=_money_or_none(line.unit_price),
        )


class SaleBillOut(BaseModel):
    """The facts a seller may share with a sale's customer (CONTEXT.md: Sale bill),
    closed: no field for the note, the customer, any id, the VIP flag, cost or margin. The
    Sale number is not an id: it is the seller's own count, the same one the detail shows."""

    model_config = ConfigDict(extra="forbid")

    business_name: str
    number: int
    date: SaleDate
    shipping_charged: MoneyOut
    total: MoneyOut
    lines: list[SaleBillLineOut]
    payment: BillPaymentOut
    balance: MoneyOut | None

    @classmethod
    def of(cls, bill: SaleBill) -> "SaleBillOut":
        return cls(
            business_name=bill.business_name,
            number=bill.number,
            date=bill.date,
            shipping_charged=Decimal(bill.shipping_charged),
            total=Decimal(bill.total),
            lines=[SaleBillLineOut.of(line) for line in bill.lines],
            payment=BillPaymentOut.of(bill.payment),
            balance=_money_or_none(bill.balance),
        )


class QuantityOfUnitOut(BaseModel):
    unit: Unit
    quantity: QuantityOut


class OnTheSpotEffectOut(BaseModel):
    amount: MoneyOut
    method: str

    @classmethod
    def of(cls, effect: OnTheSpotEffect) -> "OnTheSpotEffectOut":
        return cls(amount=Decimal(effect.amount), method=effect.method)


class BalanceAfterOut(BaseModel):
    balance: MoneyOut
    standing: Standing

    @classmethod
    def of(cls, after: BalanceAfter) -> "BalanceAfterOut":
        return cls(balance=Decimal(after.balance), standing=after.standing)


class VoidEffectOut(BaseModel):
    """What Voiding the sale would do to the money (CONTEXT.md: Void effect); a figure
    that cannot be given is `null`."""

    on_the_spot: OnTheSpotEffectOut | None
    balance_after: BalanceAfterOut | None

    @classmethod
    def of(cls, effect: VoidEffect) -> "VoidEffectOut":
        spot, after = effect.on_the_spot, effect.balance_after
        return cls(
            on_the_spot=None if spot is None else OnTheSpotEffectOut.of(spot),
            balance_after=None if after is None else BalanceAfterOut.of(after),
        )


class SaleDetailOut(BaseModel):
    """`GET /sales/{id}`'s own shape, never the list's: the same labelled read shape as
    `SaleOut` (docs/adr/0011), plus each line's cost of goods, allocated fresh on this
    one read (ADR-0009), so `SaleOut` — used by the list and by every write — never
    allocates."""

    id: int
    number: int
    date: SaleDate
    customer: SaleCustomerOut | None
    shipping_charged: MoneyOut
    note: str | None
    payment: PaymentOut
    payment_method: PaymentMethodLabelOut | None
    total: MoneyOut
    lines: list[SaleLineDetailOut]
    total_quantity: QuantityOut
    total_quantity_by_unit: list[QuantityOfUnitOut]
    still_owing: bool
    payment_state: PaymentState | None
    still_owed: MoneyOut | None
    paid: MoneyOut | None
    bill: SaleBillOut | None
    void_effect: VoidEffectOut

    @classmethod
    def of(cls, detail: SaleDetail) -> "SaleDetailOut":
        view, costs = detail.view, detail.costs
        sale = view.sale
        assert sale.id is not None, "only stored sales go out"
        assert len(costs) == len(view.lines), "one LineCost per line, in the same order"
        return cls(
            id=sale.id,
            number=view.number,
            date=sale.date,
            customer=None if view.customer is None else SaleCustomerOut.of(view.customer),
            shipping_charged=Decimal(sale.shipping_charged),
            note=sale.note,
            payment=_payment_out(sale),
            payment_method=_method_out(sale),
            total=Decimal(sale.total),
            lines=[
                SaleLineDetailOut.detailed(line, cost)
                for line, cost in zip(view.lines, costs, strict=True)
            ],
            total_quantity=sale.total_quantity.as_decimal(),
            total_quantity_by_unit=[
                QuantityOfUnitOut(unit=unit, quantity=quantity.as_decimal())
                for unit, quantity in detail.total_quantity_by_unit.items()
            ],
            still_owing=detail.still_owing,
            payment_state=_state_out(detail.payment),
            still_owed=_owed_out(detail.payment),
            paid=_paid_out(detail.payment),
            bill=None if detail.bill is None else SaleBillOut.of(detail.bill),
            void_effect=VoidEffectOut.of(detail.void_effect),
        )


class ReturnedQuantityOut(BaseModel):
    product_id: int
    quantity: QuantityOut


class DeleteSaleOut(BaseModel):
    """`DELETE /sales/{id}`'s own response: the quantity returned per product, summed from
    the sale's own lines and sorted by `product_id`."""

    returned: list[ReturnedQuantityOut]


_ISO_DAY = re.compile(r"^\d{4}-\d{2}-\d{2}$")


def _strict_day(raw: Any) -> date:
    """`YYYY-MM-DD` and nothing else: `date` alone also takes `20261119`, `2026-W47-4`
    and a timestamp. The message names the rule, never the value (ADR-0005)."""
    if not isinstance(raw, str) or _ISO_DAY.match(raw) is None:
        raise ValueError("a day is written YYYY-MM-DD")
    try:
        return date.fromisoformat(raw)
    except ValueError:
        raise ValueError("a day is written YYYY-MM-DD") from None


StrictDay = Annotated[date, BeforeValidator(_strict_day)]


class SuggestionsOut(BaseModel):
    """Ids only (docs/product/sales.md, New sale suggestions): never a name, a price or
    an amount."""

    recent_customer_ids: list[int]
    most_sold_product_ids: list[int]
    last_payment_method_id: int | None

    @classmethod
    def of(cls, ids: NewSaleSuggestionIds) -> "SuggestionsOut":
        return cls(
            recent_customer_ids=ids.recent_customer_ids,
            most_sold_product_ids=ids.most_sold_product_ids,
            last_payment_method_id=ids.last_payment_method_id,
        )

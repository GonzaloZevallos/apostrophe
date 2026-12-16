"""The `Sale` aggregate (CONTEXT.md: Sale, Sale line, Sale without a customer, Gift,
Special price, Shipping charged, Note; ADR-0003).

`Sale` is the one root: lines and the on-the-spot payment are built with it, by
`Sale.record`, and never assembled piecemeal. Every line's price per gram and pricing
rule are computed once, there, and stored; nothing later recomputes them (docs/adr/0003).
"""

from __future__ import annotations

from collections.abc import Sequence
from dataclasses import dataclass, replace
from datetime import date, datetime
from typing import ClassVar

from app.sales.domain.pricing import (
    CustomerTypeFact,
    PriceQuote,
    PricingRule,
    SaleRuleBroken,
    bulk_basis,
    price_line,
)
from app.shared.payment_method import PaymentMethodId, PaymentMethodLabel
from app.shared.pricing_settings import PricingSettings
from app.shared.quantity import Quantity
from app.shared.unit import QuantityByUnit, Unit

NOTE_MAX_LENGTH = 200

# `Sale.date` names the field CONTEXT.md gives a sale (its own date); every other use
# of the `date` type inside this class refers to this alias instead, since a bare
# `date` inside the class body would otherwise resolve to that field, not the type.
SaleDate = date


class NoLines(SaleRuleBroken):
    code: ClassVar[str] = "sale.lines_missing"

    def __init__(self) -> None:
        super().__init__("a sale needs at least one line")


class SaleDateInFuture(SaleRuleBroken):
    code: ClassVar[str] = "sale.date_in_future"

    def __init__(self) -> None:
        super().__init__("a sale cannot be dated in the future")


class NegativeShipping(SaleRuleBroken):
    code: ClassVar[str] = "sale.shipping_negative"

    def __init__(self) -> None:
        super().__init__("shipping charged cannot be negative")


class NoteTooLong(SaleRuleBroken):
    code: ClassVar[str] = "sale.note_too_long"

    def __init__(self) -> None:
        super().__init__(f"a note has at most {NOTE_MAX_LENGTH} characters")


class PaymentRequired(SaleRuleBroken):
    code: ClassVar[str] = "sale.payment_required"

    def __init__(self) -> None:
        super().__init__("a sale needs a payment method, or to be left owing")


class OwingWithoutCustomer(SaleRuleBroken):
    code: ClassVar[str] = "sale.owing_without_customer"

    def __init__(self) -> None:
        super().__init__("a sale left owing needs a customer")


class UnknownVariety(LookupError):
    """Missing and foreign stay indistinguishable (docs/adr/0011): a variety that does
    not exist in this business, registered under 404 like `SaleNotFound`."""

    code: ClassVar[str] = "sale.variety_not_found"

    def __init__(self) -> None:
        super().__init__("the variety does not exist")


class UnknownCustomer(LookupError):
    """Missing and foreign stay indistinguishable (docs/adr/0011): a customer that
    does not exist in this business, registered under 404 like `SaleNotFound`."""

    code: ClassVar[str] = "sale.customer_not_found"

    def __init__(self) -> None:
        super().__init__("the customer does not exist")


class CustomerAlreadyAssigned(SaleRuleBroken):
    code: ClassVar[str] = "sale.customer_already_assigned"

    def __init__(self) -> None:
        super().__init__("the sale already has a customer")


@dataclass(frozen=True)
class CustomerFact:
    """What `CustomerFacts.get` answers for a customer who exists in the business."""

    id: int
    customer_type: CustomerTypeFact | None


@dataclass(frozen=True)
class SaleLine:
    """One variety and its grams within a sale (CONTEXT.md: Sale line), with the price
    per gram it was sold at, the rule that priced it, and the authoritative line total."""

    variety_id: int
    quantity: Quantity
    pricing_rule: PricingRule
    price_per_gram: int
    line_total: int
    id: int | None = None
    # The customer type that priced the line and a copy of its name, written once when the
    # line is created and set exactly when the rule is `"type"` (docs/adr/0059).
    customer_type_id: int | None = None
    customer_type_name: str | None = None

    def __post_init__(self) -> None:
        # These never fail from `Sale.record` (`price_line` already enforces them);
        # they guard the persistence adapter, which rebuilds a `SaleLine` straight
        # from a stored row with no pricing pass in between.
        assert self.quantity.is_positive, "a sale line always has grams above zero"
        assert self.price_per_gram >= 0, "a sale line's price per gram is never negative"
        assert self.line_total >= 0, "a sale line's total is never negative"
        if self.pricing_rule is PricingRule.CUSTOMER_TYPE:
            assert self.customer_type_id is not None, "a type line records its type"
            assert self.customer_type_name is not None, "a type line copies its type's name"


@dataclass(frozen=True)
class OnTheSpotPayment:
    """Money received on the sale's date, paid in full (CONTEXT.md: Payment). Its
    customer always equals its sale's customer, including after `assign_customer`."""

    paid_on: date
    amount: int
    method: PaymentMethodId
    customer_id: int | None
    id: int | None = None
    # Set only by the views (the method's current name and icon); a write never carries it.
    label: PaymentMethodLabel | None = None

    def __post_init__(self) -> None:
        assert self.amount > 0, "an on-the-spot payment is always for a positive amount"


@dataclass(frozen=True)
class LineRequest:
    """One line as asked for recording, together with its already-resolved current
    price quote (`PriceBook.for_variety(...).current`, or `None` with no price that
    day). Reference resolution (does the variety exist) happens before this is built.
    `unit` is the Unit of the Product whose pricing gave the quote and has no default: the
    Bulk basis is per Unit, so a line without one cannot be compared with any minimum."""

    variety_id: int
    quantity: Quantity
    quote: PriceQuote | None
    unit: Unit
    gift: bool = False
    special_price: int | None = None

    # No `__post_init__` here: a non-positive `grams` (and the other pricing rules)
    # must still reach `price_line` via `Sale.record` and come back as the matching
    # `SaleRuleBroken` (422), never as an `AssertionError` raised at construction.


@dataclass
class Sale:
    """The aggregate root (CONTEXT.md: Sale): a date, at most one customer, shipping
    charged, an optional note, one or more lines and an optional on-the-spot payment.
    `total` is always the sum of the stored line totals plus shipping charged — never
    recomputed from price times grams."""

    date: date
    customer_id: int | None
    shipping_charged: int
    note: str | None
    lines: tuple[SaleLine, ...]
    payment: OnTheSpotPayment | None
    recorded_at: datetime
    id: int | None = None
    # The Sale number (CONTEXT.md): `None` before saving, like `id`; given by the store.
    number: int | None = None

    @property
    def total(self) -> int:
        return sum((line.line_total for line in self.lines), 0) + self.shipping_charged

    @property
    def total_quantity(self) -> Quantity:
        """Every line's grams summed, gifts included (sales.md: a sale's delete
        confirmation and its Deshacer name the grams returning to stock)."""
        total = Quantity(0)
        for line in self.lines:
            total = total + line.quantity
        return total

    def assign_customer(self, customer_id: int) -> None:
        """Only on a sale that has none (CONTEXT.md: Sale without a customer): a
        sale's customer is never replaced, and its payment's customer always follows."""
        if self.customer_id is not None:
            raise CustomerAlreadyAssigned()
        self.customer_id = customer_id
        if self.payment is not None:
            self.payment = replace(self.payment, customer_id=customer_id)

    @classmethod
    def record(
        cls,
        *,
        sale_date: SaleDate,
        today: SaleDate,
        customer_id: int | None,
        customer: CustomerFact | None,
        settings: PricingSettings,
        shipping_charged: int,
        note: str | None,
        lines: Sequence[LineRequest],
        method: PaymentMethodId | None,
        left_owing: bool,
        recorded_at: datetime,
    ) -> Sale:
        """Build and validate a whole sale at once (ADR-0003): every reference is
        already resolved by the caller (`customer` is the fact for `customer_id`,
        each line's `quote` is that variety's current price on `sale_date`). Refuses
        whole, never half-built, on the first rule broken."""
        if sale_date > today:
            raise SaleDateInFuture()
        if not lines:
            raise NoLines()
        if shipping_charged < 0:
            raise NegativeShipping()

        trimmed_note = note.strip() if note is not None else None
        if trimmed_note == "":
            trimmed_note = None
        if trimmed_note is not None and len(trimmed_note) > NOTE_MAX_LENGTH:
            raise NoteTooLong()

        customer_type = customer.customer_type if customer is not None else None
        # The Bulk basis is the whole Sale's per Unit, taken once over the lines as received
        # and before any is priced; `price_line` is still the only place that refuses.
        basis = bulk_basis(lines)
        priced_lines = tuple(
            cls._price(request, customer_type=customer_type, settings=settings, basis=basis)
            for request in lines
        )
        total = sum((line.line_total for line in priced_lines), 0) + shipping_charged

        payment = cls._payment(
            total=total,
            sale_date=sale_date,
            customer_id=customer_id,
            method=method,
            left_owing=left_owing,
        )

        return cls(
            date=sale_date,
            customer_id=customer_id,
            shipping_charged=shipping_charged,
            note=trimmed_note,
            lines=priced_lines,
            payment=payment,
            recorded_at=recorded_at,
        )

    @staticmethod
    def _price(
        request: LineRequest,
        *,
        customer_type: CustomerTypeFact | None,
        settings: PricingSettings,
        basis: QuantityByUnit,
    ) -> SaleLine:
        priced = price_line(
            gift=request.gift,
            special_price=request.special_price,
            customer_type=customer_type,
            settings=settings,
            quote=request.quote,
            quantity=request.quantity,
            bulk_basis=basis.of(request.unit),
        )
        return SaleLine(
            variety_id=request.variety_id,
            quantity=request.quantity,
            pricing_rule=priced.rule,
            price_per_gram=priced.price_per_gram,
            line_total=priced.line_total,
            customer_type_id=None if priced.customer_type is None else priced.customer_type.id,
            customer_type_name=(
                None if priced.customer_type is None else priced.customer_type.name
            ),
        )

    @staticmethod
    def _payment(
        *,
        total: int,
        sale_date: SaleDate,
        customer_id: int | None,
        method: PaymentMethodId | None,
        left_owing: bool,
    ) -> OnTheSpotPayment | None:
        if total <= 0:
            return None
        if method is not None:
            return OnTheSpotPayment(
                paid_on=sale_date, amount=total, method=method, customer_id=customer_id
            )
        if left_owing:
            if customer_id is None:
                raise OwingWithoutCustomer()
            return None
        raise PaymentRequired()

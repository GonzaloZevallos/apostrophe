"""How a sale line is priced (CONTEXT.md: Pricing rule, Bulk price, Bulk minimum; ADR-0003).

Gift wins, then special price; otherwise the lowest of the rules that apply: list,
bulk (Precio por cantidad on and the Sale's Bulk basis reaches the line's own bulk
minimum) and the customer type's price (Customer types on, a customer with a type and a
price for it) — always from the variety's current price on the sale's date
(docs/adr/0034, docs/adr/0059).

The Bulk basis is the quantity of the whole Sale that can reach a bulk price, per Unit:
`bulk_basis` adds, in exact hundredths and never rounded or converted, the lines that are
not a Gift, have no Special price, whose quote has a bulk price and whose quantity is
above 0, grouped by the line's Unit (the owner's decision of 2026-12-08: Units never count
toward each other's Bulk minimum). Each line is then compared with its own variety's bulk
minimum, using the basis of its own Unit only; its total and special rate still use its
own quantity.

`line_total` and `special_rate` are the only two roundings anywhere in sales, both half
up and both through `round_half_up_to_units`: no `round()`, `float` or `Decimal.quantize`
in a sales money path.
"""

from __future__ import annotations

from collections.abc import Iterable
from dataclasses import dataclass
from enum import StrEnum
from fractions import Fraction
from typing import ClassVar, Protocol

from app.shared.money import round_half_up_to_units
from app.shared.pricing_settings import PricingSettings
from app.shared.quantity import Quantity
from app.shared.unit import QuantityByUnit, Unit


class SaleRuleBroken(ValueError):
    """A rule of sales was broken; the message says which, never the data."""

    code: ClassVar[str] = "sale.rule_broken"


class InvalidPriceQuote(SaleRuleBroken):
    code: ClassVar[str] = "sale.price_quote_invalid"

    def __init__(self) -> None:
        super().__init__("that is not a valid price quote")


class NonPositiveQuantity(SaleRuleBroken):
    # Distinct from the shared `grams.invalid` (not a number, or more than two
    # decimals): this is a sale rule, grams that parsed fine but are not above zero.
    code: ClassVar[str] = "sale.grams_invalid"

    def __init__(self) -> None:
        super().__init__("a line needs a quantity above zero")


class GiftWithSpecialPrice(SaleRuleBroken):
    code: ClassVar[str] = "sale.gift_with_special_price"

    def __init__(self) -> None:
        super().__init__("a line cannot be both a gift and have a special price")


class InvalidSpecialPrice(SaleRuleBroken):
    code: ClassVar[str] = "sale.special_price_invalid"

    def __init__(self) -> None:
        super().__init__("a special price must be above zero")


class NoPriceThatDay(SaleRuleBroken):
    code: ClassVar[str] = "sale.no_price_that_day"

    def __init__(self) -> None:
        super().__init__("the variety has no price on the sale's date")


class PricingRule(StrEnum):
    LIST = "list"
    BULK = "bulk"
    # Stored lines recorded before customer types priced them keep `vip`; it is never
    # produced again (docs/adr/0059).
    VIP = "vip"
    CUSTOMER_TYPE = "type"
    GIFT = "gift"
    SPECIAL = "special"


@dataclass(frozen=True)
class BulkQuote:
    """A variety's bulk price and the grams it applies from (CONTEXT.md: Bulk price,
    Bulk minimum)."""

    price: int
    minimum: Quantity

    def __post_init__(self) -> None:
        if self.price <= 0:
            raise InvalidPriceQuote()
        if not self.minimum.is_positive:
            raise InvalidPriceQuote()


@dataclass(frozen=True)
class CustomerTypeFact:
    """A customer's type as pricing needs it: its id and its name now, which a line
    copies when it is priced by that type (docs/adr/0059)."""

    id: int
    name: str


@dataclass(frozen=True)
class PriceQuote:
    """A variety's current price on some date (CONTEXT.md: Current price): a list
    price, and optionally a bulk price lower than it and the asked customer type's price
    lower than it. The type price is never compared with the bulk price; `None` means
    the type has no price."""

    list_price: int
    bulk: BulkQuote | None = None
    type_price: int | None = None

    def __post_init__(self) -> None:
        if self.list_price <= 0:
            raise InvalidPriceQuote()
        if self.bulk is not None and self.bulk.price >= self.list_price:
            raise InvalidPriceQuote()
        if self.type_price is not None and not 0 < self.type_price < self.list_price:
            raise InvalidPriceQuote()


@dataclass(frozen=True)
class VarietyPricing:
    """What `PriceBook.for_variety` answers for a variety that exists in the business:
    its current price on the asked date, or `None` when it has none that day."""

    variety_id: int
    current: PriceQuote | None
    unit: Unit


def line_total(price_per_gram: int, quantity: Quantity) -> int:
    """`price_per_gram x grams`, rounded to the whole peso, half up (PM clarification,
    round 1)."""
    return round_half_up_to_units(price_per_gram * quantity.units)


def special_rate(total: int, quantity: Quantity) -> int:
    """The price per gram implied by a special price's whole-peso total, half up. This
    figure is stored for reference only: it never feeds back into a total (ADR-0003)."""
    return round_half_up_to_units(Fraction(total) / quantity.units)


@dataclass(frozen=True)
class LinePricing:
    rule: PricingRule
    price_per_gram: int
    line_total: int
    customer_type: CustomerTypeFact | None = None


class BulkBasisLine(Protocol):
    """What `bulk_basis` reads of a line. Read-only members, so a frozen dataclass such
    as `LineRequest` satisfies it."""

    @property
    def gift(self) -> bool: ...

    @property
    def special_price(self) -> int | None: ...

    @property
    def quote(self) -> PriceQuote | None: ...

    @property
    def quantity(self) -> Quantity: ...

    @property
    def unit(self) -> Unit: ...


def bulk_basis(lines: Iterable[BulkBasisLine]) -> QuantityByUnit:
    """The Bulk basis of a Sale, per Unit: the quantities of its lines that are not a
    Gift, have no Special price, whose quote has a bulk price and whose quantity is above
    0, added in exact hundredths within each line's Unit and never converted between
    Units. A line is compared with `basis.of(its own Unit)`. It ignores the pricing
    switches on purpose (`price_line` applies them) and never raises: a line that cannot
    count adds nothing."""
    counted: list[tuple[Unit, Quantity]] = []
    for line in lines:
        quote = line.quote
        if (
            not line.gift
            and line.special_price is None
            and quote is not None
            and quote.bulk is not None
            and line.quantity.hundredths > 0
        ):
            counted.append((line.unit, line.quantity))
    return QuantityByUnit(counted)


def price_line(
    *,
    gift: bool,
    special_price: int | None,
    customer_type: CustomerTypeFact | None,
    settings: PricingSettings,
    quote: PriceQuote | None,
    quantity: Quantity,
    bulk_basis: Quantity,
) -> LinePricing:
    """Price one sale line. Refuses grams <= 0, a gift combined with a special price,
    a special price <= 0, and a missing quote with no special price to replace it.
    `bulk_basis` is the Sale's basis for this line's own Unit (`bulk_basis(...).of(unit)`);
    it only decides the bulk rule.

    Otherwise the lowest applicable rule names the line; a type price that ties with the
    bulk price is stored as the customer type, and any other strictly lowest rule keeps
    its name. A line priced by the type carries it, to be copied onto the line."""
    if not quantity.is_positive:
        raise NonPositiveQuantity()
    if gift and special_price is not None:
        raise GiftWithSpecialPrice()
    if gift:
        return LinePricing(PricingRule.GIFT, 0, 0)
    if special_price is not None:
        if special_price <= 0:
            raise InvalidSpecialPrice()
        return LinePricing(
            PricingRule.SPECIAL, special_rate(special_price, quantity), special_price
        )
    if quote is None:
        raise NoPriceThatDay()
    # Candidates in the order a tie is settled: customer type, then bulk, then list.
    candidates: list[tuple[PricingRule, int]] = []
    if settings.is_vip_customers and customer_type is not None and quote.type_price is not None:
        candidates.append((PricingRule.CUSTOMER_TYPE, quote.type_price))
    if (
        settings.is_bulk_pricing
        and quote.bulk is not None
        and bulk_basis.hundredths >= quote.bulk.minimum.hundredths
    ):
        candidates.append((PricingRule.BULK, quote.bulk.price))
    candidates.append((PricingRule.LIST, quote.list_price))
    rule, price = min(candidates, key=lambda candidate: candidate[1])
    return LinePricing(
        rule,
        price,
        line_total(price, quantity),
        customer_type if rule is PricingRule.CUSTOMER_TYPE else None,
    )

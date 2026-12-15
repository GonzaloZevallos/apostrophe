"""The pricing matrix of a sale line (CONTEXT.md: Pricing rule; docs/adr/0003), with no
infrastructure. The first rule that applies wins: gift, special, VIP, bulk (the Sale's
Bulk basis against the line's own minimum), list. `line_total` and `special_rate` are
the only roundings in sales, half up, in integer arithmetic.
"""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass

import pytest

from app.sales.domain.pricing import (
    BulkQuote,
    CustomerTypeFact,
    GiftWithSpecialPrice,
    InvalidPriceQuote,
    InvalidSpecialPrice,
    LinePricing,
    NonPositiveQuantity,
    NoPriceThatDay,
    PriceQuote,
    PricingRule,
    SaleRuleBroken,
    bulk_basis,
    line_total,
    price_line,
    special_rate,
)
from app.shared.pricing_settings import PricingSettings
from app.shared.quantity import Quantity
from app.shared.unit import QuantityByUnit, Unit

TYPE = CustomerTypeFact(id=7, name="Wholesale")
LIST_ONLY = PriceQuote(list_price=1_000)
WITH_BULK = PriceQuote(list_price=1_000, bulk=BulkQuote(price=700, minimum=Quantity.of(10)))
WITH_VIP = PriceQuote(
    list_price=1_000, bulk=BulkQuote(price=700, minimum=Quantity.of(10)), type_price=600
)
ONE_GRAM = Quantity.of(1)
BOTH_ON = PricingSettings(is_bulk_pricing=True, is_vip_customers=True)
BOTH_OFF = PricingSettings(is_bulk_pricing=False, is_vip_customers=False)


def _price(
    *,
    gift: bool = False,
    special_price: int | None = None,
    vip: bool = False,
    settings: PricingSettings = BOTH_ON,
    quote: PriceQuote | None = WITH_BULK,
    quantity: Quantity = ONE_GRAM,
    basis: Quantity | None = None,
) -> LinePricing:
    return price_line(
        gift=gift,
        special_price=special_price,
        customer_type=TYPE if vip else None,
        settings=settings,
        quote=quote,
        quantity=quantity,
        bulk_basis=quantity if basis is None else basis,
    )


# -- PriceQuote / BulkQuote: validated in __post_init__ --------------------------------


def test_a_price_quote_needs_a_positive_list_price() -> None:
    with pytest.raises(InvalidPriceQuote):
        PriceQuote(list_price=0)


def test_a_bulk_quote_needs_a_positive_price() -> None:
    with pytest.raises(InvalidPriceQuote):
        BulkQuote(price=0, minimum=Quantity.of(10))


def test_a_bulk_quote_needs_a_positive_minimum() -> None:
    with pytest.raises(InvalidPriceQuote):
        BulkQuote(price=700, minimum=Quantity.of(0))


def test_a_bulk_price_must_be_lower_than_the_list_price() -> None:
    with pytest.raises(InvalidPriceQuote):
        PriceQuote(list_price=1_000, bulk=BulkQuote(price=1_000, minimum=Quantity.of(10)))


@pytest.mark.parametrize("vip_price", [1_000, 1_001, 0, -5])
def test_a_vip_price_must_be_above_zero_and_below_the_list_price(vip_price: int) -> None:
    with pytest.raises(InvalidPriceQuote):
        PriceQuote(list_price=1_000, type_price=vip_price)


def test_a_vip_price_is_never_compared_with_the_bulk_price() -> None:
    above_bulk = PriceQuote(
        list_price=1_000, bulk=BulkQuote(price=700, minimum=Quantity.of(10)), type_price=800
    )

    assert above_bulk.type_price == 800


def test_every_price_quote_refusal_message_carries_no_input_value() -> None:
    cases: list[Callable[[], object]] = [
        lambda: PriceQuote(list_price=1_000, type_price=1_000),
        lambda: PriceQuote(list_price=1_000, type_price=0),
        lambda: PriceQuote(list_price=0),
        lambda: BulkQuote(price=0, minimum=Quantity.of(10)),
        lambda: BulkQuote(price=700, minimum=Quantity.of(0)),
        lambda: PriceQuote(list_price=1_000, bulk=BulkQuote(price=1_000, minimum=Quantity.of(10))),
    ]
    for build in cases:
        with pytest.raises(InvalidPriceQuote) as excinfo:
            build()
        assert not any(c.isdigit() for c in str(excinfo.value))


# -- line_total -----------------------------------------------------------------------


@pytest.mark.parametrize(
    ("price_per_gram", "grams", "expected"),
    [
        (10_001, "1.55", 15_502),
        (3_001, "2.50", 7_503),
        (1, "0.49", 0),  # a fractional .49 rounds down
    ],
)
def test_line_total_rounds_half_up_to_the_peso(
    price_per_gram: int, grams: str, expected: int
) -> None:
    assert line_total(price_per_gram, Quantity.of(grams)) == expected


@pytest.mark.parametrize(
    ("price_per_gram", "grams", "expected"),
    [
        (1, "0.50", 1),  # a tie: 0.5 goes up
        (1, "0.49", 0),  # just below the tie
        (5, "0.50", 3),  # 2.5 goes up
        (5, "0.49", 2),  # 2.45 goes down
        (101, "1.50", 152),  # 151.5 goes up
        (101, "1.49", 150),  # 150.49 goes down
    ],
)
def test_line_total_ties_go_up_and_the_value_just_below_goes_down(
    price_per_gram: int, grams: str, expected: int
) -> None:
    assert line_total(price_per_gram, Quantity.of(grams)) == expected


# -- special_rate -----------------------------------------------------------------------


@pytest.mark.parametrize(
    ("total", "grams", "expected"),
    [
        (5, "2.00", 3),
        (10_000, "3.00", 3_333),
        (1, "0.03", 33),
        (7, "2.00", 4),
        (3, "2.00", 2),
    ],
)
def test_special_rate_rounds_half_up(total: int, grams: str, expected: int) -> None:
    assert special_rate(total, Quantity.of(grams)) == expected


@pytest.mark.parametrize(
    ("total", "grams", "expected"),
    [
        (1, "2.00", 1),  # a tie: 0.5 goes up
        (99, "200.00", 0),  # 0.495 goes down
        (5, "4.00", 1),  # 1.25 goes down
        (3, "2.00", 2),  # 1.5 goes up
        (299, "200.00", 1),  # 1.495 goes down
        (301, "200.00", 2),  # 1.505 goes up
    ],
)
def test_special_rate_ties_go_up_and_the_value_just_below_goes_down(
    total: int, grams: str, expected: int
) -> None:
    assert special_rate(total, Quantity.of(grams)) == expected


# -- price_line: each rule, in the order it wins ---------------------------------------


def test_list_price_applies_when_nothing_else_does() -> None:
    priced = _price(quote=LIST_ONLY, quantity=Quantity.of(1))

    assert priced.rule == PricingRule.LIST
    assert priced.price_per_gram == 1_000


def test_bulk_price_applies_when_the_basis_reaches_the_minimum() -> None:
    priced = _price(quote=WITH_BULK, quantity=Quantity.of(10))

    assert priced.rule == PricingRule.BULK
    assert priced.price_per_gram == 700


def test_below_the_minimum_stays_list() -> None:
    priced = _price(quote=WITH_BULK, quantity=Quantity.of("9.99"))

    assert priced.rule == PricingRule.LIST


def test_vip_takes_its_own_price_below_the_minimum() -> None:
    priced = _price(vip=True, quote=WITH_VIP, quantity=Quantity.of(1))

    assert priced.rule == PricingRule.CUSTOMER_TYPE
    assert priced.price_per_gram == 600


def test_vip_without_a_vip_price_pays_like_anyone_else() -> None:
    below = _price(vip=True, quote=WITH_BULK, quantity=Quantity.of(1))
    at_minimum = _price(vip=True, quote=WITH_BULK, quantity=Quantity.of(10))

    assert (below.rule, below.price_per_gram) == (PricingRule.LIST, 1_000)
    assert (at_minimum.rule, at_minimum.price_per_gram) == (PricingRule.BULK, 700)


def test_vip_with_the_switch_off_pays_like_anyone_else() -> None:
    settings = PricingSettings(is_bulk_pricing=True, is_vip_customers=False)

    priced = _price(vip=True, settings=settings, quote=WITH_VIP, quantity=Quantity.of(1))

    assert priced.rule == PricingRule.LIST


def test_bulk_with_the_switch_off_is_not_applied_at_the_minimum() -> None:
    priced = _price(settings=BOTH_OFF, quote=WITH_VIP, quantity=Quantity.of(10))

    assert priced.rule == PricingRule.LIST


def test_a_type_tie_with_bulk_is_stored_as_the_customer_type() -> None:
    quote = PriceQuote(
        list_price=1_000, bulk=BulkQuote(price=700, minimum=Quantity.of(10)), type_price=700
    )

    assert _price(vip=True, quote=quote, quantity=Quantity.of(10)).rule == PricingRule.CUSTOMER_TYPE


def test_a_vip_price_above_bulk_at_the_minimum_is_stored_as_bulk() -> None:
    quote = PriceQuote(
        list_price=1_000, bulk=BulkQuote(price=700, minimum=Quantity.of(10)), type_price=800
    )

    priced = _price(vip=True, quote=quote, quantity=Quantity.of(10))

    assert (priced.rule, priced.price_per_gram) == (PricingRule.BULK, 700)


def test_gift_is_zero_and_wins_over_vip() -> None:
    priced = _price(gift=True, vip=True, quote=WITH_VIP, quantity=Quantity.of(5))

    assert priced.rule == PricingRule.GIFT
    assert priced.price_per_gram == 0
    assert priced.line_total == 0


def test_special_wins_over_vip() -> None:
    priced = _price(special_price=50, vip=True, quote=WITH_VIP, quantity=Quantity.of(2))

    assert priced.rule == PricingRule.SPECIAL
    assert priced.line_total == 50


def test_special_line_total_is_the_typed_total_regardless_of_the_rate() -> None:
    priced = _price(special_price=7, quantity=Quantity.of(2))

    assert priced.line_total == 7
    assert priced.price_per_gram == special_rate(7, Quantity.of(2))


def test_no_price_that_day_without_a_special_price_is_refused() -> None:
    with pytest.raises(NoPriceThatDay):
        _price(quote=None)


def test_no_price_that_day_with_a_special_price_still_prices() -> None:
    priced = _price(quote=None, special_price=12, quantity=Quantity.of(3))

    assert priced.rule == PricingRule.SPECIAL
    assert priced.line_total == 12


def test_gift_with_special_price_is_refused() -> None:
    with pytest.raises(GiftWithSpecialPrice):
        _price(gift=True, special_price=12)


@pytest.mark.parametrize("special_price", [0, -5])
def test_a_special_price_must_be_above_zero(special_price: int) -> None:
    with pytest.raises(InvalidSpecialPrice):
        _price(special_price=special_price)


@pytest.mark.parametrize("grams", ["0", "-1"])
def test_grams_must_be_positive(grams: str) -> None:
    with pytest.raises(NonPositiveQuantity):
        _price(quantity=Quantity.of(grams))


def test_every_pricing_refusal_message_carries_no_input_value() -> None:
    cases: list[tuple[type[SaleRuleBroken], Callable[[], LinePricing]]] = [
        (GiftWithSpecialPrice, lambda: _price(gift=True, special_price=12)),
        (InvalidSpecialPrice, lambda: _price(special_price=0)),
        (NoPriceThatDay, lambda: _price(quote=None)),
        (NonPositiveQuantity, lambda: _price(quantity=Quantity.of("0"))),
    ]
    for exc_type, action in cases:
        with pytest.raises(exc_type) as excinfo:
            action()
        assert not any(c.isdigit() for c in str(excinfo.value))


# -- Pricing by customer type (docs/adr/0059) ----------------------------------------


def _example_quote(type_price: int) -> PriceQuote:
    return PriceQuote(
        list_price=12_000,
        bulk=BulkQuote(price=10_000, minimum=Quantity.of(100)),
        type_price=type_price,
    )


@pytest.mark.parametrize("grams", ["50", "150"])
def test_a_type_price_below_both_prices_wins_at_any_quantity_and_names_the_type(
    grams: str,
) -> None:
    priced = _price(vip=True, quote=_example_quote(9_000), quantity=Quantity.of(grams))

    assert priced.rule == PricingRule.CUSTOMER_TYPE
    assert priced.price_per_gram == 9_000
    assert priced.customer_type == TYPE


def test_a_type_price_above_bulk_wins_below_the_minimum_and_loses_at_it() -> None:
    quote = _example_quote(11_000)

    below = _price(vip=True, quote=quote, quantity=Quantity.of("50"))
    at_minimum = _price(vip=True, quote=quote, quantity=Quantity.of("150"))

    assert (below.rule, below.price_per_gram) == (PricingRule.CUSTOMER_TYPE, 11_000)
    assert (at_minimum.rule, at_minimum.price_per_gram) == (PricingRule.BULK, 10_000)
    assert at_minimum.customer_type is None


def test_a_type_price_tied_with_bulk_records_the_type() -> None:
    priced = _price(vip=True, quote=_example_quote(10_000), quantity=Quantity.of("150"))

    assert priced.rule == PricingRule.CUSTOMER_TYPE
    assert priced.customer_type == TYPE


def test_no_type_or_no_type_price_prices_by_list_or_bulk() -> None:
    no_type = _price(vip=False, quote=_example_quote(9_000), quantity=Quantity.of("50"))
    no_row = _price(vip=True, quote=WITH_BULK, quantity=Quantity.of("5"))
    no_row_bulk = _price(vip=True, quote=WITH_BULK, quantity=Quantity.of("10"))

    assert (no_type.rule, no_type.price_per_gram) == (PricingRule.LIST, 12_000)
    assert no_row.rule == PricingRule.LIST
    assert no_row_bulk.rule == PricingRule.BULK


def test_the_type_switch_off_ignores_the_type_price() -> None:
    settings = PricingSettings(is_bulk_pricing=True, is_vip_customers=False)

    priced = _price(vip=True, settings=settings, quote=_example_quote(9_000), quantity=ONE_GRAM)

    assert priced.rule == PricingRule.LIST
    assert priced.customer_type is None


# -- bulk_basis: the Sale's quantity, per Unit, that can reach a bulk price --------------


@dataclass(frozen=True)
class _BasisLine:
    """A frozen line that satisfies `BulkBasisLine`, as `LineRequest` does."""

    quantity: Quantity
    quote: PriceQuote | None = WITH_BULK
    gift: bool = False
    special_price: int | None = None
    unit: Unit = Unit.GRAM


def test_the_basis_adds_the_lines_that_can_reach_a_bulk_price() -> None:
    lines = [_BasisLine(Quantity.of(5)), _BasisLine(Quantity.of(4))]

    assert bulk_basis(lines).of(Unit.GRAM) == Quantity.of(9)


def test_a_gift_a_special_price_and_a_quote_without_bulk_add_nothing() -> None:
    lines = [
        _BasisLine(Quantity.of(5)),
        _BasisLine(Quantity.of(7), gift=True),
        _BasisLine(Quantity.of(7), special_price=500),
        _BasisLine(Quantity.of(7), quote=LIST_ONLY),
    ]

    assert bulk_basis(lines).of(Unit.GRAM) == Quantity.of(5)


def test_a_line_with_no_quote_or_no_positive_quantity_adds_nothing_and_raises_nothing() -> None:
    lines = [
        _BasisLine(Quantity.of(3)),
        _BasisLine(Quantity.of(7), quote=None),
        _BasisLine(Quantity(0)),
        _BasisLine(Quantity(-100)),
    ]

    assert bulk_basis(lines).of(Unit.GRAM) == Quantity.of(3)
    assert bulk_basis([]) == QuantityByUnit([])


def test_the_basis_is_exact_in_hundredths() -> None:
    lines = [_BasisLine(Quantity(499)), _BasisLine(Quantity(501))]

    assert bulk_basis(lines) == QuantityByUnit([(Unit.GRAM, Quantity(1000))])


def test_the_basis_counts_with_the_switch_off_and_price_line_still_gives_list() -> None:
    basis = bulk_basis([_BasisLine(Quantity.of(10))])

    priced = _price(settings=BOTH_OFF, quantity=Quantity.of(5), basis=basis.of(Unit.GRAM))

    assert basis.of(Unit.GRAM) == Quantity.of(10)
    assert priced.rule == PricingRule.LIST


def test_a_line_below_the_minimum_takes_bulk_when_the_sale_reaches_it() -> None:
    priced = _price(quantity=Quantity.of(5), basis=Quantity.of(10))

    assert priced.rule == PricingRule.BULK
    assert priced.line_total == 3_500


def test_the_basis_keeps_each_unit_apart_and_never_converts() -> None:
    lines = [
        _BasisLine(Quantity.of(5), unit=Unit.GRAM),
        _BasisLine(Quantity.of(4), unit=Unit.KILOGRAM),
        _BasisLine(Quantity.of(2), unit=Unit.GRAM),
        _BasisLine(Quantity.of(9), unit=Unit.UNIT),
    ]

    basis = bulk_basis(lines)

    assert basis == QuantityByUnit(
        [
            (Unit.UNIT, Quantity.of(9)),
            (Unit.GRAM, Quantity.of(7)),
            (Unit.KILOGRAM, Quantity.of(4)),
        ]
    )
    assert basis.of(Unit.LITER) == Quantity(0)


def test_a_line_that_cannot_count_adds_nothing_to_its_own_unit_either() -> None:
    lines = [
        _BasisLine(Quantity.of(5), unit=Unit.UNIT),
        _BasisLine(Quantity.of(7), unit=Unit.UNIT, gift=True),
        _BasisLine(Quantity.of(7), unit=Unit.GRAM, quote=LIST_ONLY),
    ]

    basis = bulk_basis(lines)

    assert basis.of(Unit.UNIT) == Quantity.of(5)
    assert basis.of(Unit.GRAM) == Quantity(0)

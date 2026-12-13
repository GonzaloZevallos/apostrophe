"""`cost_per_gram` (CODING_STANDARDS section 5: domain unit tests, no infrastructure;
section 9's "no float, round() or Decimal.quantize in money or grams paths")."""

from app.shared.quantity import Quantity
from app.stock.domain.costing import cost_per_gram


def test_cost_per_gram_divides_evenly() -> None:
    assert cost_per_gram(10_000, Quantity.of("10")) == 1_000


def test_cost_per_gram_rounds_half_up() -> None:
    # 1000 / 3 = 333.333..., the half-up rounding takes it to 333.
    assert cost_per_gram(1_000, Quantity.of("3")) == 333
    # 85000 / 11.5 = 7391.30..., rounds to 7391.
    assert cost_per_gram(85_000, Quantity.of("11.5")) == 7_391


def test_cost_per_gram_rounds_a_half_up_not_to_even() -> None:
    # 5 / 2 = 2.5 exactly: half up takes it to 3, never to the nearest even number.
    assert cost_per_gram(5, Quantity.of("2")) == 3


def test_cost_per_gram_on_a_tie_goes_up_and_just_below_it_stays_down() -> None:
    # 25 / 10 = 2.5 exactly: up to 3.
    assert cost_per_gram(25, Quantity.of("10")) == 3
    # 499 / 200 = 2.495: just below the tie, down to 2.
    assert cost_per_gram(499, Quantity.of("200")) == 2


def test_cost_per_gram_is_the_total_over_the_quantity_in_the_products_own_unit() -> None:
    # ADR-0056: the figure is total / quantity in the Product's Unit, whatever that Unit is.
    assert cost_per_gram(5_000, Quantity(125)) == 4_000

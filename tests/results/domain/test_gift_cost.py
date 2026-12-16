"""The cost of the Gifts in a window, with no infrastructure (ADR-0020): accumulated in
the one scan pass into `Buckets.gift_totals`, read only through `Buckets.gift_cost`."""

from datetime import date, timedelta
from typing import Literal

import pytest

from app.results.domain.figures import GiftCost
from app.results.domain.ledger import DrawRow
from app.results.domain.period_figures import Buckets, scan, totals_between
from app.shared.quantity import Quantity
from tests.results.factories import ALL_GRAM, grams_by_unit

TODAY = date(2026, 10, 4)
YESTERDAY = TODAY - timedelta(days=1)


def _line(
    kind: Literal["sold", "gifted"],
    day: date,
    *,
    quantity: str,
    costed: int | None,
    pending: str,
    total: int = 0,
) -> DrawRow:
    return DrawRow(
        kind=kind,
        day=day,
        variety_id=1,
        variety_name="Flor",
        sale_id=1,
        line_total=total,
        quantity=Quantity.of(quantity),
        costed=costed,
        pending=Quantity.of(pending),
    )


def _gift(day: date, *, quantity: str, costed: int | None, pending: str) -> DrawRow:
    return _line("gifted", day, quantity=quantity, costed=costed, pending=pending)


def _sold(day: date, *, quantity: str, costed: int | None, pending: str) -> DrawRow:
    return _line("sold", day, quantity=quantity, costed=costed, pending=pending, total=1_000)


def _scan(draws: list[DrawRow]) -> Buckets:
    buckets, _ = scan(
        draws=draws,
        sales=[],
        payments=[],
        expenses=[],
        purchases=[],
        earliest_entry_day=YESTERDAY,
        units={},
    )
    return buckets


def test_no_gift_gives_zero_and_no_flags() -> None:
    buckets = _scan([_sold(TODAY, quantity="2", costed=300, pending="0")])

    assert buckets.gift_cost(TODAY, TODAY, ALL_GRAM) == GiftCost(0, False, False)
    assert _scan([]).gift_cost(TODAY, TODAY, ALL_GRAM) == GiftCost(0, False, False)


def test_a_gift_from_a_zero_cost_harvest_lot_is_zero_with_no_flags() -> None:
    buckets = _scan([_gift(TODAY, quantity="5", costed=0, pending="0")])

    assert buckets.gift_cost(TODAY, TODAY, ALL_GRAM) == GiftCost(0, False, False)


def test_a_zero_gram_gift_row_is_zero_with_no_flags() -> None:
    buckets = _scan([_gift(TODAY, quantity="0", costed=0, pending="0")])

    assert buckets.gift_cost(TODAY, TODAY, ALL_GRAM) == GiftCost(0, False, False)


def test_partly_pending_gives_the_costed_amount_and_any_pending() -> None:
    buckets = _scan(
        [
            _gift(TODAY, quantity="4", costed=800, pending="0"),
            _gift(TODAY, quantity="2", costed=None, pending="2"),
        ]
    )

    assert buckets.gift_cost(TODAY, TODAY, ALL_GRAM) == GiftCost(800, True, False)


def test_all_pending_gives_no_amount_and_both_flags() -> None:
    buckets = _scan([_gift(TODAY, quantity="3", costed=None, pending="3")])

    assert buckets.gift_cost(TODAY, TODAY, ALL_GRAM) == GiftCost(None, True, True)


def test_the_same_grams_fully_costed_give_the_costed_amount_and_no_flags() -> None:
    buckets = _scan([_gift(TODAY, quantity="3", costed=450, pending="0")])

    assert buckets.gift_cost(TODAY, TODAY, ALL_GRAM) == GiftCost(450, False, False)


def test_only_the_days_of_the_window_count() -> None:
    buckets = _scan(
        [
            _gift(YESTERDAY, quantity="1", costed=None, pending="1"),
            _gift(TODAY, quantity="2", costed=200, pending="0"),
        ]
    )

    assert buckets.gift_cost(TODAY, TODAY, ALL_GRAM) == GiftCost(200, False, False)
    assert buckets.gift_cost(YESTERDAY, TODAY, ALL_GRAM) == GiftCost(200, True, False)
    assert buckets.gift_cost(YESTERDAY, YESTERDAY, ALL_GRAM) == GiftCost(None, True, True)


def test_a_window_with_only_gifts_costs_the_whole_cost_of_goods() -> None:
    buckets = _scan(
        [
            _gift(TODAY, quantity="2", costed=200, pending="0"),
            _gift(YESTERDAY, quantity="1", costed=75, pending="0"),
        ]
    )

    totals = totals_between(buckets, YESTERDAY, TODAY, ALL_GRAM)

    assert totals.gift_cost.amount == totals.cost_of_goods_row.amount == 275


def test_a_mixed_window_splits_cost_of_goods_into_gifts_and_sales() -> None:
    buckets = _scan(
        [
            _gift(TODAY, quantity="2", costed=200, pending="0"),
            _sold(TODAY, quantity="3", costed=900, pending="0"),
        ]
    )

    totals = totals_between(buckets, TODAY, TODAY, ALL_GRAM)

    assert totals.cost_of_goods_row.amount == 1_100
    assert totals.gift_cost == GiftCost(200, False, False)


def test_a_gift_cost_leaves_cost_of_goods_and_profit_as_they_were() -> None:
    gift = _gift(TODAY, quantity="2", costed=200, pending="1")

    totals = totals_between(_scan([gift]), TODAY, TODAY, ALL_GRAM)

    assert totals.cost_of_goods_row.amount == 200
    assert totals.cost_of_goods_row.pending_quantity_by_unit == grams_by_unit("1")
    assert totals.profit.amount == -200


def test_no_amount_without_all_pending_is_rejected() -> None:
    with pytest.raises(ValueError, match="no amount"):
        GiftCost(None, True, False)


def test_all_pending_without_any_pending_is_rejected() -> None:
    with pytest.raises(ValueError, match="any pending"):
        GiftCost(None, False, True)


def test_a_costed_amount_cannot_be_all_pending() -> None:
    with pytest.raises(ValueError, match="no amount"):
        GiftCost(10, True, True)


def test_a_consistent_gift_cost_is_accepted() -> None:
    assert GiftCost(0, False, False).amount == 0
    assert GiftCost(7, True, False).any_pending
    assert GiftCost(None, True, True).all_pending

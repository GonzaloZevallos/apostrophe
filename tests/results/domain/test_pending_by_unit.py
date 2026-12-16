"""Pending and total quantity per Unit of the cost of goods, the stock shortfall and each
withdrawal reason, with no infrastructure (ADR-0020, ADR-0056): `scan` accumulates per
Product and never reads a Unit; the `Buckets.*_by_unit` readers index `units` strictly;
`merged` and `row_cost` are the only places Units are combined and `all_pending` is decided
per Unit."""

from collections.abc import Callable, Mapping
from datetime import date, timedelta

import pytest

from app.results.adapters.legacy_total import legacy_total
from app.results.domain.buckets import merged, row_cost
from app.results.domain.figures import RowCost
from app.results.domain.ledger import DrawKind, DrawRow, ReasonRecord
from app.results.domain.period_figures import Buckets, scan
from app.shared.quantity import Quantity
from app.shared.unit import QuantityByUnit, Unit
from tests.results.factories import ALL_GRAM

TODAY = date(2026, 10, 4)
YESTERDAY = TODAY - timedelta(days=1)

SALT = 1  # sold by the gram
OIL = 2  # sold by the liter
FLOUR = 3  # sold by the gram

UNITS = {SALT: Unit.GRAM, OIL: Unit.LITER, FLOUR: Unit.GRAM}
BREAKAGE = 7
LOSS = 8
REASONS = (ReasonRecord(BREAKAGE, "Breakage", 0), ReasonRecord(LOSS, "Loss", 1))


def _q(value: str) -> Quantity:
    return Quantity.of(value)


def _draw(
    kind: DrawKind,
    day: date,
    product_id: int,
    quantity: str,
    pending: str = "0",
    reason_id: int | None = None,
) -> DrawRow:
    on_sale = kind in ("sold", "gifted")
    return DrawRow(
        kind=kind,
        day=day,
        variety_id=product_id,
        variety_name=f"Product {product_id}" if on_sale else None,
        sale_id=9 if on_sale else None,
        line_total=1_000 if kind == "sold" else (0 if on_sale else None),
        quantity=_q(quantity),
        costed=0,
        pending=_q(pending),
        reason_id=reason_id,
    )


def _scan(draws: list[DrawRow], units: Mapping[int, Unit] = ALL_GRAM) -> Buckets:
    buckets, _ = scan(
        draws=draws,
        sales=[],
        payments=[],
        expenses=[],
        purchases=[],
        earliest_entry_day=YESTERDAY,
        reasons=REASONS,
        units=units,
    )
    return buckets


def _items(figure: QuantityByUnit) -> list[tuple[Unit, Quantity]]:
    return list(figure.items())


NONE = QuantityByUnit(())


# --- mixed Units ---------------------------------------------------------------------------


def test_cost_of_goods_gives_one_entry_per_unit_sold_and_gifted_together() -> None:
    buckets = _scan(
        [
            _draw("sold", TODAY, SALT, "5", "2"),
            _draw("gifted", TODAY, SALT, "1", "1"),
            _draw("sold", YESTERDAY, OIL, "3", "3"),
            _draw("gifted", TODAY, OIL, "0.5"),
        ]
    )

    quantity = buckets.cost_of_goods_quantity_by_unit(YESTERDAY, TODAY, UNITS)
    pending = buckets.cost_of_goods_pending_by_unit(YESTERDAY, TODAY, UNITS)

    assert _items(quantity) == [(Unit.GRAM, _q("6")), (Unit.LITER, _q("3.5"))]
    assert _items(pending) == [(Unit.GRAM, _q("3")), (Unit.LITER, _q("3"))]


def test_shortfall_gives_one_entry_per_unit_and_leaves_a_zero_unit_out() -> None:
    buckets = _scan(
        [
            _draw("shortfall", TODAY, SALT, "4", "4"),
            _draw("shortfall", YESTERDAY, OIL, "2"),
            _draw("shortfall", TODAY, FLOUR, "1", "0.5"),
            _draw("shortfall", TODAY, OIL, "0"),
        ]
    )

    assert _items(buckets.shortfall_quantity_by_unit(YESTERDAY, TODAY, UNITS)) == [
        (Unit.GRAM, _q("5")),
        (Unit.LITER, _q("2")),
    ]
    # The liter shortfall is fully costed: it has no pending entry at all.
    assert _items(buckets.shortfall_pending_by_unit(YESTERDAY, TODAY, UNITS)) == [
        (Unit.GRAM, _q("4.5"))
    ]


def test_a_reason_gives_one_entry_per_unit_and_only_its_own_draws() -> None:
    buckets = _scan(
        [
            _draw("withdrawal", TODAY, SALT, "2", "2", BREAKAGE),
            _draw("withdrawal", YESTERDAY, OIL, "1", "1", BREAKAGE),
            _draw("withdrawal", TODAY, OIL, "9", "9", LOSS),
        ]
    )

    assert _items(buckets.withdrawal_quantity_by_unit(YESTERDAY, TODAY, BREAKAGE, UNITS)) == [
        (Unit.GRAM, _q("2")),
        (Unit.LITER, _q("1")),
    ]
    assert _items(buckets.withdrawal_pending_by_unit(YESTERDAY, TODAY, BREAKAGE, UNITS)) == [
        (Unit.GRAM, _q("2")),
        (Unit.LITER, _q("1")),
    ]
    assert _items(buckets.withdrawal_quantity_by_unit(YESTERDAY, TODAY, LOSS, UNITS)) == [
        (Unit.LITER, _q("9"))
    ]


def test_only_the_days_of_the_window_count() -> None:
    buckets = _scan(
        [
            _draw("shortfall", YESTERDAY, SALT, "1", "1"),
            _draw("shortfall", TODAY, SALT, "2", "2"),
        ]
    )

    assert _items(buckets.shortfall_quantity_by_unit(TODAY, TODAY, UNITS)) == [(Unit.GRAM, _q("2"))]
    assert buckets.shortfall_quantity_by_unit(TODAY, YESTERDAY, UNITS) == NONE


def test_gifts_stay_out_of_the_shortfall_and_the_reasons() -> None:
    buckets = _scan([_draw("gifted", TODAY, SALT, "2", "2")])

    assert buckets.shortfall_totals == {}
    assert buckets.withdrawal_totals == {}
    assert _items(buckets.cost_of_goods_quantity_by_unit(TODAY, TODAY, UNITS)) == [
        (Unit.GRAM, _q("2"))
    ]
    assert _items(buckets.cost_of_goods_pending_by_unit(TODAY, TODAY, UNITS)) == [
        (Unit.GRAM, _q("2"))
    ]
    assert buckets.shortfall_quantity_by_unit(TODAY, TODAY, UNITS) == NONE
    assert buckets.withdrawal_quantity_by_unit(TODAY, TODAY, BREAKAGE, UNITS) == NONE


# --- row_cost and merged ---------------------------------------------------------------------


def _by_unit(*entries: tuple[Unit, str]) -> QuantityByUnit:
    return QuantityByUnit((unit, _q(value)) for unit, value in entries)


def test_row_cost_is_not_fully_pending_with_no_quantity() -> None:
    assert row_cost(0, NONE, NONE).all_pending is False


def test_row_cost_is_not_fully_pending_when_one_unit_is_only_half_pending() -> None:
    quantity = _by_unit((Unit.GRAM, "4"), (Unit.LITER, "2"))
    pending = _by_unit((Unit.GRAM, "4"), (Unit.LITER, "1"))

    assert row_cost(0, pending, quantity).all_pending is False


def test_row_cost_is_not_fully_pending_with_a_quantity_and_nothing_pending() -> None:
    assert row_cost(0, NONE, _by_unit((Unit.GRAM, "4"))).all_pending is False


def test_row_cost_is_fully_pending_when_every_unit_is_fully_pending() -> None:
    quantity = _by_unit((Unit.GRAM, "4"), (Unit.LITER, "2"))

    assert row_cost(0, quantity, quantity) == RowCost(0, quantity, True)


def test_row_cost_is_not_fully_pending_when_only_the_liter_is_fully_pending() -> None:
    quantity = _by_unit((Unit.GRAM, "4"), (Unit.LITER, "2"))
    pending = _by_unit((Unit.LITER, "2"))

    assert row_cost(0, pending, quantity) == RowCost(0, pending, False)


def test_merged_adds_the_same_unit_keeps_units_apart_and_drops_zeros() -> None:
    result = merged(
        _by_unit((Unit.GRAM, "1.5"), (Unit.LITER, "2")),
        _by_unit((Unit.GRAM, "2.5")),
        _by_unit((Unit.METER, "1")),
    )

    assert _items(result) == [
        (Unit.GRAM, _q("4")),
        (Unit.LITER, _q("2")),
        (Unit.METER, _q("1")),
    ]
    assert merged() == NONE
    assert merged(_by_unit((Unit.GRAM, "1")), _by_unit((Unit.GRAM, "-1"))) == NONE


# --- strict index ----------------------------------------------------------------------------

Reader = Callable[[Buckets, Mapping[int, Unit]], QuantityByUnit]


def _readers(kind: DrawKind) -> tuple[Reader, Reader]:
    match kind:
        case "sold" | "gifted":
            return (
                lambda b, u: b.cost_of_goods_pending_by_unit(TODAY, TODAY, u),
                lambda b, u: b.cost_of_goods_quantity_by_unit(TODAY, TODAY, u),
            )
        case "shortfall":
            return (
                lambda b, u: b.shortfall_pending_by_unit(TODAY, TODAY, u),
                lambda b, u: b.shortfall_quantity_by_unit(TODAY, TODAY, u),
            )
        case "withdrawal":
            return (
                lambda b, u: b.withdrawal_pending_by_unit(TODAY, TODAY, BREAKAGE, u),
                lambda b, u: b.withdrawal_quantity_by_unit(TODAY, TODAY, BREAKAGE, u),
            )


KINDS: list[DrawKind] = ["sold", "gifted", "shortfall", "withdrawal"]


def _reason(kind: DrawKind) -> int | None:
    return BREAKAGE if kind == "withdrawal" else None


@pytest.mark.parametrize("kind", KINDS)
def test_a_draw_with_pending_and_no_unit_breaks_both_readers(kind: DrawKind) -> None:
    buckets = _scan([_draw(kind, TODAY, SALT, "2", "1", _reason(kind))])
    pending, quantity = _readers(kind)

    with pytest.raises(KeyError):
        pending(buckets, {})
    with pytest.raises(KeyError):
        quantity(buckets, {})


@pytest.mark.parametrize("kind", KINDS)
def test_a_fully_costed_draw_with_no_unit_breaks_only_the_quantity_reader(kind: DrawKind) -> None:
    buckets = _scan([_draw(kind, TODAY, SALT, "2", "0", _reason(kind))])
    pending, quantity = _readers(kind)

    assert pending(buckets, {}) == NONE
    with pytest.raises(KeyError):
        quantity(buckets, {})


@pytest.mark.parametrize("kind", KINDS)
def test_the_readers_resolve_units_from_their_argument_not_from_the_scanned_ones(
    kind: DrawKind,
) -> None:
    # `scan` was handed ALL_GRAM: a read of `product_units` would answer grams.
    buckets = _scan([_draw(kind, TODAY, OIL, "2", "1", _reason(kind))])
    pending, quantity = _readers(kind)

    assert _items(pending(buckets, UNITS)) == [(Unit.LITER, _q("1"))]
    assert _items(quantity(buckets, UNITS)) == [(Unit.LITER, _q("2"))]


def test_scan_with_no_units_still_scans_every_kind_and_the_readers_answer_given_units() -> None:
    draws = [
        _draw("sold", TODAY, SALT, "5", "2"),
        _draw("gifted", TODAY, SALT, "1", "1"),
        _draw("shortfall", TODAY, SALT, "4", "4"),
        _draw("withdrawal", TODAY, SALT, "2", "2", BREAKAGE),
    ]

    buckets = _scan(draws, units={})

    assert _items(buckets.cost_of_goods_pending_by_unit(TODAY, TODAY, UNITS)) == [
        (Unit.GRAM, _q("3"))
    ]
    assert _items(buckets.cost_of_goods_quantity_by_unit(TODAY, TODAY, UNITS)) == [
        (Unit.GRAM, _q("6"))
    ]
    shortfall = buckets.shortfall(TODAY, TODAY, UNITS)
    assert shortfall is not None
    assert shortfall.pending_quantity_by_unit == _by_unit((Unit.GRAM, "4"))
    assert buckets.withdrawals(TODAY, TODAY, UNITS)[0].pending_quantity_by_unit == _by_unit(
        (Unit.GRAM, "2")
    )


# --- reasons ---------------------------------------------------------------------------------


def test_an_unlisted_reason_raises_in_both_readers_as_withdrawals_does() -> None:
    buckets = _scan([_draw("withdrawal", TODAY, SALT, "2", "1", BREAKAGE)])

    with pytest.raises(ValueError, match=r"a withdrawal is filed under an unknown reason: \[99\]"):
        buckets.withdrawal_pending_by_unit(TODAY, TODAY, 99, UNITS)
    with pytest.raises(ValueError, match=r"a withdrawal is filed under an unknown reason: \[99\]"):
        buckets.withdrawal_quantity_by_unit(TODAY, TODAY, 99, UNITS)


def test_a_listed_reason_with_no_draw_in_the_window_is_empty() -> None:
    buckets = _scan([_draw("withdrawal", YESTERDAY, SALT, "2", "1", BREAKAGE)])

    assert buckets.withdrawal_pending_by_unit(TODAY, TODAY, BREAKAGE, {}) == NONE
    assert buckets.withdrawal_quantity_by_unit(TODAY, TODAY, LOSS, UNITS) == NONE


# --- a mixed gram + liter fixture ------------------------------------------------------------

MIXED = [
    _draw("sold", TODAY, SALT, "5", "2"),
    _draw("gifted", TODAY, OIL, "3", "3"),
    _draw("shortfall", TODAY, SALT, "1", "1"),
    _draw("shortfall", TODAY, OIL, "2", "2"),
    _draw("withdrawal", TODAY, OIL, "4", "1", BREAKAGE),
    _draw("withdrawal", TODAY, SALT, "6", "6", BREAKAGE),
]


def test_the_legacy_total_of_each_mixed_figure_is_the_sum_across_its_units() -> None:
    buckets = _scan(MIXED, units={})

    cost_pending = buckets.cost_of_goods_pending_by_unit(TODAY, TODAY, UNITS)
    assert len(_items(cost_pending)) == 2
    assert legacy_total(cost_pending) == _q("5")
    assert legacy_total(buckets.cost_of_goods_quantity_by_unit(TODAY, TODAY, UNITS)) == _q("8")

    shortfall = buckets.shortfall(TODAY, TODAY, UNITS)
    assert shortfall is not None
    assert len(_items(shortfall.pending_quantity_by_unit)) == 2
    assert legacy_total(shortfall.pending_quantity_by_unit) == _q("3")

    reason_cost = buckets.withdrawals(TODAY, TODAY, UNITS)[0]
    assert len(_items(reason_cost.pending_quantity_by_unit)) == 2
    assert legacy_total(reason_cost.pending_quantity_by_unit) == _q("7")


def test_profit_pending_merges_every_line_per_unit_and_never_adds_two_units() -> None:
    buckets = _scan(MIXED, units={})

    profit = buckets.profit(TODAY, TODAY, UNITS)

    assert _items(profit.pending_quantity_by_unit) == [
        (Unit.GRAM, _q("9")),
        (Unit.LITER, _q("6")),
    ]
    assert legacy_total(profit.pending_quantity_by_unit) == _q("15")


def test_a_profit_over_a_drawn_product_with_no_unit_breaks_with_a_key_error() -> None:
    buckets = _scan(MIXED, units={})

    with pytest.raises(KeyError):
        buckets.profit(TODAY, TODAY, {SALT: Unit.GRAM})

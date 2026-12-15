"""The per-Unit pending and quantity buckets of the results domain, with no infrastructure
(ADR-0020, ADR-0056): `scan` fills them, `Buckets` reads them per Unit, `merged` and
`row_cost_by_unit` are the only merge and the only per-Unit `all_pending` rule."""

from __future__ import annotations

from collections.abc import Mapping
from datetime import date, timedelta

import pytest

from app.results.domain.buckets import merged, row_cost, row_cost_by_unit
from app.results.domain.ledger import DrawKind, DrawRow, ReasonRecord
from app.results.domain.period_figures import Buckets, scan
from app.shared.quantity import Quantity
from app.shared.unit import QuantityByUnit, Unit
from tests.results.factories import ALL_GRAM, sale_record

TODAY = date(2026, 10, 4)
YESTERDAY = TODAY - timedelta(days=1)

SALT = 1  # by the gram
MILK = 2  # by the liter
OWN_USE = 10
PROMOTION = 11
REASONS = (
    ReasonRecord(reason_id=OWN_USE, name="Own use", position=0),
    ReasonRecord(reason_id=PROMOTION, name="Promotion", position=1),
)
UNITS: Mapping[int, Unit] = {SALT: Unit.GRAM, MILK: Unit.LITER}


def _q(value: str) -> Quantity:
    return Quantity.of(value)


def _by_unit(**amounts: str) -> QuantityByUnit:
    return QuantityByUnit((Unit(unit), _q(value)) for unit, value in amounts.items())


def _draw(
    kind: DrawKind,
    product_id: int,
    quantity: str,
    pending: str,
    *,
    day: date = TODAY,
    costed: int | None = 0,
    reason_id: int | None = None,
) -> DrawRow:
    sale_line = kind in ("sold", "gifted")
    return DrawRow(
        kind=kind,
        day=day,
        variety_id=product_id,
        variety_name=f"Product {product_id}" if sale_line else None,
        sale_id=1 if sale_line else None,
        line_total=(0 if kind == "gifted" else 1_000) if sale_line else None,
        quantity=_q(quantity),
        costed=costed,
        pending=_q(pending),
        reason_id=reason_id,
    )


def _scan(draws: list[DrawRow], units: Mapping[int, Unit] = UNITS) -> Buckets:
    buckets, _ = scan(
        draws=draws,
        sales=[sale_record(1, TODAY, total=1_000)],
        payments=[],
        expenses=[],
        purchases=[],
        earliest_entry_day=YESTERDAY,
        reasons=REASONS,
        units=units,
    )
    return buckets


def _mixed() -> list[DrawRow]:
    return [
        _draw("sold", SALT, "10", "4", costed=600),
        _draw("sold", MILK, "5", "5", costed=None),
        _draw("gifted", SALT, "2", "0", costed=100),
        _draw("gifted", MILK, "3", "3", costed=None),
        _draw("shortfall", SALT, "6", "6", costed=None),
        _draw("shortfall", MILK, "4", "0", costed=80),
        _draw("withdrawal", SALT, "7", "7", costed=None, reason_id=OWN_USE),
        _draw("withdrawal", MILK, "2", "1", costed=20, reason_id=OWN_USE),
        _draw("withdrawal", MILK, "5", "0", costed=50, reason_id=PROMOTION),
    ]


# --- mixed Units: one entry per Unit, never added ---


def test_cost_of_goods_gives_one_entry_per_unit() -> None:
    buckets = _scan(_mixed())
    assert buckets.cost_of_goods_quantity_by_unit(TODAY, TODAY) == _by_unit(gram="12", liter="8")
    assert buckets.cost_of_goods_pending_by_unit(TODAY, TODAY) == _by_unit(gram="4", liter="8")


def test_shortfall_gives_one_entry_per_unit_and_a_unit_at_zero_is_absent() -> None:
    buckets = _scan(_mixed())
    assert buckets.shortfall_quantity_by_unit(TODAY, TODAY) == _by_unit(gram="6", liter="4")
    pending = buckets.shortfall_pending_by_unit(TODAY, TODAY)
    assert pending == _by_unit(gram="6")
    assert list(pending.items()) == [(Unit.GRAM, _q("6"))]


def test_each_reason_gives_its_own_per_unit_entries() -> None:
    buckets = _scan(_mixed())
    assert buckets.reason_quantity_by_unit(TODAY, TODAY, OWN_USE) == _by_unit(gram="7", liter="2")
    assert buckets.reason_pending_by_unit(TODAY, TODAY, OWN_USE) == _by_unit(gram="7", liter="1")
    assert buckets.reason_quantity_by_unit(TODAY, TODAY, PROMOTION) == _by_unit(liter="5")
    assert list(buckets.reason_pending_by_unit(TODAY, TODAY, PROMOTION).items()) == []


def test_a_window_without_draws_reads_empty_maps() -> None:
    buckets = _scan(_mixed())
    assert list(buckets.cost_of_goods_quantity_by_unit(YESTERDAY, YESTERDAY).items()) == []
    assert list(buckets.shortfall_pending_by_unit(YESTERDAY, YESTERDAY).items()) == []
    assert list(buckets.reason_quantity_by_unit(YESTERDAY, YESTERDAY, OWN_USE).items()) == []
    assert list(buckets.cost_of_goods_quantity_by_unit(TODAY, YESTERDAY).items()) == []


def test_a_reason_without_withdrawals_reads_empty_maps_beside_one_with() -> None:
    buckets = _scan([_draw("withdrawal", SALT, "2", "1", costed=10, reason_id=OWN_USE)])
    assert list(buckets.reason_quantity_by_unit(TODAY, TODAY, PROMOTION).items()) == []
    assert list(buckets.reason_pending_by_unit(TODAY, TODAY, PROMOTION).items()) == []
    assert buckets.reason_quantity_by_unit(TODAY, TODAY, OWN_USE) == _by_unit(gram="2")


def test_a_multi_day_window_adds_each_unit_across_days_and_never_across_units() -> None:
    buckets = _scan(
        [
            _draw("sold", SALT, "10", "4", day=YESTERDAY, costed=600),
            _draw("sold", MILK, "1", "1", day=YESTERDAY, costed=None),
            _draw("sold", SALT, "5", "5", costed=None),
            _draw("shortfall", MILK, "2", "2", day=YESTERDAY, costed=None),
            _draw("shortfall", MILK, "3", "0", costed=30),
            _draw("withdrawal", SALT, "1", "1", day=YESTERDAY, costed=None, reason_id=OWN_USE),
            _draw("withdrawal", SALT, "2", "0", costed=20, reason_id=OWN_USE),
        ]
    )
    assert buckets.cost_of_goods_quantity_by_unit(YESTERDAY, TODAY) == _by_unit(
        gram="15", liter="1"
    )
    assert buckets.cost_of_goods_pending_by_unit(YESTERDAY, TODAY) == _by_unit(gram="9", liter="1")
    assert buckets.shortfall_quantity_by_unit(YESTERDAY, TODAY) == _by_unit(liter="5")
    assert buckets.shortfall_pending_by_unit(YESTERDAY, TODAY) == _by_unit(liter="2")
    assert buckets.reason_quantity_by_unit(YESTERDAY, TODAY, OWN_USE) == _by_unit(gram="3")
    assert buckets.reason_pending_by_unit(YESTERDAY, TODAY, OWN_USE) == _by_unit(gram="1")


def test_sold_and_gifted_draws_each_land_in_the_per_unit_maps() -> None:
    sold = _scan([_draw("sold", SALT, "10", "4", costed=600)])
    gifted = _scan([_draw("gifted", SALT, "2", "1", costed=100)])
    assert sold.cost_of_goods_quantity_by_unit(TODAY, TODAY) == _by_unit(gram="10")
    assert sold.cost_of_goods_pending_by_unit(TODAY, TODAY) == _by_unit(gram="4")
    assert gifted.cost_of_goods_quantity_by_unit(TODAY, TODAY) == _by_unit(gram="2")
    assert gifted.cost_of_goods_pending_by_unit(TODAY, TODAY) == _by_unit(gram="1")


def test_the_sum_of_the_per_unit_entries_equals_the_scalar_readers() -> None:
    buckets = _scan(_mixed())

    def local_sum(by_unit: QuantityByUnit) -> Quantity:
        total = Quantity(0)
        for _, quantity in by_unit.items():
            total = total + quantity
        return total

    assert local_sum(buckets.cost_of_goods_quantity_by_unit(TODAY, TODAY)) == buckets.quantity(
        TODAY, TODAY
    )
    assert local_sum(buckets.cost_of_goods_pending_by_unit(TODAY, TODAY)) == (
        buckets.pending_quantity(TODAY, TODAY)
    )
    shortfall = buckets.shortfall(TODAY, TODAY)
    assert shortfall is not None
    assert local_sum(buckets.shortfall_pending_by_unit(TODAY, TODAY)) == shortfall.pending_quantity
    for reason in buckets.withdrawals(TODAY, TODAY):
        assert (
            local_sum(buckets.reason_pending_by_unit(TODAY, TODAY, reason.reason_id))
            == reason.pending_quantity
        )


def test_a_costed_and_a_pending_gram_draw_on_one_day() -> None:
    buckets = _scan(
        [
            _draw("sold", SALT, "6", "0", costed=300),
            _draw("sold", SALT, "4", "4", costed=None),
        ]
    )
    pending = buckets.cost_of_goods_pending_by_unit(TODAY, TODAY)
    quantity = buckets.cost_of_goods_quantity_by_unit(TODAY, TODAY)
    assert pending == _by_unit(gram="4")
    assert quantity == _by_unit(gram="10")
    assert row_cost_by_unit(pending, quantity) is False


def test_a_costed_only_day_has_an_empty_pending_map_and_is_not_all_pending() -> None:
    buckets = _scan([_draw("sold", SALT, "6", "0", costed=300)])
    pending = buckets.cost_of_goods_pending_by_unit(TODAY, TODAY)
    assert list(pending.items()) == []
    assert row_cost_by_unit(pending, buckets.cost_of_goods_quantity_by_unit(TODAY, TODAY)) is False


# --- row_cost_by_unit ---


def test_gram_fully_pending_and_liter_half_pending_is_not_all_pending() -> None:
    quantity = _by_unit(gram="10", liter="4")
    pending = _by_unit(gram="10", liter="2")
    assert row_cost_by_unit(pending, quantity) is False


def test_gram_fully_pending_and_liter_absent_is_all_pending() -> None:
    quantity = _by_unit(gram="10")
    pending = _by_unit(gram="10")
    assert row_cost_by_unit(pending, quantity) is True


def test_every_unit_fully_pending_is_all_pending() -> None:
    quantity = _by_unit(gram="10", liter="4")
    assert row_cost_by_unit(quantity, quantity) is True


def test_empty_maps_are_not_all_pending() -> None:
    empty = QuantityByUnit(())
    assert row_cost_by_unit(empty, empty) is False


# --- merged ---


def test_merged_adds_the_same_unit() -> None:
    assert merged(_by_unit(gram="1.5"), _by_unit(gram="2.25")) == _by_unit(gram="3.75")


def test_merged_keeps_units_apart() -> None:
    result = merged(_by_unit(gram="1"), _by_unit(liter="2"))
    assert list(result.items()) == [(Unit.GRAM, _q("1")), (Unit.LITER, _q("2"))]


def test_merged_drops_zeros() -> None:
    cancelled = merged(
        QuantityByUnit([(Unit.GRAM, _q("3"))]), QuantityByUnit([(Unit.GRAM, _q("-3"))])
    )
    assert list(cancelled.items()) == []
    assert merged(cancelled, _by_unit(liter="1")) == _by_unit(liter="1")
    assert list(merged().items()) == []


# --- strict index ---


@pytest.mark.parametrize(
    "draw",
    [
        _draw("sold", MILK, "1", "0"),
        _draw("gifted", MILK, "1", "0"),
        _draw("shortfall", MILK, "1", "0"),
        _draw("withdrawal", MILK, "1", "0", reason_id=OWN_USE),
    ],
    ids=lambda draw: draw.kind,
)
def test_scan_raises_when_a_draws_product_has_no_unit(draw: DrawRow) -> None:
    with pytest.raises(KeyError) as raised:
        _scan([_draw("sold", SALT, "1", "0"), draw], units={SALT: Unit.GRAM})
    assert raised.value.args == (MILK,)


# --- cross-check against the scalar readers, gram-only ---

_GRAM_DAYS = [TODAY - timedelta(days=n) for n in range(5)]


def _gram_only() -> list[DrawRow]:
    d0, d1, d2, d3, _ = _GRAM_DAYS
    return [
        _draw("sold", SALT, "10", "4", day=d0, costed=600),
        _draw("sold", SALT, "3", "3", day=d0, costed=None),
        _draw("gifted", SALT, "2", "0", day=d0, costed=100),
        _draw("sold", SALT, "5", "5", day=d1, costed=None),  # all pending
        _draw("gifted", SALT, "1", "1", day=d1, costed=None),
        _draw("sold", SALT, "8", "0", day=d2, costed=0),  # costed at $0, a harvest
        _draw("shortfall", SALT, "6", "6", day=d0, costed=None),
        _draw("shortfall", SALT, "2", "0", day=d1, costed=40),
        _draw("shortfall", SALT, "3", "1", day=d3, costed=30),
        _draw("withdrawal", SALT, "7", "7", day=d0, costed=None, reason_id=OWN_USE),
        _draw("withdrawal", SALT, "4", "0", day=d1, costed=0, reason_id=OWN_USE),
        _draw("withdrawal", SALT, "9", "2", day=d2, costed=90, reason_id=PROMOTION),
        _draw("withdrawal", SALT, "1", "1", day=d3, costed=None, reason_id=PROMOTION),
    ]


def _single_gram(by_unit: QuantityByUnit) -> Quantity:
    items = list(by_unit.items())
    assert all(unit is Unit.GRAM for unit, _ in items)
    assert len(items) <= 1
    return items[0][1] if items else Quantity(0)


def _assert_agrees(
    pending_by_unit: QuantityByUnit,
    quantity_by_unit: QuantityByUnit,
    pending: Quantity,
    quantity: Quantity,
    expected_all_pending: bool,
) -> None:
    assert _single_gram(pending_by_unit) == pending
    assert _single_gram(quantity_by_unit) == quantity
    assert (list(pending_by_unit.items()) == []) == (pending == Quantity(0))
    assert (list(quantity_by_unit.items()) == []) == (quantity == Quantity(0))
    assert row_cost_by_unit(pending_by_unit, quantity_by_unit) is expected_all_pending
    assert expected_all_pending is row_cost(0, pending, quantity).all_pending


def test_each_per_unit_reader_matches_the_scalar_reader_day_by_day() -> None:
    buckets, _ = scan(
        draws=_gram_only(),
        sales=[],
        payments=[],
        expenses=[],
        purchases=[],
        earliest_entry_day=None,
        reasons=REASONS,
        units=ALL_GRAM,
    )
    for day in _GRAM_DAYS:
        pending = buckets.pending_quantity(day, day)
        quantity = buckets.quantity(day, day)
        _assert_agrees(
            buckets.cost_of_goods_pending_by_unit(day, day),
            buckets.cost_of_goods_quantity_by_unit(day, day),
            pending,
            quantity,
            buckets.cost_of_goods_row(day, day).all_pending,
        )

        shortfall = buckets.shortfall(day, day)
        if shortfall is None:
            assert list(buckets.shortfall_quantity_by_unit(day, day).items()) == []
            assert list(buckets.shortfall_pending_by_unit(day, day).items()) == []
        else:
            _assert_agrees(
                buckets.shortfall_pending_by_unit(day, day),
                buckets.shortfall_quantity_by_unit(day, day),
                shortfall.pending_quantity,
                buckets.shortfall_totals[day].quantity,
                shortfall.all_pending,
            )

        costs = {reason.reason_id: reason for reason in buckets.withdrawals(day, day)}
        for reason_id in (OWN_USE, PROMOTION):
            reason_pending = buckets.reason_pending_by_unit(day, day, reason_id)
            reason_quantity = buckets.reason_quantity_by_unit(day, day, reason_id)
            cost = costs.get(reason_id)
            if cost is None:
                assert list(reason_quantity.items()) == []
                assert list(reason_pending.items()) == []
            else:
                scalar = buckets.withdrawal_totals[(day, reason_id)]
                _assert_agrees(
                    reason_pending,
                    reason_quantity,
                    scalar.pending_quantity,
                    scalar.quantity,
                    cost.amount is None,
                )

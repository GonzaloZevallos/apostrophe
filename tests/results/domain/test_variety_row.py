"""`VarietyRow` keeps one Unit for a Product's cost and margin (plain unit test)."""

import pytest

from app.results.domain.figures import CostFigure, MarginFigure, VarietyRow
from app.shared.quantity import Quantity
from app.shared.unit import Unit


def _row(cost_unit: Unit, margin_unit: Unit) -> VarietyRow:
    return VarietyRow(
        variety_id=1,
        name="Flor",
        sales_without_shipping=1_000,
        share_percent=100,
        quantity_sold=Quantity.of("1"),
        quantity_gifted=Quantity.of("0"),
        cost=CostFigure(costed=100, pending_quantity=Quantity.of("0"), unit=cost_unit),
        margin=MarginFigure(
            amount=900, percent=90, pending_quantity=Quantity.of("0"), unit=margin_unit
        ),
    )


def test_a_row_whose_cost_and_margin_carry_different_units_is_refused() -> None:
    with pytest.raises(ValueError, match="a row's cost and margin share one Unit"):
        _row(Unit.GRAM, Unit.LITER)


def test_a_row_whose_cost_and_margin_share_a_unit_is_built() -> None:
    assert _row(Unit.LITER, Unit.LITER).cost.unit is Unit.LITER

"""The pending part of a results figure has one wire shape (GH-1483, ADR-0056).

Every pydantic model declared in `app.results.adapters.schemas` is walked, never a hand list:

- a field named `pending_quantity` exists only on `ProductMarginOut` and `CostOut`, because each
  describes one Product, which has one Unit, and each declares `unit: Unit` beside it; a figure
  that adds up Products carries `pending_quantity_by_unit` instead, so two Units are never added;
- a field named `pending_quantity_by_unit` or `pending_by_unit` is typed `list[PendingQuantityOut]`;
- the bridge `app/results/adapters/legacy_total.py` does not exist."""

from __future__ import annotations

import inspect
from typing import Any

import pytest
from pydantic import BaseModel

from app.results.adapters import schemas
from app.shared.unit import Unit
from tests.architecture.hexagon import REPO_ROOT

SCALAR = "pending_quantity"
SCALAR_OWNERS = frozenset({"ProductMarginOut", "CostOut"})
LIST_FIELDS = frozenset({"pending_quantity_by_unit", "pending_by_unit"})
LIST_TYPE = list[schemas.PendingQuantityOut]
BRIDGE = REPO_ROOT / "app" / "results" / "adapters" / "legacy_total.py"


def _declared(module: Any) -> list[type[BaseModel]]:
    return [
        member
        for _, member in inspect.getmembers(module, inspect.isclass)
        if issubclass(member, BaseModel) and member.__module__ == module.__name__
    ]


def pending_wire_violations(models: list[type[BaseModel]]) -> list[str]:
    """What in `models` breaks the pending wire shape, one text per violation."""
    found: list[str] = []
    for model in models:
        fields = model.model_fields
        if SCALAR in fields:
            if model.__name__ not in SCALAR_OWNERS:
                found.append(
                    f"{model.__name__}.{SCALAR}: only a Product's own figure keeps the scalar, "
                    "a figure that adds up Products carries pending_quantity_by_unit"
                )
            elif "unit" not in fields or fields["unit"].annotation is not Unit:
                found.append(f"{model.__name__}.{SCALAR}: needs `unit: Unit` beside it")
        for name in LIST_FIELDS & fields.keys():
            if fields[name].annotation != LIST_TYPE:
                found.append(f"{model.__name__}.{name}: must be typed list[PendingQuantityOut]")
    return found


def test_the_real_schemas_keep_one_pending_wire_shape() -> None:
    models = _declared(schemas)
    assert {"ProductMarginOut", "CostOut", "RowCostOut"} <= {m.__name__ for m in models}
    assert pending_wire_violations(models) == []


def test_the_scalar_owners_still_declare_it() -> None:
    declared = {m.__name__ for m in _declared(schemas) if SCALAR in m.model_fields}
    assert declared == SCALAR_OWNERS


def test_the_legacy_total_bridge_is_gone() -> None:
    assert not BRIDGE.exists()


class _SumsProducts(BaseModel):
    pending_quantity: float


class CostOut(BaseModel):
    pending_quantity: float


class ProductMarginOut(BaseModel):
    pending_quantity: float
    unit: Unit


class _ListOfDicts(BaseModel):
    pending_quantity_by_unit: list[dict[str, float]]


class _BareList(BaseModel):
    pending_by_unit: float


@pytest.mark.parametrize(
    ("model", "text"),
    [
        (
            _SumsProducts,
            "_SumsProducts.pending_quantity: only a Product's own figure keeps the scalar, "
            "a figure that adds up Products carries pending_quantity_by_unit",
        ),
        (CostOut, "CostOut.pending_quantity: needs `unit: Unit` beside it"),
        (
            _ListOfDicts,
            "_ListOfDicts.pending_quantity_by_unit: must be typed list[PendingQuantityOut]",
        ),
        (_BareList, "_BareList.pending_by_unit: must be typed list[PendingQuantityOut]"),
    ],
)
def test_a_breaking_model_is_refused_with_its_reason(model: type[BaseModel], text: str) -> None:
    assert pending_wire_violations([model]) == [text]


def test_a_product_figure_with_its_unit_is_let_through() -> None:
    assert pending_wire_violations([ProductMarginOut]) == []

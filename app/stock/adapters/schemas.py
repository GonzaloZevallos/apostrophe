"""The HTTP shapes of a stock entry. Bare: no pydantic length or value constraint, so
every rule stays the domain's and its message is a fixed string (ADR-0005). Quantity are
typed `Decimal` here and become `Quantity` only through `Quantity.of`, at the router; every
quantity value out uses the shared `QuantityOut` (CODING_STANDARDS: no second quantity format).
"""

from datetime import date
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel

from app.money_schema import MoneyAmount, MoneyOut
from app.products.adapters.schemas import QuantityOut
from app.shared.unit import Unit
from app.stock.application.manage_withdrawals import Movement, WithdrawalView
from app.stock.application.ports import WithdrawalMovement
from app.stock.application.read_stock import StockView, VarietyStock
from app.stock.domain.costing import cost_per_gram
from app.stock.domain.entry import Origin, StockEntry
from app.stock.domain.withdrawal_reason import WithdrawalReason as WithdrawalReasonEntity

# The four values `stock_level` (stock-domain) answers; declared here so every
# subtask that reads or writes a status reads the one literal type, never a bare str.
Status = Literal["no_entries", "sold_out", "low", "ok"]

# A bare `date` inside `EntryIn`/`EntryOut` would otherwise resolve to the field named
# `date`, not the type (the same trap `app.sales.adapters.schemas.SaleDate` documents).
EntryDate = date


class EntryIn(BaseModel):
    date: EntryDate | None = None
    product_id: int
    origin: Origin
    quantity: Decimal
    total_cost: MoneyAmount | None = None
    note: str | None = None


class EntryOut(BaseModel):
    id: int
    date: EntryDate
    product_id: int
    origin: Origin
    unit: Unit
    quantity: QuantityOut
    total_cost: MoneyOut | None
    cost_per_gram: MoneyOut | None
    note: str | None

    @classmethod
    def of(cls, entry: StockEntry, unit: Unit) -> "EntryOut":
        assert entry.id is not None, "only stored entries go out"
        total_cost = entry.total_cost
        per_gram = (
            cost_per_gram(total_cost, entry.quantity)
            if total_cost is not None and entry.quantity.is_positive
            else None
        )
        return cls(
            id=entry.id,
            date=entry.entry_date,
            product_id=entry.variety_id,
            origin=entry.origin,
            unit=unit,
            quantity=entry.quantity.as_decimal(),
            total_cost=None if entry.total_cost is None else Decimal(entry.total_cost),
            cost_per_gram=None if per_gram is None else Decimal(per_gram),
            note=entry.note,
        )


class ThresholdIn(BaseModel):
    """`PUT /stock/products/{product_id}/threshold`'s body: `None` turns the
    threshold off, rather than storing a zero or negative one (`Threshold.of`
    refuses both)."""

    quantity: Decimal | None


class ProductStockOut(BaseModel):
    """One product's row in `GET /stock` (and the threshold route's own response):
    computed only by `stock_level` over `lots_and_draws` (stock-domain), never by a
    SQL aggregate or front code."""

    product_id: int
    unit: Unit
    quantity: QuantityOut
    status: Status
    sold_out_since: date | None
    threshold: QuantityOut | None
    days_left: int | None

    @classmethod
    def of(cls, view: VarietyStock, unit: Unit) -> "ProductStockOut":
        level = view.level
        return cls(
            product_id=view.variety_id,
            unit=unit,
            quantity=level.quantity.as_decimal(),
            status=level.status,
            sold_out_since=level.sold_out_since,
            threshold=view.threshold.quantity.as_decimal() if view.threshold is not None else None,
            days_left=level.days_left,
        )


class QuantityByUnitItemOut(BaseModel):
    unit: Unit
    quantity: QuantityOut


class StockOut(BaseModel):
    """`GET /stock`'s own shape: the business's total, `total_by_unit` (one figure per
    Unit, in `QuantityByUnit` order, never adding two Units), every product's own row,
    and its entries, newest date first then most recently recorded first."""

    total: QuantityOut
    total_by_unit: list[QuantityByUnitItemOut]
    products: list[ProductStockOut]
    entries: list[EntryOut]

    @classmethod
    def of(cls, view: StockView) -> "StockOut":
        return cls(
            total=view.total.as_decimal(),
            total_by_unit=[
                QuantityByUnitItemOut(unit=unit, quantity=quantity.as_decimal())
                for unit, quantity in view.total_by_unit.items()
            ],
            products=[
                ProductStockOut.of(variety, view.units[variety.variety_id])
                for variety in view.varieties
            ],
            entries=[EntryOut.of(entry, view.units[entry.variety_id]) for entry in view.entries],
        )


class WithdrawalLineIn(BaseModel):
    product_id: int
    quantity: Decimal


class WithdrawalIn(BaseModel):
    """Bare (ADR-0005): `reason_id` is optional here so a missing one is the domain's
    coded refusal, not a pydantic error that would echo the input."""

    reason_id: int | None = None
    date: EntryDate | None = None
    note: str | None = None
    lines: list[WithdrawalLineIn]


class WithdrawalLineOut(BaseModel):
    product_id: int
    product_name: str
    unit: Unit
    quantity: QuantityOut


class WithdrawalOut(BaseModel):
    id: int
    reason_id: int
    reason_name: str
    date: EntryDate
    note: str | None
    total_quantity: QuantityOut
    total_quantity_by_unit: list[QuantityByUnitItemOut]
    lines: list[WithdrawalLineOut]

    @classmethod
    def of(cls, view: WithdrawalView) -> "WithdrawalOut":
        withdrawal = view.withdrawal
        assert withdrawal.id is not None, "only stored withdrawals go out"
        return cls(
            id=withdrawal.id,
            reason_id=withdrawal.reason_id,
            reason_name=view.reason_name,
            date=withdrawal.withdrawn_on,
            note=withdrawal.note,
            total_quantity=withdrawal.total_quantity.as_decimal(),
            total_quantity_by_unit=[
                QuantityByUnitItemOut(unit=unit, quantity=quantity.as_decimal())
                for unit, quantity in view.total_quantity_by_unit.items()
            ],
            lines=[
                WithdrawalLineOut(
                    product_id=line.variety_id,
                    product_name=view.variety_names[line.variety_id],
                    unit=view.units[line.variety_id],
                    quantity=line.quantity.as_decimal(),
                )
                for line in withdrawal.lines
            ],
        )


class EntryMovementOut(EntryOut):
    kind: Literal["entry"] = "entry"


class WithdrawalMovementOut(BaseModel):
    kind: Literal["withdrawal"] = "withdrawal"
    id: int
    date: EntryDate
    reason_id: int
    reason_name: str
    unit: Unit
    quantity: QuantityOut


MovementOut = EntryMovementOut | WithdrawalMovementOut


def movement_out(movement: Movement, unit: Unit) -> MovementOut:
    """One row of one Product's movements: every row is in that Product's `unit`."""
    if isinstance(movement, WithdrawalMovement):
        return WithdrawalMovementOut(
            id=movement.withdrawal_id,
            date=movement.withdrawn_on,
            reason_id=movement.reason_id,
            reason_name=movement.reason_name,
            unit=unit,
            quantity=movement.quantity.as_decimal(),
        )
    return EntryMovementOut(**EntryOut.of(movement, unit).model_dump())


class ReasonIn(BaseModel):
    name: str


class ReasonMoveIn(BaseModel):
    direction: Literal["up", "down"]


class ReasonOut(BaseModel):
    id: int
    name: str

    @classmethod
    def of(cls, reason: WithdrawalReasonEntity) -> "ReasonOut":
        return cls(id=reason.id, name=reason.name.value)

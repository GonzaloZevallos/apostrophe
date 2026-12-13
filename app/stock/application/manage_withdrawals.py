"""The stock withdrawal use cases (CONTEXT.md: Stock withdrawal): record, edit, delete,
read one, and read a variety's movements (its entries and withdrawals mixed).

A withdrawal is never refused for lack of stock, nor because its grams were already
drawn from lots (ADR-0009): the lots after it are worked out again on the next read.
Checks run in this order: the withdrawal (404), every line's variety (404, a missing one
before an archived one), the reason (404, one of another Business included), the domain
rules (422: a quantity above zero, at most two decimals, a reason, the date, at least one
line, the note), then `Unit.check` on each line against its own Product's Unit (422), last.
So a foreign variety never reaches the quantity, date or reason rules, and the Units are
read once per withdrawal, whatever its number of lines.
Each use case that writes commits once, at its end, through `Transaction`
(CODING_STANDARDS section 9).
"""

from __future__ import annotations

from collections.abc import Sequence
from dataclasses import dataclass
from datetime import date, datetime
from decimal import Decimal

from app.shared.transaction import Transaction
from app.shared.unit import QuantityByUnit, Unit
from app.stock.application.errors import VarietyNotFound
from app.stock.application.ports import (
    StockEntries,
    VarietyCatalog,
    WithdrawalMovement,
    WithdrawalReasons,
    Withdrawals,
)
from app.stock.application.variety_use import check_quantities, require_units, require_usable
from app.stock.domain.entry import StockEntry
from app.stock.domain.errors import (
    WithdrawalNotFound,
    WithdrawalReasonNotFound,
    WithdrawalVarietyNotFound,
)
from app.stock.domain.movement_order import ENTRY_RANK, WITHDRAWAL_RANK, MovementKey
from app.stock.domain.withdrawal import Withdrawal, WithdrawalLine

# A line as the request carries it: the variety and its grams, not yet validated.
LineInput = tuple[int, Decimal]


@dataclass(frozen=True)
class WithdrawalView:
    """A withdrawal with the name and Unit of each line's variety, its reason's current
    name, and its quantity total by Unit (never adding two Units), for the answer."""

    withdrawal: Withdrawal
    variety_names: dict[int, str]
    reason_name: str
    units: dict[int, Unit]
    total_quantity_by_unit: QuantityByUnit


Movement = StockEntry | WithdrawalMovement


def _built(
    catalog: VarietyCatalog,
    reasons: WithdrawalReasons,
    reason_id: int | None,
    withdrawn_on: date,
    note: str | None,
    lines: Sequence[LineInput],
    today: date,
    recorded_at: datetime,
    withdrawal_id: int | None,
    kept: frozenset[int],
) -> tuple[Withdrawal, dict[int, Unit]]:
    """`kept` holds the varieties the stored withdrawal already has on a line: only those
    may be archived (ADR-0032). A missing variety is refused before any archived one.
    Answers the withdrawal and the Units of its lines, read once with `require_units`
    (`UnitMissing` when one is left out, never a default)."""
    distinct = list(dict.fromkeys(variety_id for variety_id, _ in lines))
    for variety_id in distinct:
        if not catalog.exists(variety_id):
            raise WithdrawalVarietyNotFound()
    for variety_id in distinct:
        require_usable(catalog, variety_id, keeps=variety_id in kept)
    if reason_id is not None and reasons.get(reason_id) is None:
        raise WithdrawalReasonNotFound()
    withdrawal = Withdrawal.of(
        reason_id,
        withdrawn_on,
        note,
        tuple(WithdrawalLine.of(variety_id, quantity) for variety_id, quantity in lines),
        today,
        recorded_at,
        withdrawal_id,
    )
    units = require_units(catalog, distinct)
    check_quantities(units, [(line.variety_id, line.quantity) for line in withdrawal.lines])
    return withdrawal, units


def _viewed(
    catalog: VarietyCatalog,
    reasons: WithdrawalReasons,
    withdrawal: Withdrawal,
    units: dict[int, Unit],
) -> WithdrawalView:
    names = catalog.names()
    reason = reasons.get(withdrawal.reason_id)
    assert reason is not None, "a stored withdrawal's reason exists (RESTRICT foreign key)"
    return WithdrawalView(
        withdrawal,
        {line.variety_id: names[line.variety_id] for line in withdrawal.lines},
        reason.name.value,
        units,
        QuantityByUnit((units[line.variety_id], line.quantity) for line in withdrawal.lines),
    )


def _stored(withdrawals: Withdrawals, withdrawal_id: int) -> Withdrawal:
    withdrawal = withdrawals.by_id(withdrawal_id)
    if withdrawal is None:
        raise WithdrawalNotFound()
    return withdrawal


def record_withdrawal(
    withdrawals: Withdrawals,
    catalog: VarietyCatalog,
    reasons: WithdrawalReasons,
    transaction: Transaction,
    *,
    reason_id: int | None,
    withdrawn_on: date,
    note: str | None,
    lines: Sequence[LineInput],
    today: date,
    now: datetime,
) -> WithdrawalView:
    withdrawal, units = _built(
        catalog, reasons, reason_id, withdrawn_on, note, lines, today, now, None, frozenset()
    )
    stored = withdrawals.add(withdrawal)
    transaction.commit()
    return _viewed(catalog, reasons, stored, units)


def edit_withdrawal(
    withdrawals: Withdrawals,
    catalog: VarietyCatalog,
    reasons: WithdrawalReasons,
    transaction: Transaction,
    withdrawal_id: int,
    *,
    reason_id: int | None,
    withdrawn_on: date,
    note: str | None,
    lines: Sequence[LineInput],
    today: date,
) -> WithdrawalView:
    """`id` and `recorded_at` carry through from the stored withdrawal: an edit never
    changes either."""
    existing = _stored(withdrawals, withdrawal_id)
    updated, units = _built(
        catalog,
        reasons,
        reason_id,
        withdrawn_on,
        note,
        lines,
        today,
        existing.recorded_at,
        existing.id,
        frozenset(line.variety_id for line in existing.lines),
    )
    stored = withdrawals.replace(updated)
    transaction.commit()
    return _viewed(catalog, reasons, stored, units)


def delete_withdrawal(
    withdrawals: Withdrawals, transaction: Transaction, withdrawal_id: int
) -> None:
    withdrawal = _stored(withdrawals, withdrawal_id)
    assert withdrawal.id is not None
    withdrawals.remove(withdrawal.id)
    transaction.commit()


def read_withdrawal(
    withdrawals: Withdrawals,
    catalog: VarietyCatalog,
    reasons: WithdrawalReasons,
    withdrawal_id: int,
) -> WithdrawalView:
    withdrawal = _stored(withdrawals, withdrawal_id)
    units = require_units(catalog, {line.variety_id for line in withdrawal.lines})
    return _viewed(catalog, reasons, withdrawal, units)


def _newest_first(movement: Movement) -> tuple[int, int, int, int]:
    """The movement order's sort key (`movement_order.py`): an entry ranks before a
    withdrawal that ties it."""
    match movement:
        case StockEntry():
            assert movement.id is not None
            key = MovementKey(movement.entry_date, movement.recorded_at, ENTRY_RANK, movement.id)
        case WithdrawalMovement():
            key = MovementKey(
                movement.withdrawn_on,
                movement.recorded_at,
                WITHDRAWAL_RANK,
                movement.withdrawal_id,
            )
    return key.newest_first()


def read_movements(
    entries: StockEntries,
    withdrawals: Withdrawals,
    catalog: VarietyCatalog,
    variety_id: int,
) -> list[Movement]:
    """A variety's stock entries and withdrawals mixed, newest first. A variety that is
    not this business's raises stock's internal `VarietyNotFound`, which the router
    turns into the one `variety.not_found` 404, so another business's variety reveals
    nothing."""
    if not catalog.exists(variety_id):
        raise VarietyNotFound()
    movements: list[Movement] = [
        *entries.for_varieties({variety_id}),
        *withdrawals.movements_of(variety_id),
    ]
    return sorted(movements, key=_newest_first)

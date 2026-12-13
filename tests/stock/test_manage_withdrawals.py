"""`manage_withdrawals.edit_withdrawal` with fake ports: the Unit check runs on every edit,
even one that only changes the note."""

from collections.abc import Collection
from datetime import UTC, date, datetime

import pytest

from app.shared.quantity import Quantity, QuantityTooManyDecimals
from app.shared.unit import Unit
from app.stock.application.manage_withdrawals import edit_withdrawal
from app.stock.application.ports import WithdrawalMovement
from app.stock.domain.withdrawal import Withdrawal, WithdrawalLine
from app.stock.domain.withdrawal_reason import ReasonName, WithdrawalReason
from tests.fakes.transaction import RecordingTransaction

TODAY = date(2026, 10, 6)
RECORDED_AT = datetime(2026, 10, 6, 12, 0, tzinfo=UTC)


class _Catalog:
    """Product 1 exists, is usable, and is counted by the unit."""

    def __init__(self) -> None:
        self.units_calls: list[list[int]] = []

    def exists(self, variety_id: int) -> bool:
        return variety_id == 1

    def usable(self, variety_id: int) -> bool:
        return variety_id == 1

    def units(self, variety_ids: Collection[int]) -> dict[int, Unit]:
        self.units_calls.append(sorted(variety_ids))
        return {variety_id: Unit.UNIT for variety_id in variety_ids if variety_id == 1}

    def archived_ids(self) -> list[int]:
        return []

    def listed_ids(self) -> list[int]:
        return [1]

    def names(self) -> dict[int, str]:
        return {1: "Maceta"}


class _Reasons:
    """Reason 1 exists; the use case only reads it."""

    def all(self) -> list[WithdrawalReason]:
        return [self._marketing]

    _marketing = WithdrawalReason(1, ReasonName("Marketing"), 0)

    def get(self, reason_id: int) -> WithdrawalReason | None:
        return self._marketing if reason_id == 1 else None

    def add(self, name: ReasonName, position: int) -> WithdrawalReason:
        raise NotImplementedError

    def save(self, reason: WithdrawalReason) -> WithdrawalReason:
        raise NotImplementedError

    def reorder(self, reason_ids: list[int]) -> None:
        raise NotImplementedError

    def count(self) -> int:
        return 1

    def has_withdrawals(self, reason_id: int) -> bool:
        return True

    def remove(self, reason_id: int) -> bool:
        raise NotImplementedError


class _Withdrawals:
    """Holds one stored withdrawal whose 2.5 line a unit Product now refuses."""

    def __init__(self) -> None:
        self.stored = Withdrawal(
            reason_id=1,
            withdrawn_on=TODAY,
            note="antes",
            lines=(WithdrawalLine(1, Quantity(250)),),
            recorded_at=RECORDED_AT,
            id=7,
        )
        self.replaced = 0

    def by_id(self, withdrawal_id: int) -> Withdrawal | None:
        return self.stored if withdrawal_id == 7 else None

    def add(self, withdrawal: Withdrawal) -> Withdrawal:
        raise NotImplementedError

    def replace(self, withdrawal: Withdrawal) -> Withdrawal:
        self.replaced += 1
        self.stored = withdrawal
        return withdrawal

    def remove(self, withdrawal_id: int) -> None:
        raise NotImplementedError

    def movements_of(self, variety_id: int) -> list[WithdrawalMovement]:
        return []


def test_a_note_only_edit_of_a_line_its_unit_refuses_is_refused_and_nothing_is_saved() -> None:
    withdrawals = _Withdrawals()
    before = withdrawals.stored
    catalog = _Catalog()
    transaction = RecordingTransaction()

    with pytest.raises(QuantityTooManyDecimals):
        edit_withdrawal(
            withdrawals,
            catalog,
            _Reasons(),
            transaction,
            7,
            reason_id=1,
            withdrawn_on=TODAY,
            note="despues",
            lines=[(1, Quantity(250).as_decimal())],
            today=TODAY,
        )

    assert withdrawals.stored is before
    assert withdrawals.replaced == 0
    assert transaction.commits == 0
    assert catalog.units_calls == [[1]]

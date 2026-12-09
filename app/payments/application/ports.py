"""What payments needs from storage (docs/adr/0001, docs/adr/0004): each port is built
for one business, so a record of another business is, from here, a record that does
not exist.
"""

from __future__ import annotations

from collections.abc import Collection, Mapping, Sequence
from dataclasses import dataclass, field
from datetime import date, datetime
from typing import Protocol

from app.payments.domain.settlement import Ledger
from app.shared.money import MoneyFormat
from app.shared.payment_method import PaymentMethodId
from app.shared.pricing_settings import PricingSettings
from app.shared.recorder import Recorder


@dataclass(frozen=True)
class NamedLedger:
    """One customer's id, current name, ledger and stored Customer type (`Ledgers.all`'s
    own shape): `debtors` needs the name to break an owing-since tie and the type to
    show it, never a second query. The stored type is always the real one; only
    `debtors` decides whether it is shown."""

    id: int
    name: str
    ledger: Ledger
    phone: str | None = field(repr=False)
    customer_type_id: int | None = None


@dataclass(frozen=True)
class StoredPayment:
    """What `Payments.get` answers for a payment that exists in this business: its id
    and its `sale_id`, the one fact `delete_payment` needs to tell an on-the-spot
    payment from a later one (the plan's invariant: the delete decides "on the spot"
    only on a row that read returned)."""

    id: int
    sale_id: int | None


class MoneyFormatReader(Protocol):
    """How the business shows money: its symbol and decimals, never the scale it stores
    amounts at (docs/adr/0055, docs/adr/0058). Built for one business."""

    def current(self) -> MoneyFormat: ...


class PricingSettingsReader(Protocol):
    """The business's pricing switches, read through payments' own port: payments never
    imports `app.pricing_settings` (docs/adr/0034). Built for one business."""

    def current(self) -> PricingSettings: ...


class Ledgers(Protocol):
    """A business's customers, read into `settle()`'s own `Ledger` shape. Built for
    one business: every statement filters on it."""

    def for_customer(self, customer_id: int) -> Ledger | None:
        """`None` when the customer does not exist in this business."""
        ...

    def for_customers(self, customer_ids: Collection[int]) -> Mapping[int, Ledger]:
        """A ledger per id that exists in this business; an id that does not is
        simply absent from the mapping."""
        ...

    def all(self) -> Sequence[NamedLedger]:
        """Every customer of this business, each with its own ledger."""
        ...


class Payments(Protocol):
    """Later payments of one business (the plan's invariant: payments' repository
    inserts and deletes only `LATER` rows; sales' repository never writes a row
    without `sale_id`)."""

    def get(self, payment_id: int) -> StoredPayment | None:
        """`None` when the payment does not exist in this business."""
        ...

    def insert_later(
        self,
        customer_id: int,
        paid_on: date,
        amount: int,
        method: PaymentMethodId,
        recorded_at: datetime,
        *,
        recorder: Recorder,
    ) -> int:
        """One guarded `INSERT … SELECT` that stores `recorder` with the row: raises
        `PaymentAboveBalance` and inserts no row when `amount` exceeds the customer's current
        balance, and `PaymentMethodUnavailable` when the method is not an offered one of this
        business, never a read followed by an unconditional insert. Answers the new row's id."""
        ...

    def delete_later(self, payment_id: int) -> int:
        """Guarded by `LATER`, `id` and `business_id`: answers the number of rows
        deleted, 0 or 1."""
        ...

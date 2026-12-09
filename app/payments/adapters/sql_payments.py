"""The `Payments` port over SQLAlchemy, for one business (docs/adr/0004, docs/adr/0012):
`insert_later` and `delete_later` are its only writes, and both touch only `LATER`
rows — a later payment never carries a `sale_id` (the plan's invariant).
"""

from __future__ import annotations

from datetime import date, datetime
from typing import cast

from sqlalchemy import CursorResult, exists, func, insert, literal, null, select
from sqlalchemy import delete as sa_delete
from sqlalchemy.orm import Session

from app.accounts.adapters.tables import UserRow
from app.db import (
    money_of_domain,
    money_scale_factor,
    money_stored_value,
    scaled,
)
from app.payment_methods.adapters.tables import PaymentMethodRow
from app.payments.adapters.tables import LATER, PaymentRow
from app.payments.application.ports import StoredPayment
from app.payments.domain.payment import PaymentAboveBalance
from app.sales.adapters.tables import SaleLineRow, SaleRow
from app.shared.payment_method import PaymentMethodId, PaymentMethodUnavailable
from app.shared.recorder import Recorder


class SqlPayments:
    def __init__(self, session: Session, business_id: int) -> None:
        self._session = session
        self._business_id = business_id

    def get(self, payment_id: int) -> StoredPayment | None:
        row = self._session.execute(
            select(PaymentRow.id, PaymentRow.sale_id).where(
                PaymentRow.id == payment_id, PaymentRow.business_id == self._business_id
            )
        ).first()
        return None if row is None else StoredPayment(id=row.id, sale_id=row.sale_id)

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
        """One `INSERT … SELECT … WHERE :amount <= bought - paid` (ADR-0012): bought
        is shipping summed over `sale` plus line totals summed over `sale_line`, in
        separate scalar subqueries, never one sum over their join; paid is every
        payment of the customer. Every subquery filters on `business_id` and
        `customer_id`. No returned row — the row the guard would read having changed
        since the domain's own check, or simply wrong — raises `PaymentAboveBalance`
        and leaves no row behind: never a read followed by an unconditional insert.

        The new id comes from the statement's own `RETURNING`, never
        `CursorResult.lastrowid`: that DBAPI-specific accessor comes back `None` for a
        result-less `INSERT … SELECT` on the libsql driver (ADR-0016), though the
        statement itself inserts the row correctly; `RETURNING` works the same way on
        both drivers.
        """
        # The guard compares in hundredths on both sides: the sums are read through
        # `scaled()` and the amount is bound as the hundredths it is, while the row is
        # written with the integer the business's column holds (docs/adr/0058).
        money = money_of_domain(self._session, self._business_id, amount)
        stored = money_stored_value(self._session, self._business_id, money)
        factor = money_scale_factor(self._session, self._business_id)
        shipping = (
            select(func.coalesce(func.sum(scaled(SaleRow.shipping_charged, factor)), 0))
            .where(
                SaleRow.business_id == self._business_id,
                SaleRow.customer_id == customer_id,
            )
            .scalar_subquery()
        )
        line_totals = (
            select(func.coalesce(func.sum(scaled(SaleLineRow.line_total, factor)), 0))
            .select_from(SaleLineRow)
            .join(SaleRow, SaleRow.id == SaleLineRow.sale_id)
            .where(
                SaleLineRow.business_id == self._business_id,
                SaleRow.customer_id == customer_id,
            )
            .scalar_subquery()
        )
        paid = (
            select(func.coalesce(func.sum(scaled(PaymentRow.amount, factor)), 0))
            .where(
                PaymentRow.business_id == self._business_id,
                PaymentRow.customer_id == customer_id,
            )
            .scalar_subquery()
        )

        guarded_select = select(
            literal(self._business_id),
            literal(customer_id),
            null(),
            literal(paid_on),
            literal(stored),
            literal(method.value),
            literal(recorded_at),
            select(UserRow.id)
            .where(
                UserRow.id == recorder.app_user_id,
                UserRow.business_id == self._business_id,
            )
            .scalar_subquery(),
            literal(recorder.initials),
        ).where(
            literal(money.hundredths) <= (shipping + line_totals) - paid,
            exists().where(
                PaymentMethodRow.id == method.value,
                PaymentMethodRow.business_id == self._business_id,
                PaymentMethodRow.archived_at.is_(None),
            ),
        )

        statement = (
            insert(PaymentRow)
            .from_select(
                [
                    "business_id",
                    "customer_id",
                    "sale_id",
                    "paid_on",
                    "amount",
                    "payment_method_id",
                    "recorded_at",
                    "recorded_by_app_user_id",
                    "recorded_by_initials",
                ],
                guarded_select,
            )
            .returning(PaymentRow.id)
        )
        row = self._session.execute(statement).first()
        if row is None:
            # Same uncommitted transaction: this read tells which half of the guard failed.
            if not self._offered(method):
                raise PaymentMethodUnavailable()
            raise PaymentAboveBalance()
        self._session.flush()
        return int(row.id)

    def _offered(self, method: PaymentMethodId) -> bool:
        return (
            self._session.execute(
                select(PaymentMethodRow.id).where(
                    PaymentMethodRow.id == method.value,
                    PaymentMethodRow.business_id == self._business_id,
                    PaymentMethodRow.archived_at.is_(None),
                )
            ).first()
            is not None
        )

    def delete_later(self, payment_id: int) -> int:
        result = cast(
            CursorResult[tuple[object, ...]],
            self._session.execute(
                sa_delete(PaymentRow).where(
                    PaymentRow.id == payment_id,
                    PaymentRow.business_id == self._business_id,
                    LATER,
                )
            ),
        )
        self._session.flush()
        return result.rowcount

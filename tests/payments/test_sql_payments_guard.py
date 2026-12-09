"""`SqlPayments.insert_later`'s own guard, over real SQLite (CODING_STANDARDS section
5, ADR-0012): the plan's invariant that recording a later payment refuses above the
balance in the domain first, then through one guarded `INSERT … SELECT`, never a read
followed by an unconditional insert — and that the guard's own figure, worked out in
SQL, equals `settle()`'s balance.

A customer and their sales come from the `client` fixture over HTTP; only
`SqlPayments.insert_later`, the seam under test, is built and called directly, the
same way `tests/sales/test_sql_sales.py` calls `SqlSales` directly over rows it seeded
through the API.
"""

from __future__ import annotations

from datetime import UTC, datetime

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import func, select, text
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session

from app.customers.adapters.tables import CustomerRow
from app.payments.adapters.sql_payments import SqlPayments
from app.payments.adapters.tables import PaymentRow
from app.payments.domain.payment import PaymentAboveBalance
from app.shared.payment_method import PaymentMethodId
from app.shared.recorder import Recorder

RECORDED_AT = datetime(2026, 9, 28, 12, 0, tzinfo=UTC)


def _business_id_of_customer(engine: Engine, customer_id: int) -> int:
    with Session(engine) as session:
        row = session.scalar(select(CustomerRow).where(CustomerRow.id == customer_id))
        assert row is not None
        return row.business_id


def _seed(client: TestClient) -> int:
    """One customer with every shape the guard's sums must handle: a two-line sale
    with shipping, left owing; a cash sale; a sale recorded with no customer and
    assigned later; a $0 gift sale; a partial later payment."""
    variety = client.post("/api/products", json={"name": "Guard variety"}).json()
    client.post(
        f"/api/products/{variety['id']}/prices",
        json={"effective_from": "2026-01-01", "list_price": 1_000},
    )
    customer = client.post(
        "/customers",
        json={"name": "Guard customer", "phone": "11 2222-3333", "phone_country": "AR"},
    ).json()
    customer_id: int = customer["id"]

    client.post(
        "/sales",
        json={
            "customer_id": customer_id,
            "payment": {"kind": "owing"},
            "shipping_charged": 500,
            "lines": [
                {"product_id": variety["id"], "quantity": "10"},
                {"product_id": variety["id"], "quantity": "5"},
            ],
        },
    )
    client.post(
        "/sales",
        json={
            "customer_id": customer_id,
            "payment": {"kind": "paid", "payment_method_id": 1},
            "lines": [{"product_id": variety["id"], "quantity": "2"}],
        },
    )
    unassigned = client.post(
        "/sales",
        json={
            "payment": {"kind": "paid", "payment_method_id": 1},
            "lines": [{"product_id": variety["id"], "quantity": "1"}],
        },
    ).json()
    assigned = client.put(f"/sales/{unassigned['id']}/customer", json={"customer_id": customer_id})
    assert assigned.status_code == 200, assigned.text
    client.post(
        "/sales",
        json={
            "customer_id": customer_id,
            "lines": [{"product_id": variety["id"], "quantity": "3", "gift": True}],
        },
    )

    account = client.get(f"/customers/{customer_id}/account").json()
    balance = account["balance"]
    partial = client.post(
        f"/customers/{customer_id}/payments",
        json={"paid_on": "2026-09-20", "amount": min(1_000, balance), "payment_method_id": 1},
    )
    assert partial.status_code == 201, partial.text

    return customer_id


def _balance(client: TestClient, customer_id: int) -> int:
    account = client.get(f"/customers/{customer_id}/account").json()
    balance: int = account["balance"]
    return balance


def _payment_count(engine: Engine, business_id: int) -> int:
    with Session(engine) as session:
        count = session.scalar(
            select(func.count())
            .select_from(PaymentRow)
            .where(PaymentRow.business_id == business_id)
        )
        assert count is not None
        return count


def test_insert_later_refuses_one_above_the_balance_and_adds_no_row(
    client: TestClient, engine: Engine
) -> None:
    customer_id = _seed(client)
    business_id = _business_id_of_customer(engine, customer_id)
    balance = _balance(client, customer_id)
    assert balance > 0, "the seeded ledger leaves this customer owing"

    before = _payment_count(engine, business_id)
    with Session(engine) as session:
        payments = SqlPayments(session, business_id)
        try:
            payments.insert_later(
                customer_id,
                RECORDED_AT.date(),
                balance + 1,
                PaymentMethodId(1),
                RECORDED_AT,
                recorder=Recorder(1, "TS"),
            )
            raised = False
        except PaymentAboveBalance:
            raised = True
        session.rollback()

    assert raised, "an amount one above the balance must be refused"
    assert _payment_count(engine, business_id) == before


def test_insert_later_accepts_exactly_the_balance(client: TestClient, engine: Engine) -> None:
    """The guard's own figure, worked out in SQL, equals `settle()`'s balance (the
    plan's invariant): proven here by accepting exactly that balance, not a penny
    more — the negative case above, not only this positive one."""
    customer_id = _seed(client)
    business_id = _business_id_of_customer(engine, customer_id)
    balance = _balance(client, customer_id)

    with Session(engine) as session:
        payments = SqlPayments(session, business_id)
        payments.insert_later(
            customer_id,
            RECORDED_AT.date(),
            balance,
            PaymentMethodId(1),
            RECORDED_AT,
            recorder=Recorder(1, "TS"),
        )
        session.commit()

    assert _balance(client, customer_id) == 0


def test_a_stale_read_is_refused_by_the_second_insert(client: TestClient, engine: Engine) -> None:
    """Two inserts against the same stale balance: the first spends it, so the second
    — built from a balance read before either ran — must still be refused. This is
    what makes the guard a single statement rather than a read followed by an
    unconditional insert: the check happens at insert time, against the row as it
    stands then, not against a figure read earlier."""
    customer_id = _seed(client)
    business_id = _business_id_of_customer(engine, customer_id)
    stale_balance = _balance(client, customer_id)
    assert stale_balance > 0

    with Session(engine) as session:
        payments = SqlPayments(session, business_id)
        payments.insert_later(
            customer_id,
            RECORDED_AT.date(),
            stale_balance,
            PaymentMethodId(1),
            RECORDED_AT,
            recorder=Recorder(1, "TS"),
        )
        session.commit()

    with Session(engine) as session:
        payments = SqlPayments(session, business_id)
        try:
            payments.insert_later(
                customer_id,
                RECORDED_AT.date(),
                stale_balance,
                PaymentMethodId(1),
                RECORDED_AT,
                recorder=Recorder(1, "TS"),
            )
            refused = False
        except PaymentAboveBalance:
            refused = True
        session.rollback()

    assert refused, "the stale amount must be refused once the first insert has spent it"


def test_insert_later_accepts_exactly_the_remainder_of_a_hand_lowered_deposit(
    client: TestClient, engine: Engine, money_scale: int
) -> None:
    """The guard's own sum reads the sale's total minus its stored on-the-spot amount, a
    deliberate second sum (ADR 20261125): it accepts exactly the remainder and refuses one
    smallest unit more, at both money scales."""
    product = client.post("/api/products", json={"name": "Guard deposit"}).json()
    client.post(
        f"/api/products/{product['id']}/prices",
        json={"effective_from": "2026-01-01", "list_price": 1_000},
    )
    customer = client.post(
        "/customers",
        json={"name": "Deposit customer", "phone": "11 2222-4444", "phone_country": "AR"},
    ).json()
    customer_id: int = customer["id"]
    sold = client.post(
        "/sales",
        json={
            "customer_id": customer_id,
            "payment": {"kind": "paid", "payment_method_id": 1},
            "lines": [{"product_id": product["id"], "quantity": "1"}],
        },
    )
    assert sold.status_code == 201, sold.text
    with engine.begin() as connection:
        connection.execute(
            text("UPDATE payment SET amount = :amount WHERE sale_id IS NOT NULL"),
            {"amount": 400 * 10**money_scale},
        )
    business_id = _business_id_of_customer(engine, customer_id)
    remainder = 600

    with Session(engine) as session:
        payments = SqlPayments(session, business_id)
        with pytest.raises(PaymentAboveBalance):
            payments.insert_later(
                customer_id,
                RECORDED_AT.date(),
                remainder + 1,
                PaymentMethodId(1),
                RECORDED_AT,
                recorder=Recorder(1, "TS"),
            )
        session.rollback()
    assert _payment_count(engine, business_id) == 1

    with Session(engine) as session:
        SqlPayments(session, business_id).insert_later(
            customer_id,
            RECORDED_AT.date(),
            remainder,
            PaymentMethodId(1),
            RECORDED_AT,
            recorder=Recorder(1, "TS"),
        )
        session.commit()
    assert _payment_count(engine, business_id) == 2

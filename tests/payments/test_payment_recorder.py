"""Recording a Payment stores the session User as its Recorder (GH-1057 part 2): through
`TestClient`, the real adapters, and storage read back through the engine."""

from __future__ import annotations

from datetime import UTC, date, datetime
from typing import Any

from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session

from app.accounts.adapters.tables import UserRow
from app.money_format.adapters.reader import SqlMoneyFormat
from app.payments.adapters.tables import PaymentRow
from app.products.adapters.import_port import ProductsImport
from app.products.adapters.tables import PriceEntryRow
from app.sales.adapters.import_port import SalesImport
from app.sales.adapters.tables import SaleRow
from app.shared.pricing_settings import PricingSettings
from app.shared.quantity import Quantity
from app.spreadsheet_import.application.no_commit import NoCommit
from app.spreadsheet_import.application.ports import SaleCheckInput
from app.spreadsheet_import.domain.rows import PriceHistoryRow, SheetRef
from tests.conftest import PASSWORD, signed_in

COMBINING = "́"
WIDE_LOCAL = "a" + COMBINING * 40
FEFF_LOCAL = "﻿"
Row = dict[str, Any]


def _user_id(engine: Engine, email: str) -> int:
    with Session(engine) as session:
        row = session.scalar(select(UserRow).where(UserRow.email == email))
        assert row is not None and row.id is not None
        return row.id


def _payments(engine: Engine) -> list[PaymentRow]:
    with Session(engine) as session:
        rows = list(session.scalars(select(PaymentRow).order_by(PaymentRow.id)))
        session.expunge_all()
        return rows


def _variety(client: TestClient) -> int:
    variety: dict[str, int] = client.post("/api/products", json={"name": "Variety"}).json()
    client.post(
        f"/api/products/{variety['id']}/prices",
        json={"effective_from": "2026-01-01", "list_price": 1_000},
    )
    return variety["id"]


def _customer(client: TestClient, name: str = "Customer", phone: str = "11 2000-0000") -> int:
    body: dict[str, int] = client.post(
        "/customers", json={"name": name, "phone": phone, "phone_country": "AR"}
    ).json()
    return body["id"]


def _sale(
    client: TestClient, variety_id: int, payment: dict[str, Any], customer_id: int | None = None
) -> int:
    response = client.post(
        "/sales",
        json={
            "customer_id": customer_id,
            "payment": payment,
            "date": "2026-09-14",
            "lines": [{"product_id": variety_id, "quantity": "10"}],
        },
    )
    assert response.status_code == 201, response.text
    result: int = response.json()["id"]
    return result


def _record_later(client: TestClient, customer_id: int) -> None:
    response = client.post(
        f"/customers/{customer_id}/payments",
        json={"paid_on": "2026-09-20", "amount": 500, "payment_method_id": 1},
    )
    assert response.status_code == 201, response.text


def _partner(client: TestClient, anonymous_client: TestClient, local: str) -> tuple[str, str]:
    """A User who joins the client's business through its join Invitation; the email and
    the session token."""
    token = client.post("/invitations").json()["url"].rsplit("/", 1)[-1]
    email = f"{local}@example.com"
    accepted = anonymous_client.post(
        f"/invitations/{token}/accept",
        json={"email": email, "password": PASSWORD, "business_name": "Ignored"},
    )
    assert accepted.status_code == 201, accepted.text
    return email, accepted.json()["token"]


def test_a_later_payment_stores_the_session_user_and_when_it_was_recorded(
    client: TestClient, engine: Engine
) -> None:
    customer_id = _customer(client)
    _sale(client, _variety(client), {"kind": "owing"}, customer_id)

    _record_later(client, customer_id)

    [stored] = _payments(engine)
    assert stored.recorded_by_app_user_id == _user_id(engine, "uno@example.com")
    assert stored.recorded_by_initials == "UN"
    assert stored.recorded_at is not None


def test_an_on_the_spot_payment_stores_the_user_and_the_sales_recorded_at(
    client: TestClient, engine: Engine
) -> None:
    _sale(client, _variety(client), {"kind": "paid", "payment_method_id": 1})

    [stored] = _payments(engine)
    with Session(engine) as session:
        sale = session.scalars(select(SaleRow)).one()
        assert stored.recorded_at == sale.recorded_at
    assert stored.recorded_by_app_user_id == _user_id(engine, "uno@example.com")
    assert stored.recorded_by_initials == "UN"


def test_a_user_with_a_very_long_email_mark_records_both_kinds_within_32_code_points(
    client: TestClient, anonymous_client: TestClient, engine: Engine
) -> None:
    variety_id = _variety(client)
    customer_id = _customer(client)
    _sale(client, variety_id, {"kind": "owing"}, customer_id)
    email, token = _partner(client, anonymous_client, WIDE_LOCAL)
    partner = signed_in(anonymous_client, token)

    _record_later(partner, customer_id)
    _sale(partner, variety_id, {"kind": "paid", "payment_method_id": 1})

    later, on_the_spot = _payments(engine)
    for stored in (later, on_the_spot):
        assert stored.recorded_by_app_user_id == _user_id(engine, email)
        assert stored.recorded_by_initials is not None
        assert 0 < len(stored.recorded_by_initials) <= 32


def test_a_user_whose_email_is_only_feff_records_with_the_fallback_mark(
    client: TestClient, anonymous_client: TestClient, engine: Engine
) -> None:
    variety_id = _variety(client)
    customer_id = _customer(client)
    _sale(client, variety_id, {"kind": "owing"}, customer_id)
    _email, token = _partner(client, anonymous_client, FEFF_LOCAL)
    partner = signed_in(anonymous_client, token)

    _record_later(partner, customer_id)
    _sale(partner, variety_id, {"kind": "paid", "payment_method_id": 1})

    later, on_the_spot = _payments(engine)
    assert later.recorded_by_initials == on_the_spot.recorded_by_initials == "?"


def test_a_spreadsheet_import_leaves_both_columns_null(client: TestClient, engine: Engine) -> None:
    with Session(engine) as session:
        business_id = session.scalars(select(UserRow.business_id)).one()
        products = ProductsImport(session, business_id, SqlMoneyFormat(session, business_id))
        variety_id = products.write_variety("Blue Dream", NoCommit())
        products.write_price_entry(
            variety_id,
            PriceHistoryRow(
                ref=SheetRef(sheet="Ajustes", row=37),
                variety="Blue Dream",
                effective=date(2026, 1, 1),
                list_price=1_000,
                bulk_price=None,
                bulk_minimum=None,
            ),
            NoCommit(),
        )
        SalesImport(session, business_id).write_sale(
            variety_id,
            None,
            SaleCheckInput(
                variety_key="blue dream",
                quantity=Quantity.of(1),
                has_customer=False,
                vip=False,
                gift=False,
                special_total=None,
                shipping=0,
                method="cash",
                left_owing=False,
                sale_date=date(2026, 6, 15),
                note=None,
            ),
            datetime(2026, 6, 15, 12, tzinfo=UTC),
            date(2026, 6, 15),
            NoCommit(),
            PricingSettings(is_bulk_pricing=True, is_vip_customers=True),
        )
        session.commit()
        assert session.scalars(select(PriceEntryRow)).first() is not None

    [stored] = _payments(engine)
    assert stored.recorded_by_app_user_id is None
    assert stored.recorded_by_initials is None


def test_assigning_a_customer_by_another_user_leaves_the_recorder_and_time_alone(
    client: TestClient, anonymous_client: TestClient, engine: Engine
) -> None:
    sale_id = _sale(client, _variety(client), {"kind": "paid", "payment_method_id": 1})
    customer_id = _customer(client)
    [before] = _payments(engine)
    assert before.recorded_by_app_user_id == _user_id(engine, "uno@example.com")
    assert before.customer_id is None
    _email, token = _partner(client, anonymous_client, "socio")

    assigned = signed_in(anonymous_client, token).put(
        f"/sales/{sale_id}/customer", json={"customer_id": customer_id}
    )

    assert assigned.status_code == 200, assigned.text
    [after] = _payments(engine)
    assert after.customer_id == customer_id
    assert after.recorded_by_app_user_id == before.recorded_by_app_user_id
    assert after.recorded_by_initials == before.recorded_by_initials == "UN"
    assert after.recorded_at == before.recorded_at

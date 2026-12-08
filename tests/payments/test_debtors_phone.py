"""`GET /payments/debtors` carries each debtor's stored phone (GH-498 part 5).

Seams: the HTTP API through `TestClient`, and the `repr` of the response schemas, which never
holds the number.
"""

from __future__ import annotations

from decimal import Decimal
from typing import Any

from fastapi.testclient import TestClient

from app.payments.adapters.schemas import DebtorCustomerOut, DebtorOut

STORED = "+5491123456789"
GROUPED = "11 2345-6789"


def _priced_variety(client: TestClient) -> int:
    variety: dict[str, int] = client.post("/api/products", json={"name": "Variety"}).json()
    client.post(
        f"/api/products/{variety['id']}/prices",
        json={"effective_from": "2026-01-01", "list_price": 1_000},
    )
    return variety["id"]


def _debtor(client: TestClient, variety_id: int, name: str, phone: str | None) -> int:
    body: dict[str, Any] = {"name": name}
    if phone is not None:
        body.update(phone=phone, phone_country="AR")
    created = client.post("/customers", json=body)
    assert created.status_code == 201, created.text
    customer_id: int = created.json()["id"]
    sale = client.post(
        "/sales",
        json={
            "customer_id": customer_id,
            "payment": {"kind": "owing"},
            "date": "2026-09-14",
            "lines": [{"product_id": variety_id, "quantity": "2"}],
        },
    )
    assert sale.status_code == 201, sale.text
    return customer_id


def _rows(client: TestClient, query: str = "") -> dict[int, dict[str, Any]]:
    response = client.get(f"/payments/debtors{query}")
    assert response.status_code == 200, response.text
    return {row["customer"]["id"]: row for row in response.json()["debtors"]}


def test_a_debtor_carries_the_stored_phone_not_the_grouped_one(client: TestClient) -> None:
    variety_id = _priced_variety(client)
    customer_id = _debtor(client, variety_id, "Ana", GROUPED)
    shown = client.get(f"/customers/{customer_id}").json()
    assert shown["phone_display"] != STORED

    rows = _rows(client)

    assert rows[customer_id]["customer"]["phone"] == STORED == shown["phone"]
    assert rows[customer_id]["customer"]["phone"] != shown["phone_display"]


def test_a_debtor_with_no_phone_carries_null_never_an_empty_string(client: TestClient) -> None:
    variety_id = _priced_variety(client)
    customer_id = _debtor(client, variety_id, "Beto", None)

    rows = _rows(client)

    assert "phone" in rows[customer_id]["customer"]
    assert rows[customer_id]["customer"]["phone"] is None


def test_the_phone_is_sent_with_and_without_the_lines(client: TestClient) -> None:
    variety_id = _priced_variety(client)
    customer_id = _debtor(client, variety_id, "Ana", GROUPED)

    without = _rows(client)[customer_id]
    with_lines = _rows(client, "?with_lines=true")[customer_id]

    assert without["customer"]["phone"] == with_lines["customer"]["phone"] == STORED
    assert without["still_owing"] is None
    assert isinstance(with_lines["still_owing"], list)
    assert with_lines["still_owing"] != []


def test_another_business_never_sees_a_debtor_of_this_one(
    client: TestClient, other_client: TestClient
) -> None:
    customer_id = _debtor(client, _priced_variety(client), "Ana", GROUPED)

    assert customer_id in _rows(client)
    response = other_client.get("/payments/debtors")
    assert response.status_code == 200, response.text
    assert response.json()["debtors"] == []
    assert STORED not in response.text


def test_the_schemas_never_show_the_number_in_their_repr() -> None:
    customer = DebtorCustomerOut(id=1, name="Ana", phone=STORED)
    debtor = DebtorOut(
        customer=customer,
        balance=Decimal(2_000),
        owing_since=None,
        standing="owes",
        age_days=0,
        bucket="this_week",
        customer_type_id=None,
        still_owing=None,
    )

    assert STORED not in repr(customer)
    assert STORED not in repr(debtor)
    assert customer.phone == STORED

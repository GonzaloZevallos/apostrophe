"""The Customer's current type name on the Sales list row (GH-1278 part 2), at the HTTP
seam. `customer.type_name` is on the list row only (`GET /sales`, `POST /sales`,
`PUT /sales/{id}/customer`), gated by the Customer types switch in the application
layer; the detail has no such key."""

import itertools
from typing import Any

from fastapi.testclient import TestClient
from sqlalchemy.engine import Engine

from tests.pricing_switches import set_switches
from tests.vip_type import make_type, put_in_type

_phones = itertools.count(2000)


def _variety(client: TestClient) -> int:
    variety = client.post("/api/products", json={"name": "Lavanda"}).json()
    entry: dict[str, object] = {"effective_from": "2026-01-01", "list_price": 1_000}
    created = client.post(f"/api/products/{variety['id']}/prices", json=entry)
    assert created.status_code == 201, created.text
    return int(variety["id"])


def _customer(client: TestClient, name: str = "Juana") -> int:
    body = {"name": name, "phone": f"11 {next(_phones)}-0000", "phone_country": "AR"}
    return int(client.post("/customers", json=body).json()["id"])


def _type(client: TestClient, name: str) -> int:
    created = client.post("/api/customer-types", json={"name": name})
    assert created.status_code == 201, created.text
    return int(created.json()["id"])


def _sale_body(product_id: int, customer_id: int | None) -> dict[str, object]:
    body: dict[str, object] = {
        "payment": {"kind": "paid", "payment_method_id": 1},
        "lines": [{"product_id": product_id, "quantity": "1"}],
    }
    if customer_id is not None:
        body["customer_id"] = customer_id
    return body


def _sold(client: TestClient, product_id: int, customer_id: int | None) -> dict[str, Any]:
    created = client.post("/sales", json=_sale_body(product_id, customer_id))
    assert created.status_code == 201, created.text
    sale: dict[str, Any] = created.json()
    return sale


def _listed(client: TestClient, sale_id: int) -> dict[str, Any]:
    rows = [row for row in client.get("/sales").json() if row["id"] == sale_id]
    assert len(rows) == 1
    row: dict[str, Any] = rows[0]
    return row


def test_type_name_is_null_with_the_switch_off_and_vip_is_unchanged(
    client: TestClient, engine: Engine
) -> None:
    set_switches(engine, bulk=False, vip=False)
    product_id = _variety(client)
    customer_id = _customer(client)
    put_in_type(engine, customer_id, make_type(engine, "VIP", is_vip=True))
    sale = _sold(client, product_id, customer_id)

    row = _listed(client, sale["id"])

    assert row["customer"] == {"id": customer_id, "name": "Juana", "vip": True, "type_name": None}
    assert sale["customer"]["type_name"] is None
    assert sale["customer"]["vip"] is True


def test_type_name_is_null_without_a_customer_and_without_a_type(
    client: TestClient, engine: Engine
) -> None:
    set_switches(engine, bulk=False, vip=True)
    product_id = _variety(client)
    typeless = _customer(client)
    no_customer = _sold(client, product_id, None)
    no_type = _sold(client, product_id, typeless)

    assert _listed(client, no_customer["id"])["customer"] is None
    assert _listed(client, no_type["id"])["customer"]["type_name"] is None


def test_type_name_shows_the_types_name_with_the_switch_on(
    client: TestClient, engine: Engine
) -> None:
    set_switches(engine, bulk=False, vip=True)
    product_id = _variety(client)
    customer_id = _customer(client)
    put_in_type(engine, customer_id, _type(client, "Friends"))
    sale = _sold(client, product_id, customer_id)

    assert _listed(client, sale["id"])["customer"]["type_name"] == "Friends"
    assert sale["customer"]["type_name"] == "Friends"


def test_a_renamed_type_shows_its_new_name(client: TestClient, engine: Engine) -> None:
    set_switches(engine, bulk=False, vip=True)
    product_id = _variety(client)
    customer_id = _customer(client)
    type_id = _type(client, "Friends")
    put_in_type(engine, customer_id, type_id)
    sale = _sold(client, product_id, customer_id)

    renamed = client.patch(f"/api/customer-types/{type_id}", json={"name": "Family"})
    assert renamed.status_code == 200, renamed.text

    assert _listed(client, sale["id"])["customer"]["type_name"] == "Family"


def test_assigning_a_customer_shows_the_new_customers_type(
    client: TestClient, engine: Engine
) -> None:
    set_switches(engine, bulk=False, vip=True)
    product_id = _variety(client)
    customer_id = _customer(client)
    put_in_type(engine, customer_id, _type(client, "Friends"))
    sale = _sold(client, product_id, None)

    assigned = client.put(f"/sales/{sale['id']}/customer", json={"customer_id": customer_id})

    assert assigned.status_code == 200, assigned.text
    assert assigned.json()["customer"]["type_name"] == "Friends"


def test_the_detail_has_no_type_name_key(client: TestClient, engine: Engine) -> None:
    set_switches(engine, bulk=False, vip=True)
    product_id = _variety(client)
    customer_id = _customer(client)
    put_in_type(engine, customer_id, _type(client, "Friends"))
    sale = _sold(client, product_id, customer_id)

    detail = client.get(f"/sales/{sale['id']}").json()

    assert set(detail["customer"]) == {"id", "name", "vip"}


def test_the_post_and_put_bodies_equal_the_list_row_field_by_field(
    client: TestClient, engine: Engine
) -> None:
    set_switches(engine, bulk=False, vip=True)
    product_id = _variety(client)
    customer_id = _customer(client)
    put_in_type(engine, customer_id, _type(client, "Friends"))
    posted = _sold(client, product_id, customer_id)
    waiting = _sold(client, product_id, None)
    assigned = client.put(f"/sales/{waiting['id']}/customer", json={"customer_id": customer_id})

    for body in (posted, assigned.json()):
        row = _listed(client, body["id"])
        assert body.keys() == row.keys()
        for key in row:
            assert body[key] == row[key], key


def test_a_type_of_another_business_never_shows(
    client: TestClient, other_client: TestClient, engine: Engine
) -> None:
    set_switches(engine, bulk=False, vip=True)
    product_id = _variety(client)
    customer_id = _customer(client)
    foreign_type = _type(other_client, "Theirs")
    # An impossible state, built straight through the engine: the column is a plain
    # enforced foreign key, so it accepts a type of another business.
    put_in_type(engine, customer_id, foreign_type)
    sale = _sold(client, product_id, customer_id)

    assert _listed(client, sale["id"])["customer"]["type_name"] is None
    assert sale["customer"]["type_name"] is None

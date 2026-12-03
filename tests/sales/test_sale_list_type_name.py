"""The Customer's current type name on the Sales list row (`SaleOut.customer.type_name`),
at the HTTP seam over a real database: null unless the Customer types switch is on and
the sale's customer is in a type; the same row from `POST /sales` and `PUT /customer`;
absent from the Sale detail; never another business's type."""

import itertools
from typing import Any

from fastapi.testclient import TestClient
from sqlalchemy.engine import Engine

from tests.pricing_switches import set_switches
from tests.vip_type import make_type, put_in_type

_phones = itertools.count(1000)


def _variety(client: TestClient) -> int:
    variety = client.post("/api/products", json={"name": "Lavanda"}).json()
    entry = {"effective_from": "2026-01-01", "list_price": 1_000}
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


def _sale_body(product_id: int, customer_id: int | None) -> dict[str, Any]:
    body: dict[str, Any] = {
        "payment": {"kind": "paid", "payment_method_id": 1},
        "lines": [{"product_id": product_id, "quantity": "2"}],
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


def test_with_customer_types_off_the_name_is_hidden_and_vip_is_unchanged(
    client: TestClient, engine: Engine
) -> None:
    set_switches(engine, bulk=False, vip=False)
    product = _variety(client)
    customer = _customer(client)
    put_in_type(engine, customer, make_type(engine, "Premium", is_vip=True))

    sale = _sold(client, product, customer)

    assert _listed(client, sale["id"])["customer"] == {
        "id": customer,
        "name": "Juana",
        "vip": True,
        "type_name": None,
    }


def test_a_sale_with_no_customer_and_a_customer_with_no_type_have_no_name(
    client: TestClient, engine: Engine
) -> None:
    set_switches(engine, bulk=False, vip=True)
    product = _variety(client)
    without_customer = _sold(client, product, None)
    without_type = _sold(client, product, _customer(client))

    assert _listed(client, without_customer["id"])["customer"] is None
    assert _listed(client, without_type["id"])["customer"]["type_name"] is None


def test_with_customer_types_on_the_row_shows_the_types_name(
    client: TestClient, engine: Engine
) -> None:
    set_switches(engine, bulk=False, vip=True)
    product = _variety(client)
    customer = _customer(client)
    put_in_type(engine, customer, _type(client, "Mayorista"))

    sale = _sold(client, product, customer)

    assert _listed(client, sale["id"])["customer"]["type_name"] == "Mayorista"


def test_a_renamed_type_shows_its_new_name(client: TestClient, engine: Engine) -> None:
    set_switches(engine, bulk=False, vip=True)
    product = _variety(client)
    customer = _customer(client)
    type_id = _type(client, "Mayorista")
    put_in_type(engine, customer, type_id)
    sale = _sold(client, product, customer)

    renamed = client.patch(f"/api/customer-types/{type_id}", json={"name": "Distribuidor"})

    assert renamed.status_code == 200, renamed.text
    assert _listed(client, sale["id"])["customer"]["type_name"] == "Distribuidor"


def test_a_customer_moved_to_another_type_shows_that_types_name(
    client: TestClient, engine: Engine
) -> None:
    set_switches(engine, bulk=False, vip=True)
    product = _variety(client)
    customer = _customer(client)
    put_in_type(engine, customer, _type(client, "Mayorista"))
    sale = _sold(client, product, customer)

    put_in_type(engine, customer, _type(client, "Minorista"))

    assert _listed(client, sale["id"])["customer"]["type_name"] == "Minorista"


def test_assigning_a_customer_shows_the_newly_assigned_customers_type(
    client: TestClient, engine: Engine
) -> None:
    set_switches(engine, bulk=False, vip=True)
    product = _variety(client)
    customer = _customer(client)
    put_in_type(engine, customer, _type(client, "Mayorista"))
    sale = _sold(client, product, None)

    assigned = client.put(f"/sales/{sale['id']}/customer", json={"customer_id": customer})

    assert assigned.status_code == 200, assigned.text
    assert assigned.json()["customer"]["type_name"] == "Mayorista"


def test_the_sale_detail_has_no_type_name(client: TestClient, engine: Engine) -> None:
    set_switches(engine, bulk=False, vip=True)
    product = _variety(client)
    customer = _customer(client)
    put_in_type(engine, customer, _type(client, "Mayorista"))
    sale = _sold(client, product, customer)

    detail = client.get(f"/sales/{sale['id']}")

    assert detail.status_code == 200, detail.text
    assert set(detail.json()["customer"]) == {"id", "name", "vip"}


def test_post_and_put_customer_bodies_equal_the_list_row(
    client: TestClient, engine: Engine
) -> None:
    set_switches(engine, bulk=False, vip=True)
    product = _variety(client)
    customer = _customer(client)
    put_in_type(engine, customer, _type(client, "Mayorista"))
    posted = _sold(client, product, customer)
    anonymous = _sold(client, product, None)

    assigned = client.put(f"/sales/{anonymous['id']}/customer", json={"customer_id": customer})

    row_of_post, row_of_put = _listed(client, posted["id"]), _listed(client, anonymous["id"])
    assert set(posted) == set(row_of_post)
    for field in row_of_post:
        assert posted[field] == row_of_post[field], field
    assert set(assigned.json()) == set(row_of_put)
    for field in row_of_put:
        assert assigned.json()[field] == row_of_put[field], field
    assert row_of_put["customer"]["type_name"] == "Mayorista"


def test_a_type_of_another_business_is_never_shown(
    client: TestClient, other_client: TestClient, engine: Engine
) -> None:
    set_switches(engine, bulk=False, vip=True)
    product = _variety(client)
    customer = _customer(client)
    own_type = _type(client, "Mayorista")
    foreign_type = _type(other_client, "Secreto")
    put_in_type(engine, customer, own_type)
    sale = _sold(client, product, customer)
    assert _listed(client, sale["id"])["customer"]["type_name"] == "Mayorista"

    # An impossible state, built only here: a plain foreign key lets it be written.
    put_in_type(engine, customer, foreign_type)

    assert _listed(client, sale["id"])["customer"]["type_name"] is None

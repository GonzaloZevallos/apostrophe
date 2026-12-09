"""A Sale line is checked against its Product's own Unit before anything is priced or
saved (`POST /sales`), over the real adapters at both money scales."""

from typing import Any

from fastapi.testclient import TestClient
from sqlalchemy.engine import Engine

from app.shared.unit import Unit
from tests.conftest import CLIENT_EMAIL, OTHER_EMAIL, add_product

TOO_PRECISE = "quantity.too_many_decimals"


def _priced(client: TestClient, product_id: int) -> int:
    response = client.post(
        f"/api/products/{product_id}/prices",
        json={"effective_from": "2026-01-01", "list_price": 10_000},
    )
    assert response.status_code == 201, response.text
    return product_id


def _gram_product(client: TestClient, name: str = "Lavanda") -> int:
    return _priced(client, int(client.post("/api/products", json={"name": name}).json()["id"]))


def _sell(client: TestClient, lines: list[dict[str, Any]]) -> Any:
    return client.post(
        "/sales",
        json={"payment": {"kind": "paid", "payment_method_id": 1}, "lines": lines},
    )


def _line(product_id: int, quantity: str, **extra: Any) -> dict[str, Any]:
    return {"product_id": product_id, "quantity": quantity, **extra}


def test_a_half_is_refused_for_a_unit_product_and_accepted_for_a_kilogram_one(
    client: TestClient, engine: Engine
) -> None:
    pieces = _priced(client, add_product(engine, CLIENT_EMAIL, "Maceta", Unit.UNIT))
    kilos = _priced(client, add_product(engine, CLIENT_EMAIL, "Harina", Unit.KILOGRAM))

    refused = _sell(client, [_line(pieces, "2.5")])
    accepted_kilos = _sell(client, [_line(kilos, "2.5")])
    accepted_pieces = _sell(client, [_line(pieces, "3")])

    assert refused.status_code == 422
    assert refused.json()["code"] == TOO_PRECISE
    assert accepted_kilos.status_code == 201
    assert accepted_pieces.status_code == 201


def test_a_gift_and_a_special_price_line_are_checked_too(
    client: TestClient, engine: Engine
) -> None:
    pieces = _priced(client, add_product(engine, CLIENT_EMAIL, "Maceta", Unit.UNIT))

    gift = _sell(client, [_line(pieces, "2.5", gift=True)])
    special = _sell(client, [_line(pieces, "2.5", special_price=5_000)])

    assert gift.status_code == 422
    assert gift.json()["code"] == TOO_PRECISE
    assert special.status_code == 422
    assert special.json()["code"] == TOO_PRECISE
    assert client.get("/sales").json() == []


def _customer(client: TestClient) -> int:
    response = client.post(
        "/customers", json={"name": "Juana", "phone": "11 5555-0000", "phone_country": "AR"}
    )
    assert response.status_code == 201, response.text
    return int(response.json()["id"])


def _balance(client: TestClient, customer_id: int) -> Any:
    return client.get(f"/customers/{customer_id}").json()["balance"]


def test_one_bad_line_refuses_the_whole_sale_and_the_next_number_is_not_skipped(
    client: TestClient, engine: Engine
) -> None:
    grams = _gram_product(client)
    pieces = _priced(client, add_product(engine, CLIENT_EMAIL, "Maceta", Unit.UNIT))
    customer = _customer(client)
    owing = {"kind": "owing"}
    first = client.post(
        "/sales",
        json={"payment": owing, "customer_id": customer, "lines": [_line(grams, "1")]},
    )
    assert first.status_code == 201, first.text
    stock_before = client.get("/stock").json()
    balance_before = _balance(client, customer)

    refused = client.post(
        "/sales",
        json={
            "payment": owing,
            "customer_id": customer,
            "lines": [_line(grams, "1"), _line(pieces, "2.5")],
        },
    )

    assert refused.status_code == 422
    assert refused.json()["code"] == TOO_PRECISE
    assert client.get("/stock").json() == stock_before
    assert len(client.get("/sales").json()) == 1
    assert _balance(client, customer) == balance_before
    next_sale = _sell(client, [_line(grams, "1")])
    assert next_sale.json()["number"] == first.json()["number"] + 1


def test_an_unknown_product_answers_its_404_before_any_decimals_422(
    client: TestClient, engine: Engine
) -> None:
    pieces = _priced(client, add_product(engine, CLIENT_EMAIL, "Maceta", Unit.UNIT))

    response = _sell(client, [_line(pieces, "2.5"), _line(999_999, "1")])

    assert response.status_code == 404
    assert response.json()["code"] == "sale.variety_not_found"


def test_a_foreign_product_answers_404_never_422(
    client: TestClient, other_client: TestClient, engine: Engine
) -> None:
    theirs = add_product(engine, OTHER_EMAIL, "Ajena", Unit.UNIT)

    response = _sell(client, [_line(theirs, "2.5")])

    assert response.status_code == 404
    assert response.json()["code"] == "sale.variety_not_found"

"""A Sale line reaches its Bulk minimum only with the lines of its own Unit
(`POST /sales`), over the real adapters: the owner's decision of 2026-12-08."""

from typing import Any

from fastapi.testclient import TestClient
from sqlalchemy.engine import Engine

from app.shared.unit import Unit
from tests.conftest import CLIENT_EMAIL, add_product
from tests.pricing_switches import set_switches

LIST_PRICE = 14_000
BULK_PRICE = 13_000
BULK_MINIMUM = "10"


def _priced(client: TestClient, product_id: int) -> int:
    response = client.post(
        f"/api/products/{product_id}/prices",
        json={
            "effective_from": "2026-01-01",
            "list_price": LIST_PRICE,
            "bulk_price": BULK_PRICE,
            "bulk_minimum": BULK_MINIMUM,
        },
    )
    assert response.status_code == 201, response.text
    return product_id


def _gram_product(client: TestClient, name: str) -> int:
    created = client.post("/api/products", json={"name": name})
    assert created.status_code == 201, created.text
    return _priced(client, int(created.json()["id"]))


def _record(client: TestClient, lines: list[tuple[int, str]]) -> list[tuple[str, int]]:
    """Records one paid Sale and answers each line's Pricing rule and price per gram."""
    response = client.post(
        "/sales",
        json={
            "payment": {"kind": "paid", "payment_method_id": 1},
            "lines": [{"product_id": product, "quantity": quantity} for product, quantity in lines],
        },
    )
    assert response.status_code == 201, response.text
    body: dict[str, Any] = response.json()
    return [(line["pricing_rule"], line["price_per_gram"]) for line in body["lines"]]


def test_a_sale_mixing_units_prices_each_line_against_its_own_units_basis(
    client: TestClient, engine: Engine
) -> None:
    set_switches(engine, bulk=True, vip=False)
    a = _gram_product(client, "A")
    b = _gram_product(client, "B")
    g = _priced(client, add_product(engine, CLIENT_EMAIL, "G", Unit.UNIT))

    grams_beside_units = _record(client, [(a, "5"), (g, "5")])
    two_grams_beside_units = _record(client, [(a, "5"), (b, "5"), (g, "5")])
    units_beside_grams = _record(client, [(g, "10"), (a, "5")])

    assert grams_beside_units == [("list", LIST_PRICE), ("list", LIST_PRICE)]
    assert two_grams_beside_units == [
        ("bulk", BULK_PRICE),
        ("bulk", BULK_PRICE),
        ("list", LIST_PRICE),
    ]
    assert units_beside_grams == [("bulk", BULK_PRICE), ("list", LIST_PRICE)]

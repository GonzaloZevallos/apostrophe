"""Every Sale read carries each line's Product Unit: the list, the detail and the bill
(GH-390). The Unit is the Product's current one, read with the line's name."""

from typing import Any

from fastapi.testclient import TestClient
from sqlalchemy.engine import Engine

from app.shared.unit import Unit
from tests.conftest import CLIENT_EMAIL, add_product


def _priced(client: TestClient, product_id: int) -> int:
    response = client.post(
        f"/api/products/{product_id}/prices",
        json={"effective_from": "2026-01-01", "list_price": 10_000},
    )
    assert response.status_code == 201, response.text
    return product_id


def _mixed_sale(client: TestClient, engine: Engine) -> tuple[int, dict[str, int]]:
    ids = {
        "gram": _priced(
            client, int(client.post("/api/products", json={"name": "Lavanda"}).json()["id"])
        ),
        "kilogram": _priced(client, add_product(engine, CLIENT_EMAIL, "Harina", Unit.KILOGRAM)),
        "unit": _priced(client, add_product(engine, CLIENT_EMAIL, "Maceta", Unit.UNIT)),
    }
    response = client.post(
        "/sales",
        json={
            "payment": {"kind": "paid", "payment_method_id": 1},
            "lines": [
                {"product_id": ids["gram"], "quantity": "3.5"},
                {"product_id": ids["kilogram"], "quantity": "1.25"},
                {"product_id": ids["unit"], "quantity": "2"},
            ],
        },
    )
    assert response.status_code == 201, response.text
    return int(response.json()["id"]), ids


def _units(lines: list[dict[str, Any]], key: str) -> list[tuple[str, str]]:
    return [(line[key], line["unit"]) for line in lines]


EXPECTED = [("Lavanda", "gram"), ("Harina", "kilogram"), ("Maceta", "unit")]


def test_the_list_the_detail_and_the_bill_carry_each_lines_own_unit(
    client: TestClient, engine: Engine
) -> None:
    sale_id, _ = _mixed_sale(client, engine)

    listed = client.get("/sales").json()
    detail = client.get(f"/sales/{sale_id}").json()

    assert _units(listed[0]["lines"], "product_name") == EXPECTED
    assert _units(detail["lines"], "product_name") == EXPECTED
    assert _units(detail["bill"]["lines"], "product") == EXPECTED


def test_an_archived_products_line_keeps_its_unit(client: TestClient, engine: Engine) -> None:
    sale_id, ids = _mixed_sale(client, engine)
    assert client.post(f"/api/products/{ids['kilogram']}/archive").status_code == 200

    detail = client.get(f"/sales/{sale_id}").json()

    assert _units(detail["lines"], "product_name") == EXPECTED
    assert _units(detail["bill"]["lines"], "product") == EXPECTED


def test_the_detail_totals_each_unit_apart_and_adds_nothing_across_units(
    client: TestClient, engine: Engine
) -> None:
    sale_id, _ = _mixed_sale(client, engine)

    detail = client.get(f"/sales/{sale_id}").json()

    assert detail["total_quantity_by_unit"] == [
        {"unit": "unit", "quantity": 2.0},
        {"unit": "gram", "quantity": 3.5},
        {"unit": "kilogram", "quantity": 1.25},
    ]
    assert detail["total_quantity"] == 6.75


def test_a_gram_business_reads_the_same_with_the_new_fields(client: TestClient) -> None:
    product_id = _priced(
        client, int(client.post("/api/products", json={"name": "Lavanda"}).json()["id"])
    )
    created = client.post(
        "/sales",
        json={
            "payment": {"kind": "paid", "payment_method_id": 1},
            "lines": [{"product_id": product_id, "quantity": "2.5"}],
        },
    )
    assert created.status_code == 201, created.text

    detail = client.get(f"/sales/{created.json()['id']}").json()

    assert detail["lines"][0]["unit"] == "gram"
    assert detail["lines"][0]["quantity"] == 2.5
    assert detail["total_quantity"] == 2.5
    assert detail["total_quantity_by_unit"] == [{"unit": "gram", "quantity": 2.5}]

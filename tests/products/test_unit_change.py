"""Changing a Product's unit through PATCH /api/products/{id}: allowed while the Product has
no history and is not archived; `product.unit_locked` (409) otherwise."""

from collections.abc import Callable
from typing import Any

import pytest
from fastapi.testclient import TestClient

from tests.conftest import reason_id


def _register(client: TestClient, name: str = "24K Gold") -> int:
    response = client.post("/api/products", json={"name": name})
    assert response.status_code == 201, response.text
    product_id: int = response.json()["id"]
    return product_id


def _read(client: TestClient, product_id: int) -> dict[str, Any]:
    response = client.get(f"/api/products/{product_id}")
    assert response.status_code == 200, response.text
    product: dict[str, Any] = response.json()
    return product


def _sale(client: TestClient, product_id: int) -> None:
    price = client.post(
        f"/api/products/{product_id}/prices",
        json={"effective_from": "2026-01-01", "list_price": 10_000},
    )
    assert price.status_code == 201, price.text
    sale = client.post(
        "/sales",
        json={
            "lines": [{"product_id": product_id, "quantity": "1"}],
            "payment": {"kind": "paid", "payment_method_id": 1},
        },
    )
    assert sale.status_code == 201, sale.text


def _stock_entry(client: TestClient, product_id: int) -> None:
    entry = client.post(
        "/stock/entries",
        json={"product_id": product_id, "origin": "opening_stock", "quantity": "10"},
    )
    assert entry.status_code == 201, entry.text


def _withdrawal(client: TestClient, product_id: int) -> None:
    withdrawal = client.post(
        "/stock/withdrawals",
        json={
            "reason_id": reason_id(client, "Own use"),
            "lines": [{"product_id": product_id, "quantity": "1"}],
        },
    )
    assert withdrawal.status_code == 201, withdrawal.text


HISTORY: dict[str, Callable[[TestClient, int], None]] = {
    "sale": _sale,
    "stock entry": _stock_entry,
    "withdrawal line": _withdrawal,
}


@pytest.mark.parametrize("source", list(HISTORY))
def test_each_source_of_history_locks_the_unit(client: TestClient, source: str) -> None:
    product_id = _register(client)
    HISTORY[source](client, product_id)

    response = client.patch(
        f"/api/products/{product_id}", json={"name": "24K Gold", "unit": "kilogram"}
    )

    assert response.status_code == 409, response.text
    assert response.json()["code"] == "product.unit_locked"
    product = _read(client, product_id)
    assert product["unit"] == "gram"
    assert product["unit_locked"] is True


def test_a_product_without_history_changes_unit_then_kilogram(client: TestClient) -> None:
    product_id = _register(client)
    assert _read(client, product_id)["unit_locked"] is False

    for unit in ("unit", "kilogram"):
        response = client.patch(
            f"/api/products/{product_id}", json={"name": "24K Gold", "unit": unit}
        )

        assert response.status_code == 200, response.text
        assert response.json()["unit"] == unit
        assert response.json()["unit_locked"] is False
        assert _read(client, product_id)["unit"] == unit


@pytest.mark.parametrize("body_unit", ["gram", None])
def test_a_product_with_history_is_renamed_with_its_current_unit_or_none(
    client: TestClient, body_unit: str | None
) -> None:
    product_id = _register(client)
    _stock_entry(client, product_id)
    body: dict[str, Any] = {"name": "Renamed"}
    if body_unit is not None:
        body["unit"] = body_unit

    response = client.patch(f"/api/products/{product_id}", json=body)

    assert response.status_code == 200, response.text
    assert response.json()["name"] == "Renamed"
    assert response.json()["unit"] == "gram"
    assert response.json()["unit_locked"] is True


def test_an_archived_product_is_locked_until_restored(client: TestClient) -> None:
    product_id = _register(client)
    archived = client.post(f"/api/products/{product_id}/archive")
    assert archived.json()["unit_locked"] is True

    refused = client.patch(f"/api/products/{product_id}", json={"name": "24K Gold", "unit": "unit"})

    assert refused.status_code == 409, refused.text
    assert refused.json()["code"] == "product.unit_locked"
    restored = client.post(f"/api/products/{product_id}/restore")
    assert restored.json()["unit"] == "gram"
    assert restored.json()["unit_locked"] is False
    changed = client.patch(f"/api/products/{product_id}", json={"name": "24K Gold", "unit": "unit"})
    assert changed.status_code == 200, changed.text
    assert changed.json()["unit"] == "unit"


def test_an_archived_product_with_history_stays_locked_once_restored(client: TestClient) -> None:
    product_id = _register(client)
    _stock_entry(client, product_id)
    client.post(f"/api/products/{product_id}/archive")

    restored = client.post(f"/api/products/{product_id}/restore")

    assert restored.json()["unit_locked"] is True


def test_the_archived_list_reports_every_row_locked(client: TestClient) -> None:
    first = _register(client, "First")
    second = _register(client, "Second")
    _stock_entry(client, second)
    client.post(f"/api/products/{first}/archive")
    client.post(f"/api/products/{second}/archive")

    rows = client.get("/api/products", params={"archived": "true"}).json()

    assert [row["unit_locked"] for row in rows] == [True, True]


def test_the_listed_products_report_their_own_lock(client: TestClient) -> None:
    free = _register(client, "Free")
    used = _register(client, "Used")
    _stock_entry(client, used)

    rows = {row["id"]: row for row in client.get("/api/products").json()}

    assert rows[free]["unit_locked"] is False
    assert rows[used]["unit_locked"] is True


def test_a_new_name_with_a_locked_unit_leaves_the_name_and_the_unit(client: TestClient) -> None:
    product_id = _register(client)
    _stock_entry(client, product_id)

    response = client.patch(f"/api/products/{product_id}", json={"name": "New", "unit": "unit"})

    assert response.status_code == 409, response.text
    product = _read(client, product_id)
    assert product["name"] == "24K Gold"
    assert product["unit"] == "gram"


def test_a_taken_name_with_a_changeable_unit_changes_neither(client: TestClient) -> None:
    product_id = _register(client)
    _register(client, "Taken")

    response = client.patch(f"/api/products/{product_id}", json={"name": "Taken", "unit": "unit"})

    assert response.status_code == 409, response.text
    assert response.json()["code"] == "variety.name_taken"
    product = _read(client, product_id)
    assert product["name"] == "24K Gold"
    assert product["unit"] == "gram"


def test_another_business_cannot_change_the_unit(
    client: TestClient, other_client: TestClient
) -> None:
    product_id = _register(client)

    response = other_client.patch(
        f"/api/products/{product_id}", json={"name": "24K Gold", "unit": "unit"}
    )

    assert response.status_code == 404, response.text
    assert _read(client, product_id)["unit"] == "gram"

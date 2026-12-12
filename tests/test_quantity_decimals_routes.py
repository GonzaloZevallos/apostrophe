"""Every route that reads a quantity through `Quantity.of` answers the one decimals
refusal, `quantity.too_many_decimals`, for `1.234`; a non-number is still refused by request
validation before `Quantity.of` is reached, so its answer is the one it always was. One file
for the five routes together, since each route's own test file covers a different capability."""

from collections.abc import Callable
from typing import Any

import pytest
from fastapi.testclient import TestClient
from httpx2 import Response


def _variety_id(client: TestClient) -> int:
    variety = client.post("/api/products", json={"name": "Lavanda"}).json()
    client.post(
        f"/api/products/{variety['id']}/prices",
        json={"effective_from": "2026-01-01", "list_price": 10_000},
    )
    return int(variety["id"])


def _price_entry(client: TestClient, quantity: str) -> Response:
    variety_id = _variety_id(client)
    return client.post(
        f"/api/products/{variety_id}/prices",
        json={
            "effective_from": "2026-02-01",
            "list_price": 11_000,
            "bulk_price": 10_000,
            "bulk_minimum": quantity,
        },
    )


def _stock_entry(client: TestClient, quantity: str) -> Response:
    return client.post(
        "/stock/entries",
        json={"product_id": _variety_id(client), "origin": "opening_stock", "quantity": quantity},
    )


def _stock_entry_edit(client: TestClient, quantity: str) -> Response:
    variety_id = _variety_id(client)
    created = client.post(
        "/stock/entries",
        json={"product_id": variety_id, "origin": "opening_stock", "quantity": "5"},
    )
    return client.put(
        f"/stock/entries/{created.json()['id']}",
        json={"product_id": variety_id, "origin": "opening_stock", "quantity": quantity},
    )


def _threshold(client: TestClient, quantity: str) -> Response:
    return client.put(
        f"/stock/products/{_variety_id(client)}/threshold", json={"quantity": quantity}
    )


def _sale_line(client: TestClient, quantity: str) -> Response:
    body: dict[str, Any] = {
        "payment": {"kind": "paid", "payment_method_id": 1},
        "lines": [{"product_id": _variety_id(client), "quantity": quantity}],
    }
    return client.post("/sales", json=body)


ROUTES = [
    pytest.param(_price_entry, id="price-entry-bulk-minimum"),
    pytest.param(_stock_entry, id="stock-entry-create"),
    pytest.param(_stock_entry_edit, id="stock-entry-edit"),
    pytest.param(_threshold, id="stock-threshold"),
    pytest.param(_sale_line, id="sale-line"),
]


@pytest.mark.parametrize("route", ROUTES)
def test_too_many_decimals_answers_the_one_decimals_refusal(
    client: TestClient, route: Callable[[TestClient, str], Response]
) -> None:
    response = route(client, "1.234")

    assert response.status_code == 422
    assert response.json()["code"] == "quantity.too_many_decimals"
    assert "1.234" not in response.json()["detail"]


@pytest.mark.parametrize("value", ["x", "NaN"])
@pytest.mark.parametrize("route", ROUTES)
def test_a_non_number_keeps_the_answer_it_always_had(
    client: TestClient, route: Callable[[TestClient, str], Response], value: str
) -> None:
    response = route(client, value)

    assert response.status_code == 422
    assert response.json()["code"] == "RequestInvalid"

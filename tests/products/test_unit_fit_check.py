"""A Unit change checks the Product's Bulk minimums and Low-stock threshold, and a new Price
entry's Bulk minimum is checked against the Unit (PATCH and POST prices, over the real adapters)."""

from typing import Any

from fastapi.testclient import TestClient
from sqlalchemy.engine import Engine

from app.shared.quantity import QuantityTooManyDecimals
from tests.pricing_switches import set_switches

REFUSAL_BASE = {"detail": QuantityTooManyDecimals.MESSAGE, "code": "quantity.too_many_decimals"}


def _register(client: TestClient, name: str = "24K Gold") -> int:
    response = client.post("/api/products", json={"name": name})
    assert response.status_code == 201, response.text
    product_id: int = response.json()["id"]
    return product_id


def _in_unit(client: TestClient, unit: str, name: str = "24K Gold") -> int:
    product_id = _register(client, name)
    response = client.patch(f"/api/products/{product_id}", json={"name": name, "unit": unit})
    assert response.status_code == 200, response.text
    return product_id


def _entry(client: TestClient, product_id: int, minimum: Any = 2.5) -> Any:
    return client.post(
        f"/api/products/{product_id}/prices",
        json={
            "effective_from": "2026-01-01",
            "list_price": 11_000,
            "bulk_price": 10_000,
            "bulk_minimum": minimum,
        },
    )


def _patch(client: TestClient, product_id: int, name: str, unit: str) -> Any:
    return client.patch(f"/api/products/{product_id}", json={"name": name, "unit": unit})


def _read(client: TestClient, product_id: int) -> dict[str, Any]:
    response = client.get(f"/api/products/{product_id}")
    assert response.status_code == 200, response.text
    product: dict[str, Any] = response.json()
    return product


def test_a_bulk_minimum_of_two_and_a_half_blocks_a_change_to_unit(
    client: TestClient, engine: Engine
) -> None:
    set_switches(engine, bulk=True, vip=False)
    product_id = _register(client)
    assert _entry(client, product_id).status_code == 201

    response = _patch(client, product_id, "24K Gold", "unit")

    assert response.status_code == 422, response.text
    assert response.json() == {**REFUSAL_BASE, "field": "bulk_minimum"}
    assert "2,5" not in response.text
    assert "2.5" not in response.text
    assert _read(client, product_id)["unit"] == "gram"


def test_a_threshold_of_two_and_a_half_blocks_a_change_to_unit(client: TestClient) -> None:
    product_id = _register(client)
    threshold = client.put(f"/stock/products/{product_id}/threshold", json={"quantity": "2.5"})
    assert threshold.status_code == 200, threshold.text

    response = _patch(client, product_id, "24K Gold", "unit")

    assert response.status_code == 422, response.text
    assert response.json() == {**REFUSAL_BASE, "field": "low_stock_threshold"}
    assert "2,5" not in response.text
    assert "2.5" not in response.text
    assert _read(client, product_id)["unit"] == "gram"


def test_a_misfit_threshold_alone_does_not_block_a_unit_that_admits_it(
    client: TestClient,
) -> None:
    product_id = _register(client)
    client.put(f"/stock/products/{product_id}/threshold", json={"quantity": "2.5"})

    response = _patch(client, product_id, "24K Gold", "kilogram")

    assert response.status_code == 200, response.text


def test_the_bulk_minimum_is_reported_when_both_misfit(client: TestClient, engine: Engine) -> None:
    set_switches(engine, bulk=True, vip=False)
    product_id = _register(client)
    _entry(client, product_id)
    client.put(f"/stock/products/{product_id}/threshold", json={"quantity": "2.5"})

    response = _patch(client, product_id, "24K Gold", "unit")

    assert response.status_code == 422, response.text
    assert response.json()["field"] == "bulk_minimum"


def test_a_past_entry_with_a_misfit_minimum_blocks_too(client: TestClient, engine: Engine) -> None:
    set_switches(engine, bulk=True, vip=False)
    product_id = _register(client)
    old = client.post(
        f"/api/products/{product_id}/prices",
        json={
            "effective_from": "2025-01-01",
            "list_price": 11_000,
            "bulk_price": 10_000,
            "bulk_minimum": 2.5,
        },
    )
    assert old.status_code == 201, old.text
    newer = client.post(
        f"/api/products/{product_id}/prices",
        json={"effective_from": "2026-01-01", "list_price": 12_000},
    )
    assert newer.status_code == 201, newer.text

    response = _patch(client, product_id, "24K Gold", "unit")

    assert response.status_code == 422, response.text
    assert response.json()["field"] == "bulk_minimum"


def test_a_product_with_history_gets_the_lock_before_the_fit_check(
    client: TestClient, engine: Engine
) -> None:
    set_switches(engine, bulk=True, vip=False)
    product_id = _register(client)
    _entry(client, product_id)
    opening = client.post(
        "/stock/entries",
        json={"product_id": product_id, "origin": "opening_stock", "quantity": "10"},
    )
    assert opening.status_code == 201, opening.text

    response = _patch(client, product_id, "24K Gold", "unit")

    assert response.status_code == 409, response.text
    assert response.json()["code"] == "product.unit_locked"


def test_a_new_name_with_an_unfitting_unit_leaves_the_old_name_and_unit(
    client: TestClient, engine: Engine
) -> None:
    set_switches(engine, bulk=True, vip=False)
    product_id = _register(client)
    _entry(client, product_id)

    response = _patch(client, product_id, "New name", "unit")

    assert response.status_code == 422, response.text
    product = _read(client, product_id)
    assert product["name"] == "24K Gold"
    assert product["unit"] == "gram"


def test_the_current_unit_is_not_a_change_and_skips_the_fit_check(
    client: TestClient, engine: Engine
) -> None:
    set_switches(engine, bulk=True, vip=False)
    product_id = _in_unit(client, "kilogram")
    _entry(client, product_id)

    response = _patch(client, product_id, "Renamed", "kilogram")

    assert response.status_code == 200, response.text
    assert response.json()["name"] == "Renamed"


def test_a_bulk_minimum_of_two_and_a_half_is_refused_on_unit_and_accepted_on_kilogram(
    client: TestClient, engine: Engine
) -> None:
    set_switches(engine, bulk=True, vip=False)
    pieces = _in_unit(client, "unit", "Maceta")
    kilos = _in_unit(client, "kilogram", "Harina")

    refused = _entry(client, pieces)
    accepted = _entry(client, kilos)

    assert refused.status_code == 422, refused.text
    assert refused.json() == REFUSAL_BASE
    assert "2,5" not in refused.text
    assert "2.5" not in refused.text
    assert accepted.status_code == 201, accepted.text
    assert accepted.json()["bulk_minimum"] == 2.5
    assert _read(client, pieces)["current_price"] is None


def test_a_whole_bulk_minimum_is_accepted_on_a_unit_product(
    client: TestClient, engine: Engine
) -> None:
    set_switches(engine, bulk=True, vip=False)
    pieces = _in_unit(client, "unit")

    accepted = _entry(client, pieces, minimum=3)

    assert accepted.status_code == 201, accepted.text


def test_an_entry_without_a_bulk_minimum_is_never_refused_by_the_check(
    client: TestClient, engine: Engine
) -> None:
    set_switches(engine, bulk=True, vip=False)
    pieces = _in_unit(client, "unit")

    response = client.post(
        f"/api/products/{pieces}/prices",
        json={"effective_from": "2026-01-01", "list_price": 11_000},
    )

    assert response.status_code == 201, response.text


def test_with_bulk_price_off_a_misfit_minimum_is_dropped_not_refused(
    client: TestClient, engine: Engine
) -> None:
    set_switches(engine, bulk=False, vip=False)
    pieces = _in_unit(client, "unit")

    response = _entry(client, pieces)

    assert response.status_code == 201, response.text
    assert response.json()["bulk_minimum"] is None


def test_a_minimum_stored_while_bulk_price_was_on_blocks_the_change_once_it_is_off(
    client: TestClient, engine: Engine
) -> None:
    set_switches(engine, bulk=True, vip=False)
    product_id = _register(client)
    assert _entry(client, product_id).status_code == 201
    set_switches(engine, bulk=False, vip=False)

    response = _patch(client, product_id, "24K Gold", "unit")

    assert response.status_code == 422, response.text
    assert response.json()["field"] == "bulk_minimum"

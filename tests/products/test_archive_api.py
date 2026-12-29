"""Archiving and restoring a variety through the HTTP API (docs/product/varieties.md).

Archive and restore are never refused because the variety has or lacks history; an
archived variety is read-only and keeps its name reserved."""

from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import text
from sqlalchemy.engine import Engine


def _register(client: TestClient, name: str = "24K Gold") -> int:
    response = client.post("/api/products", json={"name": name})
    assert response.status_code == 201, response.text
    variety_id: int = response.json()["id"]
    return variety_id


def _give_history(client: TestClient, variety_id: int) -> None:
    entry = client.post(
        "/stock/entries",
        json={"product_id": variety_id, "origin": "opening_stock", "quantity": "12"},
    )
    assert entry.status_code == 201, entry.text


def _archived_names(client: TestClient) -> list[str]:
    return [v["name"] for v in client.get("/api/products", params={"archived": "true"}).json()]


def _listed_names(client: TestClient) -> list[str]:
    return [v["name"] for v in client.get("/api/products").json()]


@pytest.mark.parametrize("with_history", [True, False])
def test_a_live_variety_is_archived_whether_or_not_it_has_history(
    client: TestClient, with_history: bool
) -> None:
    variety_id = _register(client)
    if with_history:
        _give_history(client, variety_id)

    response = client.post(f"/api/products/{variety_id}/archive")

    assert response.status_code == 200, response.text
    assert response.json()["archived"] is True
    assert _listed_names(client) == []
    assert _archived_names(client) == ["24K Gold"]


@pytest.mark.parametrize("with_history", [True, False])
def test_an_archived_variety_is_restored_whether_or_not_it_has_history(
    client: TestClient, with_history: bool
) -> None:
    variety_id = _register(client)
    if with_history:
        _give_history(client, variety_id)
    client.post(f"/api/products/{variety_id}/archive")

    response = client.post(f"/api/products/{variety_id}/restore")

    assert response.status_code == 200, response.text
    assert response.json()["archived"] is False
    assert _listed_names(client) == ["24K Gold"]
    assert _archived_names(client) == []


@pytest.mark.parametrize("with_history", [True, False])
def test_archiving_twice_and_restoring_a_live_variety_change_nothing(
    client: TestClient, with_history: bool
) -> None:
    variety_id = _register(client)
    if with_history:
        _give_history(client, variety_id)

    assert client.post(f"/api/products/{variety_id}/restore").json()["archived"] is False
    first = client.post(f"/api/products/{variety_id}/archive")
    second = client.post(f"/api/products/{variety_id}/archive")

    assert first.status_code == second.status_code == 200
    assert first.json() == second.json()
    assert _archived_names(client) == ["24K Gold"]


@pytest.mark.parametrize("action", ["archive", "restore"])
def test_a_missing_variety_cannot_be_archived_or_restored(client: TestClient, action: str) -> None:
    response = client.post(f"/api/products/999/{action}")

    assert response.status_code == 404
    assert response.json()["code"] == "variety.not_found"


def test_archive_keeps_the_prices_and_restore_brings_them_back(client: TestClient) -> None:
    variety_id = _register(client)
    price = {"effective_from": "2026-01-01", "list_price": 11_000}
    assert client.post(f"/api/products/{variety_id}/prices", json=price).status_code == 201
    before = client.get(f"/api/products/{variety_id}").json()

    client.post(f"/api/products/{variety_id}/archive")
    archived = client.get(f"/api/products/{variety_id}").json()
    client.post(f"/api/products/{variety_id}/restore")
    after = client.get(f"/api/products/{variety_id}").json()

    # An archived product's unit is locked (invariant 3); restore brings the lock back off.
    assert archived == {
        **before,
        "archived": True,
        "unit_locked": True,
        "removal": None,
        "cost": None,
    }
    assert after == before


def test_an_archived_variety_cannot_be_renamed_or_priced_or_unpriced(
    client: TestClient,
) -> None:
    variety_id = _register(client)
    price = {"effective_from": "2026-01-01", "list_price": 11_000}
    entry_id = client.post(f"/api/products/{variety_id}/prices", json=price).json()["id"]
    client.post(f"/api/products/{variety_id}/archive")

    responses: list[Any] = [
        client.patch(f"/api/products/{variety_id}", json={"name": "Silver"}),
        client.post(
            f"/api/products/{variety_id}/prices",
            json={"effective_from": "2026-02-01", "list_price": 12_000},
        ),
        client.delete(f"/api/products/{variety_id}/prices/{entry_id}"),
    ]

    assert [r.status_code for r in responses] == [404, 404, 404]
    assert [r.json()["code"] for r in responses] == ["variety.archived"] * 3
    assert len(client.get(f"/api/products/{variety_id}/prices").json()) == 1


@pytest.mark.parametrize("typed", ["24K Gold", "24k gold", "  24K   GOLD "])
def test_an_archived_name_is_refused_on_add_in_any_case_or_spacing(
    client: TestClient, typed: str
) -> None:
    client.post(f"/api/products/{_register(client)}/archive")

    response = client.post("/api/products", json={"name": typed})

    assert response.status_code == 409
    assert response.json()["code"] == "variety.name_archived"
    assert "Gold" not in response.json()["detail"]


def test_an_archived_name_is_refused_on_rename(client: TestClient) -> None:
    client.post(f"/api/products/{_register(client)}/archive")
    other = _register(client, "Silver")

    response = client.patch(f"/api/products/{other}", json={"name": "24k  gold"})

    assert response.status_code == 409
    assert response.json()["code"] == "variety.name_archived"


def test_a_live_name_is_still_refused_as_taken(client: TestClient) -> None:
    _register(client)

    response = client.post("/api/products", json={"name": "24k gold"})

    assert response.status_code == 409
    assert response.json()["code"] == "variety.name_taken"


def test_a_restored_variety_can_be_renamed(client: TestClient) -> None:
    variety_id = _register(client)
    client.post(f"/api/products/{variety_id}/archive")
    client.post(f"/api/products/{variety_id}/restore")

    response = client.patch(f"/api/products/{variety_id}", json={"name": "Silver"})

    assert response.status_code == 200
    assert response.json()["name"] == "Silver"


def test_the_archived_list_has_only_archived_varieties_by_name(client: TestClient) -> None:
    ids = {name: _register(client, name) for name in ("Sir Jack", "24K Gold", "Zeta", "Alpha")}
    client.post(f"/api/products/{ids['Sir Jack']}/archive")
    client.post(f"/api/products/{ids['24K Gold']}/archive")

    assert _archived_names(client) == ["24K Gold", "Sir Jack"]
    assert _listed_names(client) == ["Alpha", "Zeta"]


def test_an_archived_variety_is_still_read_by_its_id(client: TestClient) -> None:
    variety_id = _register(client)
    client.post(f"/api/products/{variety_id}/archive")

    response = client.get(f"/api/products/{variety_id}")

    assert response.status_code == 200
    assert response.json()["archived"] is True


def test_archiving_and_restoring_a_variety_keep_its_stored_description(
    client: TestClient, engine: Engine
) -> None:
    variety_id = _register(client)
    saved = client.put(
        f"/catalog/products/{variety_id}",
        json={"shown": True, "emoji": None, "indica_share": None, "aroma": None},
    )
    assert saved.status_code == 200, saved.text
    with engine.begin() as connection:
        written = connection.execute(
            text("UPDATE catalog_attribute SET description = :stored WHERE variety_id = :id"),
            {"stored": "First line\nSecond line", "id": variety_id},
        )
        assert written.rowcount == 1
    stored = text("SELECT description FROM catalog_attribute WHERE variety_id = :id")

    for action in ("archive", "restore"):
        response = client.post(f"/api/products/{variety_id}/{action}")

        assert response.status_code == 200, response.text
        with engine.connect() as connection:
            kept = connection.execute(stored, {"id": variety_id}).scalar_one()
        assert kept == "First line\nSecond line", action

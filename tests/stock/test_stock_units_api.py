"""Every Stock response carries the Product's own `unit` (GH-390 part 9), and `GET /stock`
adds a `total_by_unit` list that never adds two Units. Over the real adapters, with a gram,
a kilogram and a unit Product, each created with its Unit explicitly."""

from collections.abc import Collection
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.engine import Engine

from app.shared.unit import Unit
from app.stock.application.errors import UnitMissing
from app.stock.application.variety_use import require_units
from tests.conftest import CLIENT_EMAIL, add_product, reason_id
from tests.fakes.archive import archive_by_hand


def _entry(client: TestClient, product_id: int, quantity: str) -> Any:
    return client.post(
        "/stock/entries",
        json={"product_id": product_id, "origin": "opening_stock", "quantity": quantity},
    )


def _three(engine: Engine) -> tuple[int, int, int]:
    grams = add_product(engine, CLIENT_EMAIL, "Flor", Unit.GRAM)
    kilos = add_product(engine, CLIENT_EMAIL, "Harina", Unit.KILOGRAM)
    pieces = add_product(engine, CLIENT_EMAIL, "Maceta", Unit.UNIT)
    return grams, kilos, pieces


def test_get_stock_answers_each_row_and_entry_with_its_own_unit(
    client: TestClient, engine: Engine
) -> None:
    grams, kilos, pieces = _three(engine)
    for product_id, quantity in ((grams, "10"), (kilos, "2.5"), (pieces, "4")):
        assert _entry(client, product_id, quantity).status_code == 201

    body = client.get("/stock").json()

    expected = {grams: "gram", kilos: "kilogram", pieces: "unit"}
    assert {row["product_id"]: row["unit"] for row in body["products"]} == expected
    assert {entry["product_id"]: entry["unit"] for entry in body["entries"]} == expected
    assert body["total"] == 16.5


def test_total_by_unit_follows_the_unit_order_and_never_adds_across_units(
    client: TestClient, engine: Engine
) -> None:
    grams, kilos, pieces = _three(engine)
    other_kilos = add_product(engine, CLIENT_EMAIL, "Azucar", Unit.KILOGRAM)
    add_product(engine, CLIENT_EMAIL, "Vacia", Unit.LITER)
    for product_id, quantity in (
        (kilos, "2.5"),
        (grams, "10"),
        (pieces, "4"),
        (other_kilos, "1.25"),
    ):
        assert _entry(client, product_id, quantity).status_code == 201

    body = client.get("/stock").json()

    assert body["total_by_unit"] == [
        {"unit": "unit", "quantity": 4.0},
        {"unit": "gram", "quantity": 10.0},
        {"unit": "kilogram", "quantity": 3.75},
    ]
    assert "total" in body


def test_an_archived_products_stock_is_counted_in_its_own_unit(
    client: TestClient, engine: Engine
) -> None:
    _, kilos, pieces = _three(engine)
    assert _entry(client, kilos, "2.5").status_code == 201
    assert _entry(client, pieces, "4").status_code == 201
    archive_by_hand(engine, kilos)

    listed = client.get("/stock").json()
    archived = client.get("/stock", params={"archived": "true"}).json()

    assert listed["total_by_unit"] == [
        {"unit": "unit", "quantity": 4.0},
        {"unit": "kilogram", "quantity": 2.5},
    ]
    assert [(row["product_id"], row["unit"]) for row in archived["products"]] == [
        (kilos, "kilogram")
    ]
    assert archived["total_by_unit"] == listed["total_by_unit"]


def test_an_entry_answers_with_its_products_unit_on_post_get_and_put(
    client: TestClient, engine: Engine
) -> None:
    _, kilos, pieces = _three(engine)

    created = _entry(client, kilos, "2.5")
    fetched = client.get(f"/stock/entries/{created.json()['id']}")
    edited = client.put(
        f"/stock/entries/{created.json()['id']}",
        json={"product_id": kilos, "origin": "opening_stock", "quantity": "3"},
    )
    on_pieces = _entry(client, pieces, "2")

    assert created.json()["unit"] == "kilogram"
    assert fetched.json()["unit"] == "kilogram"
    assert edited.json()["unit"] == "kilogram"
    assert on_pieces.json()["unit"] == "unit"


def test_the_movements_of_a_product_carry_its_unit(client: TestClient, engine: Engine) -> None:
    _, kilos, _ = _three(engine)
    assert _entry(client, kilos, "5").status_code == 201
    withdrawn = client.post(
        "/stock/withdrawals",
        json={
            "reason_id": reason_id(client, "Marketing"),
            "lines": [{"product_id": kilos, "quantity": "1.5"}],
        },
    )
    assert withdrawn.status_code == 201

    movements = client.get(f"/stock/products/{kilos}/movements").json()

    entries = [m for m in movements if m["kind"] == "entry"]
    assert [m["unit"] for m in entries] == ["kilogram"]
    assert len(movements) == 2


def test_each_withdrawal_line_carries_its_own_unit_and_the_total_stays(
    client: TestClient, engine: Engine
) -> None:
    _, kilos, pieces = _three(engine)
    for product_id in (kilos, pieces):
        assert _entry(client, product_id, "10").status_code == 201
    body = {
        "reason_id": reason_id(client, "Marketing"),
        "lines": [
            {"product_id": pieces, "quantity": "2"},
            {"product_id": kilos, "quantity": "1.5"},
        ],
    }

    created = client.post("/stock/withdrawals", json=body)
    fetched = client.get(f"/stock/withdrawals/{created.json()['id']}")
    edited = client.put(f"/stock/withdrawals/{created.json()['id']}", json=body)

    for response in (created, fetched, edited):
        assert response.status_code in (200, 201)
        assert [(line["product_id"], line["unit"]) for line in response.json()["lines"]] == [
            (pieces, "unit"),
            (kilos, "kilogram"),
        ]
        assert response.json()["total_quantity"] == 3.5


def test_the_threshold_answers_with_the_products_unit(client: TestClient, engine: Engine) -> None:
    _, kilos, _ = _three(engine)

    response = client.put(f"/stock/products/{kilos}/threshold", json={"quantity": "2.5"})

    assert response.status_code == 200
    assert response.json()["unit"] == "kilogram"


def test_another_businesss_product_is_still_not_found(
    client: TestClient, other_client: TestClient, engine: Engine
) -> None:
    kilos = add_product(engine, CLIENT_EMAIL, "Harina", Unit.KILOGRAM)
    threshold = other_client.put(f"/stock/products/{kilos}/threshold", json={"quantity": "2"})

    assert threshold.status_code == 404
    assert other_client.get(f"/stock/products/{kilos}/movements").status_code == 404
    assert _entry(other_client, kilos, "1").status_code == 404


class _Catalog:
    """Variety 1 has a Unit; the port leaves every other id out."""

    def exists(self, variety_id: int) -> bool:
        return variety_id == 1

    def usable(self, variety_id: int) -> bool:
        return variety_id == 1

    def units(self, variety_ids: Collection[int]) -> dict[int, Unit]:
        return {variety_id: Unit.KILOGRAM for variety_id in variety_ids if variety_id == 1}

    def archived_ids(self) -> list[int]:
        return []

    def listed_ids(self) -> list[int]:
        return [1]

    def names(self) -> dict[int, str]:
        return {1: "Harina"}


def test_require_units_answers_every_id_with_its_unit() -> None:
    assert require_units(_Catalog(), [1]) == {1: Unit.KILOGRAM}


def test_require_units_raises_unit_missing_for_an_id_the_port_leaves_out() -> None:
    with pytest.raises(UnitMissing):
        require_units(_Catalog(), [1, 2])

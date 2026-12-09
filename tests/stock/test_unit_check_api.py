"""A Stock entry and the Low-stock threshold are checked against the Product's own Unit
(`POST/PUT /stock/entries`, `PUT /stock/products/{id}/threshold`), over the real adapters
at both money scales. Non-gram Products come only from `add_product`."""

from typing import Any

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy.engine import Engine

from app.shared.unit import Unit
from tests.conftest import (
    CLIENT_EMAIL,
    OTHER_EMAIL,
    MovableClock,
    add_product,
    open_business,
    signed_in,
)
from tests.fakes.archive import archive_by_hand

TOO_PRECISE = "quantity.too_many_decimals"


def _post(client: TestClient, product_id: int, quantity: str, origin: str = "opening_stock") -> Any:
    return client.post(
        "/stock/entries",
        json={"product_id": product_id, "origin": origin, "quantity": quantity},
    )


def _put(client: TestClient, entry_id: int, body: dict[str, Any]) -> Any:
    return client.put(f"/stock/entries/{entry_id}", json=body)


def _entries(client: TestClient) -> list[dict[str, Any]]:
    entries: list[dict[str, Any]] = client.get("/stock").json()["entries"]
    return entries


def _threshold(client: TestClient, product_id: int, quantity: str | None) -> Any:
    return client.put(f"/stock/products/{product_id}/threshold", json={"quantity": quantity})


def test_a_half_is_refused_for_a_unit_product_and_nothing_is_recorded(
    client: TestClient, engine: Engine
) -> None:
    product_id = add_product(engine, CLIENT_EMAIL, "Maceta", Unit.UNIT)

    response = _post(client, product_id, "2.5")

    assert response.status_code == 422
    assert response.json()["code"] == TOO_PRECISE
    assert _entries(client) == []


def test_a_half_is_accepted_for_a_kilogram_product(client: TestClient, engine: Engine) -> None:
    product_id = add_product(engine, CLIENT_EMAIL, "Harina", Unit.KILOGRAM)

    assert _post(client, product_id, "2.5").status_code == 201


def test_a_negative_adjustment_is_judged_by_its_size(client: TestClient, engine: Engine) -> None:
    product_id = add_product(engine, CLIENT_EMAIL, "Maceta", Unit.UNIT)
    assert _post(client, product_id, "5").status_code == 201

    refused = _post(client, product_id, "-2.5", "adjustment")
    admitted = _post(client, product_id, "-3", "adjustment")

    assert refused.status_code == 422
    assert refused.json()["code"] == TOO_PRECISE
    assert admitted.status_code == 201
    assert len(_entries(client)) == 2


def test_editing_a_quantity_to_a_half_is_refused_and_the_entry_stays(
    client: TestClient, engine: Engine
) -> None:
    product_id = add_product(engine, CLIENT_EMAIL, "Maceta", Unit.UNIT)
    entry = _post(client, product_id, "3").json()
    body = {"product_id": product_id, "origin": "opening_stock", "quantity": "2.5"}

    response = _put(client, entry["id"], body)

    assert response.status_code == 422
    assert response.json()["code"] == TOO_PRECISE
    assert client.get(f"/stock/entries/{entry['id']}").json()["quantity"] == 3.0


def test_editing_only_the_note_of_a_unit_entry_is_accepted(
    client: TestClient, engine: Engine
) -> None:
    product_id = add_product(engine, CLIENT_EMAIL, "Maceta", Unit.UNIT)
    entry = _post(client, product_id, "3").json()
    body = {"product_id": product_id, "origin": "opening_stock", "quantity": "3", "note": "hi"}

    response = _put(client, entry["id"], body)

    assert response.status_code == 200
    assert response.json()["note"] == "hi"


def test_moving_a_kilogram_entry_to_a_unit_product_is_refused(
    client: TestClient, engine: Engine
) -> None:
    kilos = add_product(engine, CLIENT_EMAIL, "Harina", Unit.KILOGRAM)
    pieces = add_product(engine, CLIENT_EMAIL, "Maceta", Unit.UNIT)
    entry = _post(client, kilos, "2.5").json()
    body = {"product_id": pieces, "origin": "opening_stock", "quantity": "2.5"}

    response = _put(client, entry["id"], body)

    assert response.status_code == 422
    assert response.json()["code"] == TOO_PRECISE
    assert client.get(f"/stock/entries/{entry['id']}").json()["product_id"] == kilos


def test_the_threshold_is_checked_and_null_still_clears_it(
    client: TestClient, engine: Engine
) -> None:
    pieces = add_product(engine, CLIENT_EMAIL, "Maceta", Unit.UNIT)
    kilos = add_product(engine, CLIENT_EMAIL, "Harina", Unit.KILOGRAM)

    refused = _threshold(client, pieces, "2.5")
    accepted_kilos = _threshold(client, kilos, "2.5")
    accepted_units = _threshold(client, pieces, "3")
    cleared = _threshold(client, pieces, None)

    assert refused.status_code == 422
    assert refused.json()["code"] == TOO_PRECISE
    assert accepted_kilos.status_code == 200
    assert accepted_units.status_code == 200
    assert cleared.status_code == 200
    assert cleared.json()["threshold"] is None


def test_a_refused_threshold_leaves_the_old_one(client: TestClient, engine: Engine) -> None:
    pieces = add_product(engine, CLIENT_EMAIL, "Maceta", Unit.UNIT)
    assert _threshold(client, pieces, "3").status_code == 200

    assert _threshold(client, pieces, "2.5").status_code == 422

    assert _threshold(client, pieces, "3").json()["threshold"] == 3.0


@pytest.fixture
def archived_product(client: TestClient, engine: Engine) -> int:
    product_id = add_product(engine, CLIENT_EMAIL, "Vieja", Unit.UNIT)
    archive_by_hand(engine, product_id)
    return product_id


@pytest.fixture
def foreign_product(other_client: TestClient, engine: Engine) -> int:
    return add_product(engine, OTHER_EMAIL, "Ajena", Unit.UNIT)


def _answer(response: Any) -> tuple[int, str]:
    return response.status_code, response.json()["code"]


@pytest.mark.parametrize(
    ("kind", "code"),
    [
        ("unknown", "variety.not_found"),
        ("foreign", "variety.not_found"),
        ("archived", "variety.archived"),
    ],
)
def test_a_missing_foreign_or_archived_product_answers_its_404_never_422(
    kind: str,
    code: str,
    client: TestClient,
    engine: Engine,
    request: pytest.FixtureRequest,
) -> None:
    gone = 999_999 if kind == "unknown" else request.getfixturevalue(f"{kind}_product")
    own = add_product(engine, CLIENT_EMAIL, "Maceta", Unit.UNIT)
    entry = _post(client, own, "3").json()

    created = _post(client, gone, "2.5")
    edit_body = {"product_id": gone, "origin": "opening_stock", "quantity": "2.5"}
    edited = _put(client, entry["id"], edit_body)
    thresholded = _threshold(client, gone, "2.5")

    assert _answer(created) == (404, code)
    assert _answer(edited) == (404, code)
    assert _answer(thresholded) == (404, code)


def test_an_opening_stock_of_a_half_for_a_unit_product_of_a_new_business_is_refused(
    app: FastAPI, engine: Engine, clock: MovableClock
) -> None:
    email = "nuevo@example.com"
    with TestClient(app) as fresh:
        signed_in(fresh, open_business(fresh, engine, clock, "Nuevo", email))
        product_id = add_product(engine, email, "Maceta", Unit.UNIT)

        refused = _post(fresh, product_id, "2.5")
        accepted = _post(fresh, product_id, "3")

    assert refused.status_code == 422
    assert refused.json()["code"] == TOO_PRECISE
    assert accepted.status_code == 201

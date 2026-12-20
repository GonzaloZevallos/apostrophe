"""`POST /api/sales` with a Save key over TestClient (CONTEXT.md: Save key): the first
success is recorded once and every repeat gets its exact answer. `client` and
`other_client` are two Businesses; every test runs at both Money scales."""

from datetime import timedelta
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import func, select
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session

from app.sales.adapters.schemas import SaleOut
from app.sales.adapters.tables import SaleRow, SaleSaveKeyRow
from tests.conftest import NOW, MovableClock

KEY = "save-key-0001"
JSON = {"content-type": "application/json"}


def _variety(client: TestClient, name: str = "Lavanda") -> int:
    variety = client.post("/api/products", json={"name": name}).json()
    client.post(
        f"/api/products/{variety['id']}/prices",
        json={"effective_from": "2026-01-01", "list_price": 10},
    )
    return int(variety["id"])


def _method(client: TestClient) -> int:
    return int(client.get("/api/payment-methods").json()[0]["id"])


def _customer(client: TestClient) -> int:
    customer = client.post(
        "/customers", json={"name": "Juana", "phone": "11 2345-6789", "phone_country": "AR"}
    ).json()
    return int(customer["id"])


def _body(product_id: int, **changes: Any) -> dict[str, Any]:
    body: dict[str, Any] = {
        "save_key": KEY,
        "payment": {"kind": "paid", "payment_method_id": 1},
        "shipping_charged": 10,
        "lines": [{"product_id": product_id, "quantity": "10"}],
    }
    body.update(changes)
    return body


def _unkeyed(product_id: int, **changes: Any) -> dict[str, Any]:
    body = _body(product_id, **changes)
    body.pop("save_key", None)
    return body


def _sales(engine: Engine) -> list[int]:
    with Session(engine) as session:
        return list(session.scalars(select(SaleRow.number).order_by(SaleRow.number)))


def _key_rows(engine: Engine) -> int:
    with Session(engine) as session:
        return session.scalar(select(func.count()).select_from(SaleSaveKeyRow)) or 0


def test_two_posts_with_one_key_leave_one_sale_and_byte_equal_bodies(
    client: TestClient, engine: Engine
) -> None:
    product_id = _variety(client)

    first = client.post("/sales", json=_body(product_id))
    second = client.post("/sales", json=_body(product_id))

    assert (first.status_code, second.status_code) == (201, 201)
    assert second.content == first.content
    assert second.headers["content-type"] == first.headers["content-type"] == "application/json"
    assert _sales(engine) == [first.json()["number"]]
    assert _key_rows(engine) == 1


def test_the_same_key_with_other_content_answers_409(client: TestClient, engine: Engine) -> None:
    product_id = _variety(client)
    client.post("/sales", json=_body(product_id))

    other = client.post("/sales", json=_body(product_id, note="another sale"))

    assert other.status_code == 409
    assert other.json()["code"] == "sale.key_already_used"
    assert KEY not in other.text
    assert len(_sales(engine)) == 1


def test_line_order_and_number_spelling_replay(client: TestClient, engine: Engine) -> None:
    first_product, second_product = _variety(client), _variety(client, "Menta")
    head = f'{{"save_key": "{KEY}", "payment": {{"kind": "paid", "payment_method_id": 1}},'
    original = (
        f'{head} "shipping_charged": 10, "lines": ['
        f'{{"product_id": {first_product}, "quantity": "10"}},'
        f'{{"product_id": {second_product}, "quantity": "2.5", "special_price": 5}}]}}'
    )
    respelled = (
        f'{head} "shipping_charged": 10.00, "lines": ['
        f'{{"product_id": {second_product}, "quantity": "2.50", "special_price": 5.00}},'
        f'{{"product_id": {first_product}, "quantity": "10.0"}}]}}'
    )

    first = client.post("/sales", content=original, headers=JSON)
    replay = client.post("/sales", content=respelled, headers=JSON)

    assert first.status_code == 201, first.text
    assert replay.status_code == 201, replay.text
    assert replay.content == first.content
    assert len(_sales(engine)) == 1


def test_an_unknown_product_leaves_the_key_free(client: TestClient, engine: Engine) -> None:
    product_id = _variety(client)

    refused = client.post("/sales", json=_body(999_999))
    assert refused.status_code == 404
    assert _key_rows(engine) == 0

    corrected = client.post("/sales", json=_body(product_id))
    assert corrected.status_code == 201
    assert _key_rows(engine) == 1


def test_owing_with_no_customer_leaves_the_key_free(client: TestClient, engine: Engine) -> None:
    product_id = _variety(client)
    owing = _body(product_id, payment={"kind": "owing"})

    refused = client.post("/sales", json=owing)
    assert refused.status_code == 422
    assert (_key_rows(engine), len(_sales(engine))) == (0, 0)

    corrected = client.post("/sales", json={**owing, "customer_id": _customer(client)})
    assert corrected.status_code == 201
    assert (_key_rows(engine), len(_sales(engine))) == (1, 1)


def test_post_delete_post_answers_409_and_records_nothing(
    client: TestClient, engine: Engine
) -> None:
    product_id = _variety(client)
    first = client.post("/sales", json=_body(product_id))
    assert client.delete(f"/sales/{first.json()['id']}").status_code == 200

    again = client.post("/sales", json=_body(product_id))

    assert again.status_code == 409
    assert again.json()["code"] == "sale.key_already_used"
    assert _sales(engine) == []
    assert _key_rows(engine) == 1


@pytest.mark.parametrize("bad", ["", "   ", "k" * 129, "clave-ñandú", "with space", "tab\t"])
def test_an_invalid_key_answers_422_and_records_nothing(
    client: TestClient, engine: Engine, bad: str
) -> None:
    product_id = _variety(client)

    response = client.post("/sales", json=_body(product_id, save_key=bad))

    assert response.status_code == 422
    assert response.json()["code"] == "sale.save_key_invalid"
    assert not bad.strip() or bad not in response.text
    assert (_key_rows(engine), len(_sales(engine))) == (0, 0)


def test_an_invalid_key_wins_over_an_invalid_line(client: TestClient) -> None:
    product_id = _variety(client)
    body = _body(product_id, save_key="", lines=[{"product_id": product_id, "quantity": "0"}])

    response = client.post("/sales", json=body)

    assert response.status_code == 422
    assert response.json()["code"] == "sale.save_key_invalid"


def test_a_null_key_records_as_an_unkeyed_save(client: TestClient, engine: Engine) -> None:
    product_id = _variety(client)
    body = _body(product_id, save_key=None)

    first = client.post("/sales", json=body)
    second = client.post("/sales", json=body)

    assert (first.status_code, second.status_code) == (201, 201)
    assert len(_sales(engine)) == 2
    assert _key_rows(engine) == 0


def test_the_same_key_in_two_businesses_records_independently(
    client: TestClient, other_client: TestClient, engine: Engine
) -> None:
    mine = _variety(client)
    theirs = _variety(other_client)

    first = client.post("/sales", json=_body(mine))
    paid = {"kind": "paid", "payment_method_id": _method(other_client)}
    other = other_client.post("/sales", json=_body(theirs, payment=paid))
    other_different = other_client.post(
        "/sales", json=_body(theirs, payment=paid, note="not the same")
    )
    never_seen = other_client.post(
        "/sales", json=_body(theirs, payment=paid, save_key="never-seen")
    )

    assert (first.status_code, other.status_code) == (201, 201)
    # A key used in another Business answers as a key never seen: the other Business
    # records its own Sale, and its own conflict is about its own key row only.
    assert other.json()["number"] == 1 == first.json()["number"]
    assert other_different.status_code == 409
    assert never_seen.status_code == 201
    assert len(client.get("/sales").json()) == 1
    assert len(other_client.get("/sales").json()) == 2
    assert _key_rows(engine) == 3


def test_a_replay_after_midnight_returns_the_original_body(
    client: TestClient, clock: MovableClock
) -> None:
    product_id = _variety(client)
    body = _body(product_id)
    first = client.post("/sales", json=body)

    clock.set(NOW + timedelta(days=1))
    replay = client.post("/sales", json=body)

    assert replay.status_code == 201
    assert replay.content == first.content


def test_a_lost_answer_followed_by_a_retry_replays(client: TestClient, engine: Engine) -> None:
    product_id = _variety(client)
    client.post("/sales", json=_body(product_id))  # the answer never arrives

    retry = client.post("/sales", json=_body(product_id))

    assert retry.status_code == 201
    assert _sales(engine) == [retry.json()["number"]]


def test_the_stored_first_answer_parses_as_a_sale_out(client: TestClient, engine: Engine) -> None:
    product_id = _variety(client)
    answer = client.post("/sales", json=_body(product_id)).json()

    with Session(engine) as session:
        stored = session.scalar(select(SaleSaveKeyRow.first_answer))
    assert stored is not None
    parsed = SaleOut.model_validate_json(stored)
    assert (parsed.id, parsed.number) == (answer["id"], answer["number"])


def test_with_no_key_every_post_records_a_sale(client: TestClient, engine: Engine) -> None:
    product_id = _variety(client)
    body = _unkeyed(product_id)

    first = client.post("/sales", json=body)
    second = client.post("/sales", json=body)

    assert (first.status_code, second.status_code) == (201, 201)
    assert second.json()["number"] == first.json()["number"] + 1
    assert _key_rows(engine) == 0


@pytest.mark.parametrize("owing", [False, True])
def test_the_keyed_answer_equals_the_unkeyed_one_apart_from_id_and_number(
    client: TestClient, owing: bool
) -> None:
    product_id = _variety(client)
    payment = {"kind": "owing"} if owing else {"kind": "paid", "payment_method_id": 1}
    body = _unkeyed(
        product_id,
        payment=payment,
        customer_id=_customer(client),
        note="Same content",
        lines=[
            {"product_id": product_id, "quantity": "10"},
            {"product_id": product_id, "quantity": "1", "gift": True},
        ],
    )

    unkeyed = client.post("/sales", json=body)
    keyed = client.post("/sales", json={**body, "save_key": KEY})

    assert (unkeyed.status_code, keyed.status_code) == (201, 201)
    assert keyed.headers["content-type"] == unkeyed.headers["content-type"]
    expected, got = unkeyed.json(), keyed.json()
    for answer in (expected, got):
        del answer["id"], answer["number"]
    assert got == expected
    assert got["payment"] == ("owing" if owing else "paid")
    assert (got["still_owed"] or 0) > 0 if owing else not got["still_owed"]
    assert (got["payment_method"] is not None) == (not owing)

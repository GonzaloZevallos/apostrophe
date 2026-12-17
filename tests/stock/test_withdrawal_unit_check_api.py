"""A withdrawal line is checked against its own Product's Unit
(`POST /stock/withdrawals`, `PUT /stock/withdrawals/{id}`), over the real adapters.
Non-gram Products come only from `add_product`."""

from typing import Any

from fastapi.testclient import TestClient
from sqlalchemy import func, select
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session

from app.shared.unit import Unit
from app.stock.adapters.tables import StockWithdrawalLineRow, StockWithdrawalRow
from tests.conftest import CLIENT_EMAIL, add_product, reason_id

TOO_PRECISE = "quantity.too_many_decimals"


def _body(*lines: tuple[int, str], **overrides: Any) -> dict[str, Any]:
    body: dict[str, Any] = {
        "reason_id": 1,
        "lines": [
            {"product_id": product_id, "quantity": quantity} for product_id, quantity in lines
        ],
    }
    return body | overrides


def _post(client: TestClient, *lines: tuple[int, str], **overrides: Any) -> Any:
    return client.post("/stock/withdrawals", json=_body(*lines, **overrides))


def _rows(engine: Engine) -> tuple[int, int]:
    with Session(engine) as session:
        withdrawals = session.scalar(select(func.count()).select_from(StockWithdrawalRow))
        lines = session.scalar(select(func.count()).select_from(StockWithdrawalLineRow))
    return withdrawals or 0, lines or 0


def test_a_half_on_a_unit_line_is_refused_and_nothing_is_persisted(
    client: TestClient, engine: Engine
) -> None:
    pieces = add_product(engine, CLIENT_EMAIL, "Maceta", Unit.UNIT)

    response = _post(client, (pieces, "2.5"))

    assert response.status_code == 422
    assert response.json()["code"] == TOO_PRECISE
    assert "2.5" not in response.text
    assert _rows(engine) == (0, 0)


def test_a_half_on_a_kilogram_line_is_accepted(client: TestClient, engine: Engine) -> None:
    kilos = add_product(engine, CLIENT_EMAIL, "Harina", Unit.KILOGRAM)

    response = _post(client, (kilos, "2.5"))

    assert response.status_code == 201, response.text
    assert response.json()["total_quantity_by_unit"] == [{"unit": "kilogram", "quantity": 2.5}]


def test_a_whole_number_on_a_unit_line_is_accepted(client: TestClient, engine: Engine) -> None:
    pieces = add_product(engine, CLIENT_EMAIL, "Maceta", Unit.UNIT)

    assert _post(client, (pieces, "3")).status_code == 201


def test_each_line_is_checked_against_its_own_product_and_one_refusal_writes_nothing(
    client: TestClient, engine: Engine
) -> None:
    pieces = add_product(engine, CLIENT_EMAIL, "Maceta", Unit.UNIT)
    kilos = add_product(engine, CLIENT_EMAIL, "Harina", Unit.KILOGRAM)

    refused = _post(client, (kilos, "2.5"), (pieces, "2.5"))
    accepted = _post(client, (kilos, "2.5"), (pieces, "2"))

    assert refused.status_code == 422
    assert refused.json()["code"] == TOO_PRECISE
    assert accepted.status_code == 201, accepted.text
    assert _rows(engine) == (1, 2)


def test_an_edit_to_a_half_on_a_unit_line_is_refused_and_the_withdrawal_stays(
    client: TestClient, engine: Engine
) -> None:
    pieces = add_product(engine, CLIENT_EMAIL, "Maceta", Unit.UNIT)
    saved = _post(client, (pieces, "3"), note="antes")
    assert saved.status_code == 201, saved.text
    path = f"/stock/withdrawals/{saved.json()['id']}"

    response = client.put(path, json=_body((pieces, "2.5"), note="despues"))

    assert response.status_code == 422
    assert response.json()["code"] == TOO_PRECISE
    assert client.get(path).json() == saved.json()


def test_a_gram_line_takes_two_decimals_on_record_and_on_edit_and_refuses_three(
    client: TestClient, engine: Engine
) -> None:
    grams = add_product(engine, CLIENT_EMAIL, "Polvo", Unit.GRAM)

    accepted = _post(client, (grams, "2.55"))
    refused = _post(client, (grams, "2.555"))
    path = f"/stock/withdrawals/{accepted.json()['id']}"
    edited = client.put(path, json=_body((grams, "3.25")))
    edit_refused = client.put(path, json=_body((grams, "2.555")))

    assert accepted.status_code == 201, accepted.text
    assert (refused.status_code, refused.json()["code"]) == (422, TOO_PRECISE)
    assert edited.status_code == 200, edited.text
    assert (edit_refused.status_code, edit_refused.json()["code"]) == (422, TOO_PRECISE)
    assert client.get(path).json()["total_quantity_by_unit"] == [{"unit": "gram", "quantity": 3.25}]


def test_the_other_rules_still_answer_before_the_unit_check(
    client: TestClient, engine: Engine
) -> None:
    pieces = add_product(engine, CLIENT_EMAIL, "Maceta", Unit.UNIT)

    not_positive = _post(client, (pieces, "0"))
    unknown_reason = _post(client, (pieces, "2.5"), reason_id=999_999)
    in_future = _post(client, (pieces, "2.5"), date="2026-10-03")

    assert (not_positive.status_code, not_positive.json()["code"]) == (
        422,
        "stock.withdrawal_grams_not_positive",
    )
    assert unknown_reason.status_code == 404
    assert unknown_reason.json()["code"] == "stock.withdrawal_reason_not_found"
    assert (in_future.status_code, in_future.json()["code"]) == (
        422,
        "stock.withdrawal_date_in_future",
    )
    assert _rows(engine) == (0, 0)
    assert reason_id(client, "Marketing") == 1

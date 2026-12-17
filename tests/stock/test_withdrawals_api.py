"""Recording, reading, editing and deleting stock withdrawals through the HTTP API,
over a real database (CODING_STANDARDS section 5)."""

from datetime import UTC, datetime
from typing import Any

import pytest
from fastapi.testclient import TestClient
from httpx2 import Response
from sqlalchemy import func, select
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session

from app.stock.adapters.tables import (
    StockEntryRow,
    StockWithdrawalLineRow,
    StockWithdrawalRow,
)
from tests.conftest import MovableClock, reason_id
from tests.contract_shapes import assert_matches_fixture
from tests.fakes.archive import archive_by_hand

TODAY = "2026-10-02"


def _variety(client: TestClient, name: str = "Zkittlez") -> int:
    return int(client.post("/api/products", json={"name": name}).json()["id"])


def _stock_in(client: TestClient, variety_id: int, quantity: str = "50", **extra: Any) -> None:
    body: dict[str, Any] = {
        "product_id": variety_id,
        "origin": "opening_stock",
        "quantity": quantity,
    }
    response = client.post("/stock/entries", json=body | extra)
    assert response.status_code == 201, response.text


def _body(variety_id: int, **overrides: Any) -> dict[str, Any]:
    """Names reason 1: the seeded "Marketing" of the first business of a fresh database,
    the `client`'s. Anyone else's body needs a `reason_id` of its own."""
    body: dict[str, Any] = {
        "reason_id": 1,
        "lines": [{"product_id": variety_id, "quantity": "5"}],
    }
    body.update(overrides)
    return body


def _line(variety_id: int, quantity: str = "5") -> dict[str, Any]:
    return {"product_id": variety_id, "quantity": quantity}


def _record(client: TestClient, variety_id: int, **overrides: Any) -> dict[str, Any]:
    own = {"reason_id": reason_id(client, "Marketing")} | overrides
    response = client.post("/stock/withdrawals", json=_body(variety_id, **own))
    assert response.status_code == 201, response.text
    answer: dict[str, Any] = response.json()
    return answer


def _quantity_of(client: TestClient, variety_id: int) -> float:
    rows = client.get("/stock").json()["products"]
    return float(next(row["quantity"] for row in rows if row["product_id"] == variety_id))


def test_a_withdrawal_is_recorded_and_answers_with_its_lines(client: TestClient) -> None:
    zkittlez = _variety(client)
    gelato = _variety(client, "Gelato")

    withdrawal = _record(
        client,
        zkittlez,
        reason_id=reason_id(client, "Own use"),
        note="  para mí  ",
        lines=[
            {"product_id": zkittlez, "quantity": "2.5"},
            {"product_id": gelato, "quantity": "1"},
        ],
    )

    assert_matches_fixture(withdrawal, "withdrawal")
    assert (withdrawal["reason_id"], withdrawal["reason_name"]) == (
        reason_id(client, "Own use"),
        "Own use",
    )
    assert withdrawal["date"] == TODAY
    assert withdrawal["note"] == "para mí"
    assert "total_quantity" not in withdrawal
    assert withdrawal["total_quantity_by_unit"] == [{"unit": "gram", "quantity": 3.5}]
    assert [line["product_name"] for line in withdrawal["lines"]] == ["Zkittlez", "Gelato"]
    assert "recorded_at" not in withdrawal
    assert client.get(f"/stock/withdrawals/{withdrawal['id']}").json() == withdrawal


def test_an_earlier_date_is_allowed_and_the_same_variety_may_repeat(client: TestClient) -> None:
    variety_id = _variety(client)

    withdrawal = _record(
        client,
        variety_id,
        date="2026-09-20",
        lines=[
            {"product_id": variety_id, "quantity": "1"},
            {"product_id": variety_id, "quantity": "1"},
        ],
    )

    assert withdrawal["date"] == "2026-09-20"
    assert len(withdrawal["lines"]) == 2


def test_stock_moves_exactly_on_record_edit_and_delete(client: TestClient) -> None:
    variety_id = _variety(client)
    _stock_in(client, variety_id, "50")

    withdrawal = _record(client, variety_id, lines=[{"product_id": variety_id, "quantity": "5.25"}])
    assert _quantity_of(client, variety_id) == 44.75

    edited = client.put(
        f"/stock/withdrawals/{withdrawal['id']}",
        json=_body(
            variety_id,
            reason_id=reason_id(client, "Own use"),
            lines=[{"product_id": variety_id, "quantity": "7"}],
        ),
    )
    assert edited.status_code == 200, edited.text
    assert edited.json()["id"] == withdrawal["id"]
    assert edited.json()["reason_name"] == "Own use"
    assert _quantity_of(client, variety_id) == 43.0

    deleted = client.delete(f"/stock/withdrawals/{withdrawal['id']}")
    assert deleted.status_code == 204
    assert _quantity_of(client, variety_id) == 50.0
    assert client.get(f"/stock/withdrawals/{withdrawal['id']}").status_code == 404


def test_a_withdrawal_past_stock_is_recorded_and_shows_sold_out(client: TestClient) -> None:
    variety_id = _variety(client)
    _stock_in(client, variety_id, "3")

    _record(client, variety_id, lines=[{"product_id": variety_id, "quantity": "5"}])

    row = client.get("/stock").json()["products"][0]
    assert row["status"] == "sold_out"
    assert row["quantity"] == -2.0
    assert row["sold_out_since"] == TODAY


def test_a_variety_with_only_a_withdrawal_is_not_without_entries(client: TestClient) -> None:
    variety_id = _variety(client)
    assert client.get("/stock").json()["products"][0]["status"] == "no_entries"

    _record(client, variety_id)

    assert client.get("/stock").json()["products"][0]["status"] == "sold_out"


def test_days_left_counts_withdrawn_grams(client: TestClient) -> None:
    variety_id = _variety(client)
    _stock_in(client, variety_id, "100", date="2026-08-01")
    before = client.get("/stock").json()["products"][0]["days_left"]

    _record(
        client, variety_id, date="2026-09-20", lines=[{"product_id": variety_id, "quantity": "30"}]
    )

    after = client.get("/stock").json()["products"][0]["days_left"]
    assert before is None
    assert after is not None


def test_an_edit_with_the_same_line_count_and_with_reversed_lines_answers_200(
    client: TestClient,
) -> None:
    first = _variety(client)
    second = _variety(client, "Gelato")
    withdrawal = _record(
        client,
        first,
        lines=[{"product_id": first, "quantity": "1"}, {"product_id": second, "quantity": "2"}],
    )

    same = client.put(
        f"/stock/withdrawals/{withdrawal['id']}",
        json=_body(
            first,
            lines=[{"product_id": first, "quantity": "3"}, {"product_id": second, "quantity": "4"}],
        ),
    )
    reversed_ = client.put(
        f"/stock/withdrawals/{withdrawal['id']}",
        json=_body(
            first,
            lines=[{"product_id": second, "quantity": "4"}, {"product_id": first, "quantity": "3"}],
        ),
    )

    assert same.status_code == 200, same.text
    assert reversed_.status_code == 200, reversed_.text
    assert [line["product_id"] for line in reversed_.json()["lines"]] == [second, first]


def test_an_edit_keeps_the_recording_order_of_the_withdrawal(
    client: TestClient, clock: MovableClock
) -> None:
    variety_id = _variety(client)
    _stock_in(client, variety_id, "50")
    first = _record(client, variety_id)
    clock.set(datetime(2026, 10, 2, 19, 0, tzinfo=UTC))
    second = _record(client, variety_id)

    client.put(f"/stock/withdrawals/{first['id']}", json=_body(variety_id))

    rows = client.get(f"/stock/products/{variety_id}/movements").json()
    assert [row["id"] for row in rows if row["kind"] == "withdrawal"] == [second["id"], first["id"]]


@pytest.mark.parametrize(
    ("overrides", "code"),
    [
        ({"reason_id": None}, "stock.withdrawal_reason_required"),
        ({"lines": []}, "stock.withdrawal_no_lines"),
        ({"date": "2026-10-03"}, "stock.withdrawal_date_in_future"),
        ({"note": "x" * 201}, "stock.withdrawal_note_too_long"),
        ({"lines": [{"product_id": 0, "quantity": "0"}]}, "stock.withdrawal_grams_not_positive"),
        ({"lines": [{"product_id": 0, "quantity": "-1"}]}, "stock.withdrawal_grams_not_positive"),
        ({"lines": [{"product_id": 0, "quantity": "1.234"}]}, "quantity.too_many_decimals"),
    ],
)
def test_each_refusal_has_its_own_code_and_never_repeats_the_input(
    client: TestClient, overrides: dict[str, Any], code: str
) -> None:
    variety_id = _variety(client)
    body = _body(variety_id, **({"note": "secreto 9876"} | overrides))
    for line in body["lines"]:
        line["product_id"] = variety_id

    response = client.post("/stock/withdrawals", json=body)

    assert response.status_code == 422
    assert response.json()["code"] == code
    for echoed in ("secreto", "9876", "1.234", "xxxx"):
        assert echoed not in response.text


def test_another_business_variety_answers_404_and_writes_nothing(
    client: TestClient, other_client: TestClient
) -> None:
    foreign = _variety(other_client, "Ajena")

    response = client.post("/stock/withdrawals", json=_body(foreign))

    assert response.status_code == 404
    assert response.json()["code"] == "stock.withdrawal_variety_not_found"
    assert str(foreign) not in response.text


def test_another_business_withdrawal_answers_404(
    client: TestClient, other_client: TestClient
) -> None:
    withdrawal = _record(other_client, _variety(other_client, "Ajena"))
    mine = _variety(client)
    path = f"/stock/withdrawals/{withdrawal['id']}"

    assert client.get(path).status_code == 404
    assert client.put(path, json=_body(mine)).status_code == 404
    assert client.delete(path).status_code == 404
    assert client.get(path).json()["code"] == "stock.withdrawal_not_found"
    assert other_client.get(path).status_code == 200


def test_a_foreign_variety_on_an_edit_leaves_the_withdrawal_as_it_was(
    client: TestClient, other_client: TestClient
) -> None:
    foreign = _variety(other_client, "Ajena")
    mine = _variety(client)
    withdrawal = _record(client, mine)

    response = client.put(f"/stock/withdrawals/{withdrawal['id']}", json=_body(foreign))

    assert response.status_code == 404
    assert client.get(f"/stock/withdrawals/{withdrawal['id']}").json() == withdrawal


def test_the_future_check_uses_argentina_time(client: TestClient, clock: MovableClock) -> None:
    variety_id = _variety(client)
    clock.set(datetime(2026, 10, 6, 1, 0, tzinfo=UTC))  # 22:00 on 05/10 in Argentina

    refused = client.post("/stock/withdrawals", json=_body(variety_id, date="2026-10-06"))
    accepted = client.post("/stock/withdrawals", json=_body(variety_id, date="2026-10-05"))

    assert refused.status_code == 422
    assert accepted.status_code == 201


def test_movements_mix_entries_and_withdrawals_newest_first(
    client: TestClient, clock: MovableClock
) -> None:
    first = _variety(client)
    second = _variety(client, "Gelato")
    _stock_in(client, first, "50", date="2026-09-01", origin="purchase", total_cost=100_000)
    earlier = _record(client, first, date="2026-09-15")
    clock.set(datetime(2026, 10, 2, 19, 0, tzinfo=UTC))
    both = _record(
        client,
        first,
        reason_id=reason_id(client, "Own use"),
        date="2026-09-15",
        lines=[
            {"product_id": first, "quantity": "1"},
            {"product_id": second, "quantity": "2"},
            {"product_id": first, "quantity": "0.5"},
        ],
    )
    _stock_in(client, first, "10", date="2026-09-30")

    rows = client.get(f"/stock/products/{first}/movements").json()
    other = client.get(f"/stock/products/{second}/movements").json()

    assert_matches_fixture(rows, "movements")
    assert [(row["kind"], row["date"]) for row in rows] == [
        ("entry", "2026-09-30"),
        ("withdrawal", "2026-09-15"),
        ("withdrawal", "2026-09-15"),
        ("entry", "2026-09-01"),
    ]
    assert [row["id"] for row in rows[1:3]] == [both["id"], earlier["id"]]
    assert (rows[1]["reason_id"], rows[1]["reason_name"]) == (
        reason_id(client, "Own use"),
        "Own use",
    )
    assert rows[1]["quantity"] == 1.5  # one row for the withdrawal, its repeated lines summed
    assert rows[3]["cost_per_gram"] == 2_000
    assert [(row["kind"], row["quantity"]) for row in other] == [("withdrawal", 2.0)]


def test_movements_keep_the_entry_before_a_withdrawal_that_ties_it(
    client: TestClient, engine: Engine
) -> None:
    variety_id = _variety(client)
    _stock_in(client, variety_id, "50", date=TODAY)
    _record(client, variety_id, date=TODAY)
    with Session(engine) as session:
        entry_at = session.scalars(select(StockEntryRow.recorded_at)).one()
        withdrawal_at = session.scalars(select(StockWithdrawalRow.recorded_at)).one()
    # The answer carries no `recorded_at`: the stored rows prove the frozen clock tied them.
    assert entry_at == withdrawal_at

    rows = client.get(f"/stock/products/{variety_id}/movements").json()

    assert [(row["kind"], row["date"]) for row in rows] == [
        ("entry", TODAY),
        ("withdrawal", TODAY),
    ]


def test_movements_of_another_business_variety_answer_404(
    client: TestClient, other_client: TestClient
) -> None:
    foreign = _variety(other_client, "Ajena")
    _record(other_client, foreign)

    response = client.get(f"/stock/products/{foreign}/movements")

    assert response.status_code == 404
    assert response.json()["code"] == "variety.not_found"


def _priced_variety(client: TestClient, name: str) -> int:
    variety_id = _variety(client, name)
    client.post(
        f"/api/products/{variety_id}/prices",
        json={"effective_from": "2026-01-01", "list_price": 9_000},
    )
    return variety_id


def test_a_sale_line_cost_moves_with_an_earlier_withdrawal_and_every_reader_agrees(
    client: TestClient,
) -> None:
    variety_id = _priced_variety(client, "Flor")
    _stock_in(client, variety_id, "5", date="2026-08-01", origin="purchase", total_cost=500)
    _stock_in(client, variety_id, "5", date="2026-09-01", origin="purchase", total_cost=5_000)
    sale = client.post(
        "/sales",
        json={
            "payment": {"kind": "paid", "payment_method_id": 1},
            "lines": [{"product_id": variety_id, "quantity": "5"}],
        },
    ).json()

    def line_cost() -> int:
        detail = client.get(f"/sales/{sale['id']}").json()
        cost = detail["lines"][0]["cost"]["costed"]
        [analysed] = client.get("/analysis", params={"month": "2026-10"}).json()["month"][
            "products"
        ]
        assert analysed["cost"]["costed"] == cost  # `GET /analysis` reads the same cost
        assert isinstance(cost, int)
        return cost

    assert line_cost() == 500

    withdrawal = _record(
        client, variety_id, date="2026-08-15", lines=[{"product_id": variety_id, "quantity": "3"}]
    )
    assert line_cost() == 3_200  # 2 g from the first lot, 3 g from the second

    client.put(
        f"/stock/withdrawals/{withdrawal['id']}",
        json=_body(
            variety_id, date="2026-08-15", lines=[{"product_id": variety_id, "quantity": "1"}]
        ),
    )
    assert line_cost() == 1_400

    client.delete(f"/stock/withdrawals/{withdrawal['id']}")
    assert line_cost() == 500


def test_a_withdrawal_is_never_a_sale_a_debt_or_money(client: TestClient) -> None:
    variety_id = _priced_variety(client, "Flor")
    customer = client.post(
        "/customers", json={"name": "Ana", "phone": "11 2222-3333", "phone_country": "AR"}
    ).json()
    _stock_in(client, variety_id, "50", origin="purchase", total_cost=5_000)
    client.post(
        "/sales",
        json={
            "payment": {"kind": "owing"},
            "customer_id": customer["id"],
            "lines": [{"product_id": variety_id, "quantity": "2"}],
        },
    )
    unchanged = (
        "sales",
        "sales_count",
        "average_sale",
        "quantity_sold",
        "cost_of_goods",
        "shortfall",
        "expenses",
        "purchases",
        "cash",
    )

    def snapshot() -> tuple[object, ...]:
        periods = client.get("/panel").json()["periods"]
        return (
            client.get("/sales").json(),
            client.get(f"/customers/{customer['id']}/account").json(),
            client.get("/payments/debtors").json(),
            [[periods[name][key] for key in unchanged] for name in ("today", "week", "month")],
            periods["today"]["quantity_gifted"],
            periods["week"]["gift_cost"],
            periods["month"]["gift_cost"],
        )

    before = snapshot()
    withdrawal = _record(client, variety_id, reason_id=reason_id(client, "Own use"))
    assert snapshot() == before
    client.delete(f"/stock/withdrawals/{withdrawal['id']}")
    assert snapshot() == before


def test_the_business_wide_entries_list_holds_no_withdrawal(client: TestClient) -> None:
    variety_id = _variety(client)
    _stock_in(client, variety_id, "50")
    _record(client, variety_id)

    entries = client.get("/stock").json()["entries"]

    assert len(entries) == 1
    assert {entry["origin"] for entry in entries} == {"opening_stock"}
    assert all("reason" not in entry for entry in entries)


def _archived(client: TestClient, engine: Engine, name: str) -> int:
    variety_id = _variety(client, name)
    archive_by_hand(engine, variety_id)
    return variety_id


def _rows(engine: Engine) -> tuple[int, int]:
    with Session(engine) as session:
        return (
            session.scalar(select(func.count()).select_from(StockWithdrawalRow)) or 0,
            session.scalar(select(func.count()).select_from(StockWithdrawalLineRow)) or 0,
        )


def _refusal(response: Response) -> tuple[int, str]:
    return response.status_code, response.json()["code"]


def test_a_withdrawal_with_any_line_on_an_archived_variety_is_refused_and_writes_nothing(
    client: TestClient, engine: Engine
) -> None:
    live = _variety(client)
    archived = _archived(client, engine, "Gone")
    before = _rows(engine)

    last = client.post(
        "/stock/withdrawals",
        json=_body(live, lines=[_line(live), _line(archived)]),
    )
    first = client.post("/stock/withdrawals", json=_body(archived))

    assert _refusal(last) == (404, "variety.archived")
    assert _refusal(first) == (404, "variety.archived")
    assert _rows(engine) == before


def test_two_lines_on_the_same_archived_variety_are_one_refusal(
    client: TestClient, engine: Engine
) -> None:
    archived = _archived(client, engine, "Gone")

    response = client.post(
        "/stock/withdrawals", json=_body(archived, lines=[_line(archived), _line(archived)])
    )

    assert _refusal(response) == (404, "variety.archived")
    assert _rows(engine) == (0, 0)


def test_a_missing_variety_wins_over_an_archived_one_whichever_line_comes_first(
    client: TestClient, engine: Engine
) -> None:
    archived = _archived(client, engine, "Gone")
    missing = archived + 1000

    archived_first = client.post(
        "/stock/withdrawals", json=_body(archived, lines=[_line(archived), _line(missing)])
    )
    missing_first = client.post(
        "/stock/withdrawals", json=_body(archived, lines=[_line(missing), _line(archived)])
    )

    assert _refusal(archived_first) == (404, "stock.withdrawal_variety_not_found")
    assert _refusal(missing_first) == (404, "stock.withdrawal_variety_not_found")
    assert _rows(engine) == (0, 0)


def test_an_edit_keeps_a_variety_archived_since_and_changes_the_rest(
    client: TestClient, engine: Engine
) -> None:
    kept = _variety(client, "Kept")
    withdrawal = _record(client, kept)
    archive_by_hand(engine, kept)

    response = client.put(
        f"/stock/withdrawals/{withdrawal['id']}",
        json=_body(
            kept,
            reason_id=reason_id(client, "Own use"),
            date="2026-09-20",
            note="cambió",
            lines=[_line(kept, "7")],
        ),
    )

    assert response.status_code == 200, response.text
    stored = client.get(f"/stock/withdrawals/{withdrawal['id']}").json()
    assert (stored["reason_name"], stored["date"], stored["note"]) == (
        "Own use",
        "2026-09-20",
        "cambió",
    )
    assert [line["quantity"] for line in stored["lines"]] == [7]


def test_an_edit_that_keeps_one_archived_variety_and_adds_another_is_refused_unchanged(
    client: TestClient, engine: Engine
) -> None:
    kept = _variety(client, "Kept")
    withdrawal = _record(client, kept)
    archive_by_hand(engine, kept)
    other = _archived(client, engine, "Other")
    before = client.get(f"/stock/withdrawals/{withdrawal['id']}").json()

    response = client.put(
        f"/stock/withdrawals/{withdrawal['id']}",
        json=_body(kept, lines=[_line(kept, "9"), _line(other)]),
    )

    assert _refusal(response) == (404, "variety.archived")
    assert client.get(f"/stock/withdrawals/{withdrawal['id']}").json() == before


def test_an_edit_that_moves_a_line_onto_an_archived_variety_is_refused_unchanged(
    client: TestClient, engine: Engine
) -> None:
    mine = _variety(client, "Mine")
    withdrawal = _record(client, mine)
    other = _archived(client, engine, "Other")
    before = client.get(f"/stock/withdrawals/{withdrawal['id']}").json()

    response = client.put(f"/stock/withdrawals/{withdrawal['id']}", json=_body(other))

    assert _refusal(response) == (404, "variety.archived")
    assert client.get(f"/stock/withdrawals/{withdrawal['id']}").json() == before


def test_an_unknown_withdrawal_is_not_found_before_any_variety_is_checked(
    client: TestClient, engine: Engine
) -> None:
    archived = _archived(client, engine, "Gone")

    response = client.put("/stock/withdrawals/9999", json=_body(archived))

    assert _refusal(response) == (404, "stock.withdrawal_not_found")


def test_a_withdrawal_touching_an_archived_variety_can_still_be_read_and_deleted(
    client: TestClient, engine: Engine
) -> None:
    variety_id = _variety(client)
    withdrawal = _record(client, variety_id)
    archive_by_hand(engine, variety_id)

    assert client.get(f"/stock/withdrawals/{withdrawal['id']}").json() == withdrawal
    assert client.delete(f"/stock/withdrawals/{withdrawal['id']}").status_code == 204
    assert _rows(engine) == (0, 0)


def _custom_reason(client: TestClient, name: str = "Regalos") -> int:
    response = client.post("/api/withdrawal-reasons", json={"name": name})
    assert response.status_code == 201, response.text
    return int(response.json()["id"])


def test_a_withdrawal_is_recorded_and_edited_under_a_reason_the_business_added(
    client: TestClient,
) -> None:
    variety_id = _variety(client)
    custom = _custom_reason(client)

    withdrawal = _record(client, variety_id, reason_id=custom)
    assert (withdrawal["reason_id"], withdrawal["reason_name"]) == (custom, "Regalos")
    assert "reason" not in withdrawal
    movement = client.get(f"/stock/products/{variety_id}/movements").json()[0]
    assert (movement["reason_id"], movement["reason_name"]) == (custom, "Regalos")

    edited = client.put(
        f"/stock/withdrawals/{withdrawal['id']}",
        json=_body(variety_id, reason_id=reason_id(client, "Own use")),
    )
    assert edited.status_code == 200, edited.text
    assert (edited.json()["reason_id"], edited.json()["reason_name"]) == (
        reason_id(client, "Own use"),
        "Own use",
    )
    back = client.put(
        f"/stock/withdrawals/{withdrawal['id']}", json=_body(variety_id, reason_id=custom)
    )
    assert back.json()["reason_name"] == "Regalos"
    assert client.get(f"/stock/withdrawals/{withdrawal['id']}").json() == back.json()


def test_another_business_reason_answers_404_on_record_and_on_edit(
    client: TestClient, other_client: TestClient, engine: Engine
) -> None:
    mine = _variety(client)
    theirs = reason_id(other_client, "Marketing")
    withdrawal = _record(client, mine)

    recorded = client.post("/stock/withdrawals", json=_body(mine, reason_id=theirs))
    edited = client.put(
        f"/stock/withdrawals/{withdrawal['id']}", json=_body(mine, reason_id=theirs)
    )

    for refused in (recorded, edited):
        assert _refusal(refused) == (404, "stock.withdrawal_reason_not_found")
        assert str(theirs) not in refused.text
    assert _rows(engine)[0] == 1
    assert client.get(f"/stock/withdrawals/{withdrawal['id']}").json() == withdrawal


def test_an_unknown_reason_answers_404_and_an_edit_leaves_the_withdrawal_as_it_was(
    client: TestClient, engine: Engine
) -> None:
    variety_id = _variety(client)
    withdrawal = _record(client, variety_id)

    recorded = client.post("/stock/withdrawals", json=_body(variety_id, reason_id=999_999))
    edited = client.put(
        f"/stock/withdrawals/{withdrawal['id']}",
        json=_body(variety_id, reason_id=999_999, lines=[_line(variety_id, "9")]),
    )

    assert _refusal(recorded) == (404, "stock.withdrawal_reason_not_found")
    assert _refusal(edited) == (404, "stock.withdrawal_reason_not_found")
    assert _rows(engine)[0] == 1
    assert client.get(f"/stock/withdrawals/{withdrawal['id']}").json() == withdrawal


def test_a_missing_reason_id_is_still_the_required_refusal(client: TestClient) -> None:
    variety_id = _variety(client)
    body = _body(variety_id)
    del body["reason_id"]

    absent = client.post("/stock/withdrawals", json=body)
    null = client.post("/stock/withdrawals", json=_body(variety_id, reason_id=None))

    assert _refusal(absent) == (422, "stock.withdrawal_reason_required")
    assert _refusal(null) == (422, "stock.withdrawal_reason_required")

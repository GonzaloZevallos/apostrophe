"""`POST /customers/same-name`, driven through the HTTP API over a real database."""

import re
from collections.abc import Iterator
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import event
from sqlalchemy.engine import Engine


def _create(client: TestClient, name: str, **extra: Any) -> int:
    created = client.post("/customers", json={"name": name, **extra})
    assert created.status_code == 201, created.text
    return int(created.json()["id"])


def _variety(client: TestClient) -> int:
    variety_id = int(client.post("/api/products", json={"name": "Kush"}).json()["id"])
    priced = client.post(
        f"/api/products/{variety_id}/prices",
        json={"effective_from": "2026-01-01", "list_price": 1_000},
    )
    assert priced.status_code == 201, priced.text
    return variety_id


def _sell(
    client: TestClient, variety_id: int, customer_id: int, on: str, *, paid: bool = False
) -> int:
    payment: dict[str, Any] = (
        {"kind": "paid", "payment_method_id": 1} if paid else {"kind": "owing"}
    )
    sold = client.post(
        "/sales",
        json={
            "payment": payment,
            "customer_id": customer_id,
            "date": on,
            "lines": [{"product_id": variety_id, "quantity": "1"}],
        },
    )
    assert sold.status_code == 201, sold.text
    return int(sold.json()["id"])


def _same_name(client: TestClient, name: str, customer_id: int | None = None) -> Any:
    answer = client.post("/customers/same-name", json={"name": name, "customer_id": customer_id})
    assert answer.status_code == 200, answer.text
    return answer.json()


def test_each_item_carries_the_phone_type_and_last_sale_when_there_are_any(
    client: TestClient,
) -> None:
    kind = client.post("/api/customer-types", json={"name": "Friends"}).json()["id"]
    client.put("/pricing-settings", json={"is_bulk_pricing": False, "is_vip_customers": True})
    bare = _create(client, "pena")
    full = _create(client, "Peña", phone="11 2345-6789", phone_country="AR", customer_type_id=kind)
    _create(client, "Peña Ruiz")
    _sell(client, _variety(client), full, "2026-03-01")
    # The type is answered as stored, even with Customer types switched off.
    client.put("/pricing-settings", json={"is_bulk_pricing": False, "is_vip_customers": False})
    shown = client.get(f"/customers/{full}").json()["phone_display"]

    assert shown is not None
    assert _same_name(client, " PENA ") == [
        {
            "id": full,
            "name": "Peña",
            "phone_display": shown,
            "customer_type_id": kind,
            "last_sale_on": "2026-03-01",
        },
        {
            "id": bare,
            "name": "pena",
            "phone_display": None,
            "customer_type_id": None,
            "last_sale_on": None,
        },
    ]


@pytest.mark.parametrize("paid", [True, False], ids=["paid", "unpaid"])
def test_the_last_sale_is_the_latest_one_recorded(client: TestClient, paid: bool) -> None:
    ana = _create(client, "Ana")
    variety_id = _variety(client)
    # The latest is recorded first: the date of the Sale counts, not when it was recorded.
    latest = _sell(client, variety_id, ana, "2026-03-05", paid=paid)
    earlier = _sell(client, variety_id, ana, "2026-03-01", paid=paid)

    def last_sale_on() -> Any:
        return _same_name(client, "Ana")[0]["last_sale_on"]

    assert last_sale_on() == "2026-03-05"
    assert client.delete(f"/sales/{latest}").status_code == 200
    assert last_sale_on() == "2026-03-01"
    assert client.delete(f"/sales/{earlier}").status_code == 200
    assert last_sale_on() is None


def test_editing_lists_the_others_only_for_a_name_that_is_really_new(client: TestClient) -> None:
    edited = _create(client, "Peña")
    namesake = _create(client, "Pena")
    beto = _create(client, "Beto")

    def ids(name: str, customer_id: int) -> list[int]:
        return [item["id"] for item in _same_name(client, name, customer_id)]

    assert ids(" PENA ", edited) == []
    assert ids("beto", edited) == [beto]
    assert ids("Pena", beto) == [edited, namesake]
    assert ids("Nobody", edited) == []


@pytest.mark.parametrize("name", ["Ana", "   ", "a" * 61], ids=["name", "blank", "too long"])
def test_an_unknown_edited_customer_is_not_found_whatever_the_name(
    client: TestClient, name: str
) -> None:
    _create(client, "Ana")

    answer = client.post("/customers/same-name", json={"name": name, "customer_id": 999_999})

    assert answer.status_code == 404, answer.text
    assert answer.json() == {"detail": "no such customer", "code": "customer.not_found"}


@pytest.fixture
def statements(engine: Engine) -> Iterator[list[str]]:
    """Every statement the engine runs."""
    seen: list[str] = []

    def record(*args: Any) -> None:
        seen.append(args[2])

    event.listen(engine, "before_cursor_execute", record)
    yield seen
    event.remove(engine, "before_cursor_execute", record)


def _reads(statements: list[str], table: str) -> list[str]:
    return [s for s in statements if re.search(rf"(?:FROM|JOIN)\s+{table}\b", s)]


def _writes(statements: list[str]) -> list[str]:
    write = re.compile(r"^\s*(?:INSERT\s+INTO|UPDATE|DELETE\s+FROM)\s+(?:customer|sale)\b")
    return [s for s in statements if write.match(s)]


@pytest.mark.parametrize(("typed", "sales_reads"), [("Ana", 1), ("Nobody", 0)])
def test_it_reads_the_customers_once_the_sales_only_for_a_match_and_writes_nothing(
    client: TestClient, statements: list[str], typed: str, sales_reads: int
) -> None:
    variety_id = _variety(client)
    for name in ("Ana", "ana", "ANA", "Beto"):
        _sell(client, variety_id, _create(client, name), "2026-03-01")
    assert _writes(statements), "the recorder sees the writes"
    statements.clear()

    _same_name(client, typed)

    assert len(_reads(statements, "customer")) == 1
    assert len(_reads(statements, "sale")) == sales_reads
    assert _writes(statements) == []


@pytest.mark.parametrize(
    "body",
    [{"name": "Zoraida"}, {"name": ["Zoraida"], "customer_id": None}],
    ids=["customer_id omitted", "name of the wrong type"],
)
def test_a_malformed_request_is_refused_without_repeating_the_name(
    client: TestClient, body: dict[str, Any]
) -> None:
    answer = client.post("/customers/same-name", json=body)

    assert answer.status_code == 422, answer.text
    assert answer.json()["code"] == "RequestInvalid"
    assert "Zoraida" not in answer.text

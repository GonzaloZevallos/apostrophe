"""`GET /sales/{id}`'s `void_effect` (docs/product/void-effect.md). The reference for
`balance_after` is what the Customer's Account answers once the Sale is really deleted."""

from __future__ import annotations

from collections.abc import Collection, Mapping
from dataclasses import replace
from typing import Any

from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import text
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session

from app.payments.adapters.settlements import SqlOwingSales
from app.sales.application.ports import BalanceAfter, CustomerSettlement, OwingSales
from tests.payment_body import payment_body

PRICE = 1_000
OLDER = "2026-09-01"
NEWER = "2026-09-02"


def _product(client: TestClient) -> int:
    product = client.post("/api/products", json={"name": "Lavanda"}).json()
    priced = client.post(
        f"/api/products/{product['id']}/prices",
        json={"effective_from": "2026-01-01", "list_price": PRICE},
    )
    assert priced.status_code == 201, priced.text
    return int(product["id"])


def _customer(client: TestClient) -> int:
    response = client.post("/customers", json={"name": "Juana"})
    assert response.status_code == 201, response.text
    return int(response.json()["id"])


def _record(
    client: TestClient,
    product: int,
    customer: int | None,
    payment: str,
    total: int,
    on: str = NEWER,
) -> dict[str, Any]:
    body: dict[str, Any] = {
        "payment": payment_body(payment),
        "date": on,
        "lines": [{"product_id": product, "quantity": str(total // PRICE)}],
    }
    if customer is not None:
        body["customer_id"] = customer
    response = client.post("/sales", json=body)
    assert response.status_code == 201, response.text
    assert response.json()["total"] == total
    return dict(response.json())


def _sale(
    client: TestClient,
    product: int,
    customer: int | None,
    payment: str,
    total: int,
    on: str = NEWER,
) -> int:
    return int(_record(client, product, customer, payment, total, on)["id"])


def _pay(client: TestClient, customer: int, amount: int) -> None:
    response = client.post(
        f"/customers/{customer}/payments",
        json={"paid_on": "2026-09-20", "amount": amount, "payment_method_id": 1},
    )
    assert response.status_code == 201, response.text


def _detail(client: TestClient, sale: int) -> dict[str, Any]:
    response = client.get(f"/sales/{sale}")
    assert response.status_code == 200, response.text
    return dict(response.json())


def _account(client: TestClient, customer: int) -> dict[str, Any]:
    response = client.get(f"/customers/{customer}/account")
    assert response.status_code == 200, response.text
    account = response.json()
    return {"balance": account["balance"], "standing": account["standing"]}


def _account_after_voiding(client: TestClient, customer: int, sale: int) -> dict[str, Any]:
    deleted = client.delete(f"/sales/{sale}")
    assert deleted.status_code == 200, deleted.text
    return _account(client, customer)


def test_a_customer_who_ends_up_owing(client: TestClient) -> None:
    product, customer = _product(client), _customer(client)
    voided = _sale(client, product, customer, "owing", 3_000)
    _sale(client, product, customer, "owing", 1_000)

    effect = _detail(client, voided)["void_effect"]

    assert effect == {"on_the_spot": None, "balance_after": {"balance": 1_000, "standing": "owes"}}
    assert effect["balance_after"] == _account_after_voiding(client, customer, voided)


def test_a_customer_who_ends_up_at_zero_is_answered_zero_and_settled(client: TestClient) -> None:
    product, customer = _product(client), _customer(client)
    voided = _sale(client, product, customer, "owing", 3_000)
    _sale(client, product, customer, "owing", 1_000)
    _pay(client, customer, 1_000)
    assert _account(client, customer) == {"balance": 3_000, "standing": "owes"}

    effect = _detail(client, voided)["void_effect"]

    assert effect["balance_after"] == {"balance": 0, "standing": "settled"}
    assert effect["balance_after"] == _account_after_voiding(client, customer, voided)


def test_a_later_payment_that_had_covered_the_sale_is_left_as_a_credit(
    client: TestClient,
) -> None:
    product, customer = _product(client), _customer(client)
    voided = _sale(client, product, customer, "owing", 3_000, on=OLDER)
    _sale(client, product, customer, "owing", 1_000)
    _pay(client, customer, 3_500)

    effect = _detail(client, voided)["void_effect"]

    assert effect["balance_after"] == {"balance": -2_500, "standing": "credit"}
    assert effect["balance_after"] == _account_after_voiding(client, customer, voided)


def test_a_sale_paid_in_full_on_the_spot_leaves_the_balance_as_it_is(client: TestClient) -> None:
    product, customer = _product(client), _customer(client)
    voided = _sale(client, product, customer, "cash", 3_000)
    _sale(client, product, customer, "owing", 1_000)
    before = _account(client, customer)

    effect = _detail(client, voided)["void_effect"]

    assert effect == {
        "on_the_spot": {"amount": 3_000, "method": "Cash"},
        "balance_after": {"balance": 1_000, "standing": "owes"},
    }
    assert effect["balance_after"] == before
    assert effect["balance_after"] == _account_after_voiding(client, customer, voided)


def _lower_on_the_spot_amount(engine: Engine, sale: int, stored: int) -> None:
    """No route records a Sale paid partly on the spot yet: the stored amount is lowered."""
    with engine.begin() as connection:
        updated = connection.execute(
            text("UPDATE payment SET amount = :amount WHERE sale_id = :sale_id"),
            {"amount": stored, "sale_id": sale},
        )
        assert updated.rowcount == 1


def test_a_partial_on_the_spot_payment_answers_what_was_paid_not_the_total(
    client: TestClient, engine: Engine, money_scale: int
) -> None:
    product, customer = _product(client), _customer(client)
    voided = _sale(client, product, customer, "cash", 3_000)
    _lower_on_the_spot_amount(engine, voided, 400 * 10**money_scale)
    _sale(client, product, customer, "owing", 2_000)
    _pay(client, customer, 500)

    detail = _detail(client, voided)

    assert detail["paid"] == 900
    assert detail["void_effect"] == {
        "on_the_spot": {"amount": 400, "method": "Cash"},
        "balance_after": {"balance": 1_500, "standing": "owes"},
    }
    after = _account_after_voiding(client, customer, voided)
    assert detail["void_effect"]["balance_after"] == after


def test_a_sale_left_owing_reports_no_later_payment_as_on_the_spot(client: TestClient) -> None:
    product, customer = _product(client), _customer(client)
    voided = _sale(client, product, customer, "owing", 3_000)
    _pay(client, customer, 3_000)
    assert _detail(client, voided)["payment_state"] == "paid"

    effect = _detail(client, voided)["void_effect"]

    assert effect == {
        "on_the_spot": None,
        "balance_after": {"balance": -3_000, "standing": "credit"},
    }


def test_a_sale_without_a_customer_announces_its_payment_and_no_balance(
    client: TestClient,
) -> None:
    voided = _sale(client, _product(client), None, "transfer", 3_000)

    effect = _detail(client, voided)["void_effect"]

    assert effect == {
        "on_the_spot": {"amount": 3_000, "method": "Transfer"},
        "balance_after": None,
    }


class _OwedSpy:
    """The real `SqlOwingSales`, reporting one more sale as owed, and keeping the
    `without_sale` it answered."""

    def __init__(self, real: SqlOwingSales, sale: int, seen: list[BalanceAfter | None]) -> None:
        self._real = real
        self._sale = sale
        self._seen = seen

    def still_owing(self, customer_ids: Collection[int]) -> frozenset[int]:
        return self._real.still_owing(customer_ids)

    def owed_of(self, customer_ids: Collection[int]) -> Mapping[int, int]:
        return self._real.owed_of(customer_ids)

    def settlement_of(
        self, customer_id: int, without_sale_id: int | None = None
    ) -> CustomerSettlement:
        real = self._real.settlement_of(customer_id, without_sale_id)
        self._seen.append(real.without_sale)
        return replace(real, still_owed={**real.still_owed, self._sale: 50})


def test_irreconcilable_payment_facts_give_neither_figure(client: TestClient, app: FastAPI) -> None:
    product, customer = _product(client), _customer(client)
    sale = _sale(client, product, customer, "cash", 3_000)
    _sale(client, product, customer, "owing", 1_000)
    seen: list[BalanceAfter | None] = []

    def factory(session: Session, business_id: int) -> OwingSales:
        return _OwedSpy(SqlOwingSales(session, business_id), sale, seen)

    app.state.owing_sales = factory

    detail = _detail(client, sale)

    assert seen == [BalanceAfter(1_000, "owes")]
    assert detail["payment_state"] is None
    assert detail["void_effect"] == {"on_the_spot": None, "balance_after": None}


def test_the_sales_list_and_the_write_answers_carry_no_void_effect(client: TestClient) -> None:
    product, customer = _product(client), _customer(client)
    recorded = _record(client, product, None, "cash", 1_000)
    assigned = client.put(f"/sales/{recorded['id']}/customer", json={"customer_id": customer})
    assert assigned.status_code == 200, assigned.text
    listed = client.get("/sales").json()

    assert [row["id"] for row in listed] == [recorded["id"]]
    for answer in (recorded, assigned.json(), *listed):
        assert "void_effect" not in answer

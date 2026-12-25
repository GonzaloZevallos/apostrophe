"""`SqlOwingSales.settlement_of(customer, sale_id)` answers the Balance and standing the
Customer has with that Sale out of the ledger (ADR-0012). The reference is what
`SqlBalances` answers once the Sale is really deleted.
"""

from __future__ import annotations

from fastapi.testclient import TestClient
from sqlalchemy import text
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session

from app.customers.adapters.tables import CustomerRow
from app.payments.adapters.settlements import SqlBalances, SqlOwingSales
from app.sales.application.ports import BalanceAfter, CustomerSettlement
from tests.payment_body import payment_body
from tests.statement_log import captured_statements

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


def _customer(client: TestClient, name: str = "Juana") -> int:
    response = client.post("/customers", json={"name": name})
    assert response.status_code == 201, response.text
    return int(response.json()["id"])


def _sale(
    client: TestClient, product: int, customer: int, payment: str, total: int, on: str = NEWER
) -> int:
    response = client.post(
        "/sales",
        json={
            "customer_id": customer,
            "payment": payment_body(payment),
            "date": on,
            "lines": [{"product_id": product, "quantity": str(total // PRICE)}],
        },
    )
    assert response.status_code == 201, response.text
    assert response.json()["total"] == total
    return int(response.json()["id"])


def _pay(client: TestClient, customer: int, amount: int) -> None:
    response = client.post(
        f"/customers/{customer}/payments",
        json={"paid_on": "2026-09-20", "amount": amount, "payment_method_id": 1},
    )
    assert response.status_code == 201, response.text


def _lower_on_the_spot_amount(engine: Engine, sale: int, stored: int) -> None:
    """No route records a Sale paid partly on the spot yet: the stored amount is lowered."""
    with engine.begin() as connection:
        updated = connection.execute(
            text("UPDATE payment SET amount = :amount WHERE sale_id = :sale_id"),
            {"amount": stored, "sale_id": sale},
        )
        assert updated.rowcount == 1


def _business_of(engine: Engine, customer: int) -> int:
    with Session(engine) as session:
        row = session.get(CustomerRow, customer)
        assert row is not None
        return row.business_id


def _settlement(engine: Engine, customer: int, without: int | None = None) -> CustomerSettlement:
    business = _business_of(engine, customer)
    with Session(engine) as session:
        return SqlOwingSales(session, business).settlement_of(customer, without)


def _after_deleting(client: TestClient, engine: Engine, customer: int, sale: int) -> BalanceAfter:
    deleted = client.delete(f"/sales/{sale}")
    assert deleted.status_code == 200, deleted.text
    business = _business_of(engine, customer)
    with Session(engine) as session:
        balance = SqlBalances(session, business).for_customers([customer])[customer]
    return BalanceAfter(balance.balance, balance.standing)


def test_without_the_sale_the_customer_still_owes(client: TestClient, engine: Engine) -> None:
    product = _product(client)
    customer = _customer(client)
    removed = _sale(client, product, customer, "owing", 3_000)
    _sale(client, product, customer, "owing", 1_000)

    without = _settlement(engine, customer, removed).without_sale

    assert without == BalanceAfter(1_000, "owes")
    assert without == _after_deleting(client, engine, customer, removed)


def test_without_the_sale_the_customer_is_settled_at_zero(
    client: TestClient, engine: Engine
) -> None:
    product = _product(client)
    customer = _customer(client)
    removed = _sale(client, product, customer, "owing", 3_000)
    _sale(client, product, customer, "owing", 1_000)
    _pay(client, customer, 1_000)

    without = _settlement(engine, customer, removed).without_sale

    assert without == BalanceAfter(0, "settled")
    assert without == _after_deleting(client, engine, customer, removed)


def test_a_later_payment_that_had_covered_the_removed_sale_becomes_a_credit(
    client: TestClient, engine: Engine
) -> None:
    product = _product(client)
    customer = _customer(client)
    removed = _sale(client, product, customer, "owing", 3_000, on=OLDER)
    _sale(client, product, customer, "owing", 1_000)
    _pay(client, customer, 3_500)

    without = _settlement(engine, customer, removed).without_sale

    assert without == BalanceAfter(-2_500, "credit")
    assert without == _after_deleting(client, engine, customer, removed)


def test_a_sale_paid_in_full_on_the_spot_is_answered_and_changes_nothing(
    client: TestClient, engine: Engine
) -> None:
    product = _product(client)
    customer = _customer(client)
    removed = _sale(client, product, customer, "cash", 3_000)
    _sale(client, product, customer, "owing", 1_000)

    settlement = _settlement(engine, customer, removed)

    assert removed not in settlement.still_owed
    assert settlement.balance == 1_000
    assert settlement.without_sale == BalanceAfter(1_000, "owes")
    assert settlement.without_sale == _after_deleting(client, engine, customer, removed)


def test_a_sale_paid_partly_on_the_spot_takes_its_payment_with_it(
    client: TestClient, engine: Engine, money_scale: int
) -> None:
    product = _product(client)
    customer = _customer(client)
    removed = _sale(client, product, customer, "cash", 3_000)
    _lower_on_the_spot_amount(engine, removed, 400 * 10**money_scale)
    _sale(client, product, customer, "owing", 2_000)
    _pay(client, customer, 500)

    settlement = _settlement(engine, customer, removed)

    assert settlement.balance == 4_100
    assert settlement.without_sale == BalanceAfter(1_500, "owes")
    assert settlement.without_sale == _after_deleting(client, engine, customer, removed)


def test_without_the_argument_there_is_no_balance_without_a_sale(
    client: TestClient, engine: Engine
) -> None:
    product = _product(client)
    customer = _customer(client)
    _sale(client, product, customer, "owing", 1_000)

    assert _settlement(engine, customer).without_sale is None


def test_a_sale_of_another_customer_is_not_in_the_ledger(
    client: TestClient, engine: Engine
) -> None:
    product = _product(client)
    customer = _customer(client, "Juana")
    _sale(client, product, customer, "owing", 1_000)
    theirs = _sale(client, product, _customer(client, "Marta"), "owing", 3_000)
    assert client.get(f"/sales/{theirs}").status_code == 200

    assert _settlement(engine, customer, theirs).without_sale is None


def test_a_customer_with_no_ledger_gets_no_balance_without_a_sale(
    client: TestClient, engine: Engine
) -> None:
    product = _product(client)
    nobody = _customer(client, "Juana")
    theirs = _sale(client, product, _customer(client, "Marta"), "owing", 3_000)
    assert client.get(f"/sales/{theirs}").status_code == 200

    settlement = _settlement(engine, nobody, theirs)

    assert (settlement.balance, settlement.without_sale) == (0, None)


def test_a_sale_of_another_business_is_not_in_the_ledger(
    client: TestClient, other_client: TestClient, engine: Engine
) -> None:
    customer = _customer(client)
    _sale(client, _product(client), customer, "owing", 1_000)
    theirs = _sale(other_client, _product(other_client), _customer(other_client), "owing", 3_000)
    assert other_client.get(f"/sales/{theirs}").status_code == 200

    assert _settlement(engine, customer, theirs).without_sale is None


def test_the_balance_and_still_owed_are_the_same_with_and_without_the_argument(
    client: TestClient, engine: Engine
) -> None:
    product = _product(client)
    customer = _customer(client)
    removed = _sale(client, product, customer, "owing", 3_000, on=OLDER)
    kept = _sale(client, product, customer, "owing", 1_000)
    _pay(client, customer, 3_500)

    plain = _settlement(engine, customer)
    asked = _settlement(engine, customer, removed)

    assert (asked.balance, dict(asked.still_owed)) == (plain.balance, dict(plain.still_owed))
    assert (asked.balance, dict(asked.still_owed)) == (500, {removed: 0, kept: 500})


def test_the_balance_without_a_sale_costs_no_extra_statement(
    client: TestClient, engine: Engine
) -> None:
    product = _product(client)
    customer = _customer(client)
    removed = _sale(client, product, customer, "owing", 3_000)
    business = _business_of(engine, customer)

    with Session(engine) as session, captured_statements(engine) as plain:
        SqlOwingSales(session, business).settlement_of(customer)
    with Session(engine) as session, captured_statements(engine) as asked:
        settlement = SqlOwingSales(session, business).settlement_of(customer, removed)

    assert settlement.without_sale is not None
    assert plain
    assert len(asked) == len(plain)

"""Nothing one business records is reachable from another (docs/adr/0004).

Business A records one of everything through the API. Business B then calls every
gated route: a route that names a record must answer 404 for A's records, and a route
that lists must show none of them. Afterwards A still reads every record unchanged.

A capability adds two things here in the diff that adds its routes:

- a seeder in `SEEDERS`: records its things in the business of the client it gets, with
  `MARKER` in every name, and returns the path parameters that name them;
- in `BODIES`, a valid body for each of its gated routes that takes one.

A route with a path parameter no seeder names, or with a body and no example, fails.

Every list route (`LISTS`) is also read right after seeding, before B's call: a route
with no `GET` by id (expense categories have none) could otherwise still be reached and
rewritten through a by-id route that answers 404 only after it wrote. Comparing A's
list bodies before and after B's call catches that even when no single-record read
would.
"""

from base64 import b64encode
from collections.abc import Callable, Iterator, Mapping
from dataclasses import replace
from datetime import date, timedelta
from pathlib import Path
from typing import Any

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import delete as sa_delete
from sqlalchemy import select, text
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session

from app.accounts.adapters.tables import BusinessRow
from app.accounts.application import manage_business
from app.accounts.application.ports import Accounts
from app.customer_types.adapters.sql_customer_type_prices import SqlCustomerTypePrices
from app.customer_types.adapters.tables import CustomerTypePriceRow, CustomerTypeRow
from app.expenses.adapters.sql_expense_categories import SqlExpenseCategories
from app.expenses.adapters.tables import ExpenseCategoryRow
from app.expenses.application import manage_categories
from app.expenses.domain.category import CategoryNotFound
from app.main import create_app
from app.onboarding.adapters.sql_first_runs import SqlFirstRuns
from app.onboarding.adapters.sql_onboardings import SqlOnboardings
from app.onboarding.adapters.tables import OnboardingRow
from app.onboarding.domain.onboarding import Onboarding
from app.payments.adapters import router as payments_router_module
from app.payments.adapters.sql_payments import SqlPayments
from app.payments.adapters.tables import PaymentRow
from app.products.adapters.tables import ProductRow
from app.results.domain.periods import periods as compute_periods
from app.settings import Settings
from app.shared.calendar import Month
from app.shared.language import ENGLISH, Language
from app.shared.transaction import Transaction
from tests.conftest import (
    NOW,
    SETTINGS,
    TEST_HASHER,
    TODAY,
    MovableClock,
    open_business,
    reason_id,
    signed_in,
)
from tests.fakes.archive import archive_by_hand
from tests.fakes.telegram import FakeTelegram
from tests.payment_body import payment_body
from tests.product_photo.conftest import picture, store

MARKER = "zz-isolation-marker"


# The day `seed_sales` records its Sales, and the `on` the suggestions route is swept with.
SEEDED_ON = TODAY.isoformat()


def seed_varieties(client: TestClient) -> dict[str, int]:
    variety = client.post("/api/products", json={"name": f"{MARKER} variety"}).json()
    entry = client.post(
        f"/api/products/{variety['id']}/prices",
        json={"effective_from": "2026-01-01", "list_price": 11_000},
    ).json()
    # A costed Purchase: the cost the product detail shows is read only inside the business
    # that recorded it (`test_a_purchase_never_feeds_another_business_s_cost`).
    purchase = client.post(
        "/stock/entries",
        json={
            "product_id": variety["id"],
            "origin": "purchase",
            "quantity": "30",
            "total_cost": 10_000,
        },
    )
    assert purchase.status_code == 201, purchase.text
    # `product_id` fills the `{product_id}` path parameter of the sweep's routes; `variety_id`
    # is the key the tests below read back.
    return {"variety_id": variety["id"], "product_id": variety["id"], "entry_id": entry["id"]}


def seed_customers(client: TestClient) -> dict[str, int]:
    customer = client.post(
        "/customers",
        json={"name": f"{MARKER} customer", "phone": "11 2345-6789", "phone_country": "AR"},
    ).json()
    # A customer with no phone (ADR-0021) is isolated the same way; it carries no id
    # a gated route needs, so it is checked only through the list comparison.
    client.post("/customers", json={"name": f"{MARKER} no-phone customer"})
    return {"customer_id": customer["id"]}


def seed_expenses(client: TestClient) -> dict[str, int]:
    category = client.post("/expense-categories", json={"name": f"{MARKER} category"})
    assert category.status_code == 201, category.text
    category_id = category.json()["id"]
    method_id = client.get("/api/payment-methods").json()[0]["id"]
    expense = client.post(
        "/expenses",
        json={
            "spent_on": "2026-10-02",
            "category_id": category_id,
            "amount": 1_000,
            "detail": f"{MARKER} detail",
            "payment_method_id": method_id,
        },
    )
    assert expense.status_code == 201, expense.text
    return {"category_id": category_id, "expense_id": expense.json()["id"]}


def seed_customer_types(client: TestClient) -> dict[str, int]:
    created = client.post("/api/customer-types", json={"name": f"{MARKER} customer type"})
    assert created.status_code == 201, created.text
    return {"type_id": created.json()["id"]}


def seed_sales(client: TestClient) -> dict[str, int]:
    variety = client.post("/api/products", json={"name": f"{MARKER} sales variety"}).json()
    client.post(
        f"/api/products/{variety['id']}/prices",
        json={"effective_from": "2026-01-01", "list_price": 11_000},
    )
    customer = client.post(
        "/customers",
        json={"name": f"{MARKER} sales customer", "phone": "11 5555-5555", "phone_country": "AR"},
    ).json()
    without_customer = client.post(
        "/sales",
        json={
            "payment": payment_body("cash", client),
            "note": MARKER,
            "lines": [{"product_id": variety["id"], "quantity": "10"}],
        },
    ).json()
    client.post(
        "/sales",
        json={
            "payment": {"kind": "owing"},
            "customer_id": customer["id"],
            "lines": [{"product_id": variety["id"], "quantity": "10"}],
        },
    )
    # A Sale paid on the spot, to the seeded customer, so the suggestions read has all
    # three ids to hold: the customer, the variety and the method (never a marker string:
    # the read answers ids only).
    method = payment_body("cash", client)
    assert method is not None
    paid = client.post(
        "/sales",
        json={
            "payment": method,
            "date": SEEDED_ON,
            "customer_id": customer["id"],
            "lines": [{"product_id": variety["id"], "quantity": "1"}],
        },
    )
    assert paid.status_code == 201, paid.text
    return {
        "sale_id": without_customer["id"],
        "suggested_customer_id": customer["id"],
        "suggested_product_id": variety["id"],
        "suggested_method_id": method["payment_method_id"],
    }


def seed_catalog(client: TestClient) -> dict[str, int]:
    variety = client.post("/api/products", json={"name": f"{MARKER} catalog variety"}).json()
    price = client.post(
        f"/api/products/{variety['id']}/prices",
        json={"effective_from": "2026-01-01", "list_price": 11_000},
    )
    assert price.status_code == 201, price.text
    entry = client.post(
        "/stock/entries",
        json={
            "product_id": variety["id"],
            "origin": "opening_stock",
            "quantity": "50",
        },
    )
    assert entry.status_code == 201, entry.text
    attributes = client.put(
        f"/catalog/products/{variety['id']}",
        json={"shown": True, "emoji": None, "indica_share": None, "aroma": MARKER},
    )
    assert attributes.status_code == 200, attributes.text
    header_footer = client.put("/catalog/header-footer", json={"header": MARKER, "footer": MARKER})
    assert header_footer.status_code == 200, header_footer.text
    return {"variety_id": variety["id"]}


def seed_stock(client: TestClient) -> dict[str, int]:
    variety = client.post("/api/products", json={"name": f"{MARKER} stock variety"}).json()
    entry = client.post(
        "/stock/entries",
        json={
            "product_id": variety["id"],
            "origin": "opening_stock",
            "quantity": "50",
            "note": MARKER,
        },
    )
    assert entry.status_code == 201, entry.text
    withdrawal = client.post(
        "/stock/withdrawals",
        json={
            "reason_id": reason_id(client, "Marketing"),
            "note": MARKER,
            "lines": [{"product_id": variety["id"], "quantity": "5"}],
        },
    )
    assert withdrawal.status_code == 201, withdrawal.text
    return {"stock_entry_id": entry.json()["id"], "withdrawal_id": withdrawal.json()["id"]}


def seed_withdrawal_reasons(client: TestClient) -> dict[str, int]:
    reason = client.post("/api/withdrawal-reasons", json={"name": f"{MARKER} reason"})
    assert reason.status_code == 201, reason.text
    return {"reason_id": reason.json()["id"]}


def seed_payment_methods(client: TestClient) -> dict[str, int]:
    """An offered method and an archived one, both named with `MARKER`."""
    offered = client.post("/api/payment-methods", json={"name": f"{MARKER} offered method"})
    assert offered.status_code == 201, offered.text
    archived = client.post("/api/payment-methods", json={"name": f"{MARKER} archived method"})
    assert archived.status_code == 201, archived.text
    done = client.post(f"/api/payment-methods/{archived.json()['id']}/archive")
    assert done.status_code == 204, done.text
    return {"method_id": offered.json()["id"], "archived_method_id": archived.json()["id"]}


def seed_pinned_catalog(client: TestClient) -> dict[str, int]:
    tested = client.post(
        "/pinned-catalog/test",
        json={
            "token": f"{MARKER}:bot-token",
            "own_chat": f"{MARKER} own chat",
            "channel_chat": f"{MARKER} channel",
        },
    )
    assert tested.status_code == 200, tested.text
    published = client.post("/pinned-catalog/publish")
    assert published.status_code == 200, published.text
    return {}


def seed_payments(client: TestClient) -> dict[str, int]:
    variety = client.post("/api/products", json={"name": f"{MARKER} payments variety"}).json()
    client.post(
        f"/api/products/{variety['id']}/prices",
        json={"effective_from": "2026-01-01", "list_price": 11_000},
    )
    customer = client.post(
        "/customers",
        json={
            "name": f"{MARKER} payments customer",
            "phone": "11 4444-3333",
            "phone_country": "AR",
        },
    ).json()
    customer_id = customer["id"]
    client.post(
        "/sales",
        json={
            "payment": {"kind": "owing"},
            "customer_id": customer_id,
            "lines": [{"product_id": variety["id"], "quantity": "10"}],
        },
    )
    payment = client.post(
        f"/customers/{customer_id}/payments",
        json={"paid_on": "2026-09-20", "amount": 1_000, "payment_method_id": 1},
    )
    assert payment.status_code == 201, payment.text
    money_in_method = client.post(
        "/api/payment-methods", json={"name": f"{MARKER} money-in method"}
    )
    assert money_in_method.status_code == 201, money_in_method.text
    method_id = money_in_method.json()["id"]
    paid_today = client.post(
        f"/customers/{customer_id}/payments",
        json={"paid_on": TODAY.isoformat(), "amount": 1_000, "payment_method_id": method_id},
    )
    assert paid_today.status_code == 201, paid_today.text
    # A customer whose only Sale is older than the account read's six-month window:
    # every month 0 and no Average sale, still isolated like the others (GH-498 part 3).
    empty_month = client.post(
        "/customers",
        json={
            "name": f"{MARKER} empty-month customer",
            "phone": "11 4444-3334",
            "phone_country": "AR",
        },
    ).json()
    older_sale = client.post(
        "/sales",
        json={
            "payment": {"kind": "owing"},
            "customer_id": empty_month["id"],
            "date": "2026-03-01",
            "lines": [{"product_id": variety["id"], "quantity": "1"}],
        },
    )
    assert older_sale.status_code == 201, older_sale.text
    # A debtor with a phone and an unpaid Sale: the debtors read now carries the number.
    phone_debtor = client.post(
        "/customers",
        json={
            "name": f"{MARKER} phone debtor",
            "phone": "11 4444-3335",
            "phone_country": "AR",
        },
    ).json()
    phone_sale = client.post(
        "/sales",
        json={
            "payment": {"kind": "owing"},
            "customer_id": phone_debtor["id"],
            "lines": [{"product_id": variety["id"], "quantity": "1"}],
        },
    )
    assert phone_sale.status_code == 201, phone_sale.text
    return {
        "customer_id": customer_id,
        "empty_month_customer_id": empty_month["id"],
        "phone_debtor_customer_id": phone_debtor["id"],
        "payment_id": payment.json()["payment"]["id"],
        "money_in_method_id": method_id,
    }


def seed_pricing_settings(client: TestClient) -> dict[str, int]:
    saved = client.put(
        "/pricing-settings", json={"is_bulk_pricing": True, "is_vip_customers": True}
    )
    assert saved.status_code == 200, saved.text
    return {}


def seed_money_format(client: TestClient) -> dict[str, int]:
    saved = client.put("/api/money-format", json={"symbol": "US$", "decimals": 0})
    assert saved.status_code == 200, saved.text
    return {}


def seed_first_run(client: TestClient) -> dict[str, int]:
    # `/first-run` has no record to name and nothing a client can write but the dismissal,
    # which stamps only an imported business. Its rows are stamped by the import, so the
    # stamped case is `test_another_business_dismissing_the_import_notice_leaves_a_s_own`.
    answer = client.get("/first-run")
    assert answer.status_code == 200, answer.text
    return {}


SEEDERS: list[Callable[[TestClient], dict[str, int]]] = [
    seed_varieties,
    seed_customers,
    seed_customer_types,
    seed_expenses,
    seed_sales,
    seed_stock,
    seed_withdrawal_reasons,
    seed_payment_methods,
    seed_catalog,
    seed_pinned_catalog,
    seed_payments,
    seed_pricing_settings,
    seed_money_format,
    seed_first_run,
]

# A usable photo, so that another business's 404 comes from isolation and not from a bad image.
_PHOTO = picture("sweep")

BODIES: dict[tuple[str, str], dict[str, Any]] = {
    ("PUT", "/api/products/{product_id}/photo"): {
        "photo": b64encode(_PHOTO.photo).decode("ascii"),
        "thumbnail": b64encode(_PHOTO.thumbnail).decode("ascii"),
    },
    ("POST", "/api/products"): {"name": "Another variety"},
    ("PATCH", "/api/products/{product_id}"): {"name": "Renamed", "unit": "kilogram"},
    ("POST", "/api/products/{product_id}/prices"): {
        "effective_from": "2026-02-01",
        "list_price": 12_000,
    },
    # The assign body names a type id (invariant 9): in the sweep it is business A's
    # seeded type, which business B must not be able to reach through a customer.
    ("POST", "/customers"): {
        "name": "Another customer",
        "phone": "11 9876-5432",
        "phone_country": "AR",
        "customer_type_id": 1,
    },
    ("PATCH", "/customers/{customer_id}"): {"name": "Renamed", "customer_type_id": 1},
    # The name of A's seeded customer: asked by B, it must still list nobody of A's.
    ("POST", "/customers/same-name"): {"name": f"{MARKER} customer", "customer_id": None},
    ("POST", "/api/customer-types"): {"name": "Another customer type", "icon": "heart"},
    ("PATCH", "/api/customer-types/{type_id}"): {"name": "Renamed type"},
    ("POST", "/expense-categories"): {"name": "Another category"},
    ("PATCH", "/expense-categories/{category_id}"): {"name": "Renamed category"},
    ("POST", "/expenses"): {
        "spent_on": "2026-10-02",
        "category_id": 1,
        "amount": 500,
        "detail": "another expense",
        # Static, like `category_id`: it is not the isolation proof of the method (that is
        # `test_a_body_reference_to_a_missing_or_foreign_payment_method_is_refused_the_same_way`).
        "payment_method_id": 1,
    },
    ("PUT", "/expenses/{expense_id}"): {
        "spent_on": "2026-10-02",
        "category_id": 1,
        "amount": 999,
        "detail": "edited expense",
        "payment_method_id": 1,
    },
    ("PATCH", "/business"): {"name": "Renamed by B"},
    # `de` is selectable in this module (the `settings` fixture below), so the body really
    # changes the stored language of whichever business calls it.
    ("PUT", "/business/language"): {"language": "de"},
    ("POST", "/sales"): {
        "payment": {"kind": "owing"},
        "customer_id": 1,
        "lines": [{"product_id": 1, "quantity": "1"}],
        "save_key": "isolation-sweep-key",
    },
    ("PUT", "/sales/{sale_id}/customer"): {"customer_id": 1},
    ("POST", "/stock/entries"): {
        "product_id": 1,
        "origin": "opening_stock",
        "quantity": "10",
    },
    ("PUT", "/stock/entries/{stock_entry_id}"): {
        "product_id": 1,
        "origin": "opening_stock",
        "quantity": "20",
    },
    ("POST", "/stock/withdrawals"): {
        "reason_id": 1,
        "lines": [{"product_id": 1, "quantity": "1"}],
    },
    ("PUT", "/stock/withdrawals/{withdrawal_id}"): {
        "reason_id": 1,
        "lines": [{"product_id": 1, "quantity": "2"}],
    },
    ("PUT", "/stock/products/{product_id}/threshold"): {"quantity": "15"},
    ("POST", "/api/payment-methods"): {"name": "Another method"},
    ("PATCH", "/api/payment-methods/{method_id}"): {"name": "Another method name"},
    ("POST", "/api/payment-methods/{method_id}/move"): {"direction": "up"},
    ("POST", "/api/withdrawal-reasons"): {"name": "Another reason"},
    ("POST", "/api/withdrawal-reasons/{reason_id}/move"): {"direction": "up"},
    ("PATCH", "/api/withdrawal-reasons/{reason_id}"): {"name": "Another name"},
    ("PUT", "/catalog/products/{product_id}"): {
        "shown": True,
        "emoji": None,
        "indica_share": 50,
        "aroma": "another aroma",
        "description": "another description",
    },
    ("PUT", "/catalog/header-footer"): {
        "header": "another header",
        "footer": "another footer",
        "catalog_language": "spanish",
    },
    ("POST", "/pinned-catalog/test"): {
        "token": "999999:another-token",
        "own_chat": "another own chat",
        "channel_chat": None,
    },
    ("POST", "/pinned-catalog/own-chat-lookup"): {"token": None},
    ("POST", "/customers/{customer_id}/payments/preview"): {
        "paid_on": "2026-10-02",
        "amount": 100,
    },
    ("POST", "/customers/{customer_id}/payments"): {
        "paid_on": "2026-10-02",
        "amount": 100,
        "payment_method_id": 1,
    },
    ("POST", "/onboarding-progress/passes"): {"step": "header_footer", "as": "done"},
    ("PUT", "/pricing-settings"): {"is_bulk_pricing": False, "is_vip_customers": False},
    ("PUT", "/api/money-format"): {"symbol": "ZZ", "decimals": 0},
    # It names no record: the Business is only the report limit's key.
    ("POST", "/error-reports"): {
        "kind": "TypeError",
        "route": "/sales/:id",
        "release": "0123abc",
        "frames": [],
    },
    ("POST", "/auth/password"): {
        "current_password": "the wrong current password",
        "new_password": "a new password of some length",
    },
}

PUBLIC_PATHS = {"/health", "/auth/login", "/auth/logout"}


def _operations() -> list[tuple[str, str, bool]]:
    document = create_app(
        SETTINGS,
        clock=MovableClock(NOW),
        hasher=TEST_HASHER,
        telegram=FakeTelegram(),
        upkeep_ticker=False,
    ).openapi()
    return sorted(
        (method.upper(), path, "requestBody" in operation)
        for path, item in document["paths"].items()
        for method, operation in item.items()
        if path not in PUBLIC_PATHS
        and not path.startswith("/invitations/{token}")
        and not path.startswith("/reset-links/{token}")
    )


OPERATIONS = _operations()
BY_ID = [(m, p) for m, p, _ in OPERATIONS if "{" in p]
# The suggestions route has no answer without its `on`, so only its dated form is read.
LISTS = [p for m, p, _ in OPERATIONS if m == "GET" and "{" not in p and p != "/sales/suggestions"]
# The same route with a query that reads other rows: the archived varieties' stock.
LISTS.append("/stock?archived=true")
LISTS.append(f"/sales/suggestions?on={SEEDED_ON}")
# The search route finds rows by a query, so it is read with one that finds A's own.
LISTS.append(f"/search?q={MARKER}")
# A non-GET route with no `{` in its path never names a record: the business it acts on
# can only come from the session. B calling one must never move anything A can see
# through `LISTS` (a `GET /business` with no path parameter is itself one of `LISTS`,
# which is how a route like `PATCH /business` gets checked at all).
SINGLETON_WRITES = [(m, p) for m, p, _ in OPERATIONS if m != "GET" and "{" not in p]


@pytest.fixture
def settings() -> Settings:
    """`de` selectable, so `PUT /business/language`'s body changes something."""
    return replace(
        SETTINGS,
        selectable_languages=(ENGLISH, Language("de")),
        locales_dir=Path(__file__).resolve().parent / "fixtures" / "locales",
    )


@pytest.fixture
def business_a(app: FastAPI, engine: Engine, clock: MovableClock) -> Iterator[TestClient]:
    with TestClient(app) as client:
        token = open_business(client, engine, clock, f"{MARKER} business", f"{MARKER}@a.com")
        yield signed_in(client, token)


@pytest.fixture
def business_b(
    app: FastAPI,
    engine: Engine,
    clock: MovableClock,
    money_scale: int,
    business_a: TestClient,
) -> Iterator[TestClient]:
    """B is opened at the other scale, so one installation holds a scale-0 and a scale-2
    business whichever A is. The opening wiring is one per app, so B's empty `money_format`
    row (no amount exists in it yet) is set to the other scale right after it is opened."""
    other_scale = 2 - money_scale
    with TestClient(app) as client:
        token = open_business(client, engine, clock, "B", "b@b.com")
        with engine.begin() as connection:
            connection.execute(
                text("UPDATE money_format SET scale = :scale WHERE business_id = 2"),
                {"scale": other_scale},
            )
        assert _scales(engine) == [money_scale, other_scale]
        yield signed_in(client, token)


def _scales(engine: Engine) -> list[int]:
    """The `money_format.scale` of each business, in the order they were opened."""
    with engine.connect() as connection:
        rows = connection.execute(text("SELECT scale FROM money_format ORDER BY business_id"))
        return [int(row[0]) for row in rows]


@pytest.fixture
def seeded(business_a: TestClient, engine: Engine) -> dict[str, int]:
    names: dict[str, int] = {}
    for seed in SEEDERS:
        names |= seed(business_a)
    seed_customer_type_price(engine, names)
    return names


def seed_customer_type_price(engine: Engine, names: dict[str, int]) -> None:
    """A's type price for A's seeded type and variety, tied to A's seeded Price entry. No
    route writes one yet, so it goes through the repository; every route of the sweep then
    runs with a `customer_type_price` row of A in the database."""
    with Session(engine) as session:
        owner = session.get(CustomerTypeRow, names["type_id"])
        assert owner is not None
        SqlCustomerTypePrices(session, owner.business_id).add(
            names["type_id"],
            names["variety_id"],
            date(2026, 1, 1),
            9_000,
            names["entry_id"],
        )
        session.commit()


@pytest.fixture
def addresses(seeded: dict[str, int], engine: Engine) -> Mapping[str, int | str]:
    """The seeded names plus the `version` of a real photo of A's seeded Product, stored once
    every seeder has run. It goes through the repository, which needs no request."""
    with Session(engine) as session:
        business_id = session.get_one(ProductRow, seeded["product_id"]).business_id
    version = store(engine, seeded["product_id"], picture("isolation"), business_id)
    return {**seeded, "version": version}


def _concrete(path: str, names: Mapping[str, int | str]) -> str:
    for name, value in names.items():
        path = path.replace(f"{{{name}}}", str(value))
    assert "{" not in path, f"no seeder names the parameters of {path}"
    return path


def test_every_route_that_takes_a_body_has_an_example() -> None:
    missing = [(m, p) for m, p, has_body in OPERATIONS if has_body and (m, p) not in BODIES]

    assert missing == []


def test_there_are_routes_that_name_a_record() -> None:
    assert len(BY_ID) > 0 and len(LISTS) > 0


def test_a_search_for_the_marker_returns_the_business_s_own_customer_and_product(
    business_a: TestClient, seeded: dict[str, int]
) -> None:
    found = business_a.get(f"/search?q={MARKER}").json()

    assert any(MARKER in hit["name"] for hit in found["customers"])
    assert any(MARKER in hit["name"] for hit in found["products"])


def _lists_snapshot(business_a: TestClient) -> dict[str, Any]:
    return {list_path: business_a.get(list_path).json() for list_path in LISTS}


def _assert_a_lists_unchanged(business_a: TestClient, before: dict[str, Any]) -> None:
    for list_path in LISTS:
        assert business_a.get(list_path).json() == before[list_path]


def _assert_another_business_cannot_reach_a_record(
    business_a: TestClient,
    business_b: TestClient,
    addresses: Mapping[str, int | str],
    method: str,
    path: str,
) -> None:
    """The sweep's own check, factored out so the proof below can run this exact
    comparison against a deliberately broken route, instead of a copy of it."""
    before = _lists_snapshot(business_a)

    response = business_b.request(
        method, _concrete(path, addresses), json=BODIES.get((method, path))
    )

    assert response.status_code == 404, response.text
    for read in [p for m, p in BY_ID if m == "GET"]:
        assert business_a.get(_concrete(read, addresses)).status_code == 200
    _assert_a_lists_unchanged(business_a, before)


def _assert_a_business_s_write_touches_only_its_own_business(
    business_a: TestClient, business_b: TestClient, method: str, path: str
) -> None:
    """A singleton write (no `{` in its path) can only act on the caller's own
    business, taken from the session (CODING_STANDARDS §9). Whatever B does, every
    list A can see — `GET /business` among them — must read the same before and
    after."""
    before = _lists_snapshot(business_a)

    response = business_b.request(method, path, json=BODIES.get((method, path)))

    assert response.status_code < 500, response.text
    _assert_a_lists_unchanged(business_a, before)


@pytest.mark.parametrize(("method", "path"), BY_ID, ids=[f"{m} {p}" for m, p in BY_ID])
def test_another_business_cannot_reach_a_record(
    business_a: TestClient,
    business_b: TestClient,
    addresses: Mapping[str, int | str],
    method: str,
    path: str,
) -> None:
    _assert_another_business_cannot_reach_a_record(business_a, business_b, addresses, method, path)


@pytest.fixture
def seeded_b(business_a: TestClient) -> dict[str, int]:
    """Business A's own variety and customer, named without `MARKER`: the valid
    reference `REFERENCES`-style checks send last, so `MARKER` never has to appear in
    a body that `test_another_business_lists_none_of_its_records` would then see."""
    variety = business_a.post("/api/products", json={"name": "Referenced variety"}).json()
    business_a.post(
        f"/api/products/{variety['id']}/prices",
        json={"effective_from": "2026-01-01", "list_price": 11_000},
    )
    customer = business_a.post(
        "/customers",
        json={"name": "Referenced customer", "phone": "11 1111-2222", "phone_country": "AR"},
    ).json()
    return {"variety_id": variety["id"], "customer_id": customer["id"]}


def _sale_body(*, variety_id: int, customer_id: int) -> dict[str, Any]:
    return {
        "payment": {"kind": "owing"},
        "customer_id": customer_id,
        "lines": [{"product_id": variety_id, "quantity": "1"}],
    }


def test_a_body_reference_to_a_missing_or_foreign_variety_is_refused_the_same_way(
    business_a: TestClient, business_b: TestClient, seeded_b: dict[str, int]
) -> None:
    foreign_variety = seeded_b["variety_id"]
    customer_id = business_b.post(
        "/customers", json={"name": "B customer", "phone": "11 3333-4444", "phone_country": "AR"}
    ).json()["id"]

    missing = business_b.post(
        "/sales", json=_sale_body(variety_id=999_999, customer_id=customer_id)
    )
    other_business = business_b.post(
        "/sales", json=_sale_body(variety_id=foreign_variety, customer_id=customer_id)
    )

    assert missing.status_code == 404, missing.text
    assert other_business.status_code == 404, other_business.text
    assert missing.json() == other_business.json()

    own_variety = business_b.post("/api/products", json={"name": "B variety"}).json()
    business_b.post(
        f"/api/products/{own_variety['id']}/prices",
        json={"effective_from": "2026-01-01", "list_price": 5_000},
    )
    valid = business_b.post(
        "/sales", json=_sale_body(variety_id=own_variety["id"], customer_id=customer_id)
    )
    assert valid.status_code == 201, valid.text


def test_a_body_reference_to_a_missing_or_foreign_payment_method_is_refused_the_same_way(
    business_a: TestClient, business_b: TestClient, seeded_b: dict[str, int]
) -> None:
    foreign_method = business_a.get("/api/payment-methods").json()[0]["id"]
    category = next(c for c in business_b.get("/expense-categories").json() if c["name"] == "Other")

    def record(method_id: int) -> Any:
        return business_b.post(
            "/expenses",
            json={
                "spent_on": "2026-10-02",
                "category_id": category["id"],
                "amount": 500,
                "detail": "B expense",
                "payment_method_id": method_id,
            },
        )

    missing = record(999_999)
    other_business = record(foreign_method)

    assert missing.status_code == 404, missing.text
    assert other_business.status_code == 404, other_business.text
    assert missing.json()["code"] == "payment_method.unavailable"
    assert missing.content == other_business.content

    own_method = business_b.get("/api/payment-methods").json()[0]["id"]
    valid = record(own_method)
    assert valid.status_code == 201, valid.text


def test_a_purchase_never_feeds_another_business_s_cost(
    business_a: TestClient, business_b: TestClient, seeded_b: dict[str, int]
) -> None:
    purchase = business_a.post(
        "/stock/entries",
        json={
            "product_id": seeded_b["variety_id"],
            "origin": "purchase",
            "quantity": "30",
            "total_cost": 10_000,
        },
    )
    assert purchase.status_code == 201, purchase.text
    own = business_b.post("/api/products", json={"name": "B cost variety"}).json()
    business_b.post(
        f"/api/products/{own['id']}/prices",
        json={"effective_from": "2026-01-01", "list_price": 11_000},
    )

    mine = business_a.get(f"/api/products/{seeded_b['variety_id']}")
    theirs = business_b.get(f"/api/products/{own['id']}")
    foreign = business_b.get(f"/api/products/{seeded_b['variety_id']}")

    assert mine.json()["cost"]["amount"] == 333
    assert theirs.json()["cost"] == {"amount": None, "margins": []}
    assert foreign.status_code == 404, foreign.text


def test_a_withdrawal_naming_a_missing_or_foreign_variety_is_refused_the_same_way(
    business_a: TestClient, business_b: TestClient, seeded_b: dict[str, int]
) -> None:
    def body(variety_id: int) -> dict[str, Any]:
        return {
            "reason_id": reason_id(business_b, "Marketing"),
            "lines": [{"product_id": variety_id, "quantity": "1"}],
        }

    own_variety = business_b.post("/api/products", json={"name": "B withdrawal variety"}).json()
    own = business_b.post("/stock/withdrawals", json=body(own_variety["id"]))
    assert own.status_code == 201, own.text
    path = f"/stock/withdrawals/{own.json()['id']}"

    sends: list[Callable[[int], Any]] = [
        lambda variety_id: business_b.post("/stock/withdrawals", json=body(variety_id)),
        lambda variety_id: business_b.put(path, json=body(variety_id)),
    ]
    for send in sends:
        missing = send(999_999)
        other_business = send(seeded_b["variety_id"])

        assert missing.status_code == 404, missing.text
        assert other_business.status_code == 404, other_business.text
        assert missing.json() == other_business.json()

    assert business_b.get(f"/stock/products/{seeded_b['variety_id']}/movements").status_code == 404


def test_a_withdrawal_naming_a_missing_or_foreign_reason_is_refused_the_same_way(
    business_a: TestClient, business_b: TestClient, seeded_b: dict[str, int]
) -> None:
    foreign_reason = reason_id(business_a, "Marketing")
    own_variety = business_b.post("/api/products", json={"name": "B reason variety"}).json()

    def body(reason: int) -> dict[str, Any]:
        return {
            "reason_id": reason,
            "lines": [{"product_id": own_variety["id"], "quantity": "1"}],
        }

    own = business_b.post("/stock/withdrawals", json=body(reason_id(business_b, "Marketing")))
    assert own.status_code == 201, own.text
    path = f"/stock/withdrawals/{own.json()['id']}"

    sends: list[Callable[[int], Any]] = [
        lambda reason: business_b.post("/stock/withdrawals", json=body(reason)),
        lambda reason: business_b.put(path, json=body(reason)),
    ]
    for send in sends:
        missing = send(999_999)
        other_business = send(foreign_reason)

        assert missing.status_code == 404, missing.text
        assert other_business.status_code == 404, other_business.text
        assert missing.json() == other_business.json()
        assert missing.json()["code"] == "stock.withdrawal_reason_not_found"
    assert business_b.get(path).json() == own.json()


def test_a_body_reference_to_a_missing_or_foreign_customer_is_refused_the_same_way(
    business_a: TestClient, business_b: TestClient, seeded_b: dict[str, int]
) -> None:
    variety = business_b.post("/api/products", json={"name": "B variety 2"}).json()
    business_b.post(
        f"/api/products/{variety['id']}/prices",
        json={"effective_from": "2026-01-01", "list_price": 5_000},
    )
    foreign_customer = seeded_b["customer_id"]

    missing = business_b.post(
        "/sales", json=_sale_body(variety_id=variety["id"], customer_id=999_999)
    )
    other_business = business_b.post(
        "/sales", json=_sale_body(variety_id=variety["id"], customer_id=foreign_customer)
    )

    assert missing.status_code == 404, missing.text
    assert other_business.status_code == 404, other_business.text
    assert missing.json() == other_business.json()

    own_customer = business_b.post(
        "/customers", json={"name": "B customer 2", "phone": "11 7777-8888", "phone_country": "AR"}
    ).json()
    valid = business_b.post(
        "/sales", json=_sale_body(variety_id=variety["id"], customer_id=own_customer["id"])
    )
    assert valid.status_code == 201, valid.text


def test_the_same_name_read_never_reaches_another_business_s_customers(
    business_a: TestClient, business_b: TestClient, seeded_b: dict[str, int]
) -> None:
    def ask(client: TestClient, customer_id: int | None) -> Any:
        return client.post(
            "/customers/same-name",
            json={"name": "Referenced customer", "customer_id": customer_id},
        )

    assert [c["id"] for c in ask(business_a, None).json()] == [seeded_b["customer_id"]]
    assert ask(business_b, None).json() == []
    missing = ask(business_b, 999_999)
    other_business = ask(business_b, seeded_b["customer_id"])
    assert missing.status_code == 404, missing.text
    assert other_business.status_code == 404, other_business.text
    assert missing.json() == other_business.json()


def test_assigning_a_customer_from_another_business_is_refused_the_same_way_as_missing(
    business_a: TestClient, business_b: TestClient, seeded_b: dict[str, int]
) -> None:
    variety = business_b.post("/api/products", json={"name": "B variety 3"}).json()
    business_b.post(
        f"/api/products/{variety['id']}/prices",
        json={"effective_from": "2026-01-01", "list_price": 5_000},
    )
    sale_id = business_b.post(
        "/sales",
        json={
            "payment": payment_body("cash", business_b),
            "lines": [{"product_id": variety["id"], "quantity": "1"}],
        },
    ).json()["id"]
    foreign_customer = seeded_b["customer_id"]

    missing = business_b.put(f"/sales/{sale_id}/customer", json={"customer_id": 999_999})
    other_business = business_b.put(
        f"/sales/{sale_id}/customer", json={"customer_id": foreign_customer}
    )

    assert missing.status_code == 404, missing.text
    assert other_business.status_code == 404, other_business.text
    assert missing.json() == other_business.json()

    own_customer = business_b.post(
        "/customers", json={"name": "B customer 3", "phone": "11 6666-5555", "phone_country": "AR"}
    ).json()
    valid = business_b.put(f"/sales/{sale_id}/customer", json={"customer_id": own_customer["id"]})
    assert valid.status_code == 200, valid.text


def test_assigning_a_customer_type_from_another_business_is_refused_the_same_way_as_missing(
    business_a: TestClient, business_b: TestClient, seeded: dict[str, int]
) -> None:
    foreign_type = seeded["type_id"]
    own_customer = business_b.post(
        "/customers", json={"name": "B customer 4", "phone": "11 5555-4444", "phone_country": "AR"}
    ).json()
    url = f"/customers/{own_customer['id']}"

    created = {
        which: business_b.post("/customers", json={"name": "B new", "customer_type_id": t})
        for which, t in (("missing", 999_999), ("foreign", foreign_type))
    }
    edited = {
        which: business_b.patch(url, json={"customer_type_id": t})
        for which, t in (("missing", 999_999), ("foreign", foreign_type))
    }

    for pair in (created, edited):
        assert pair["missing"].status_code == 404, pair["missing"].text
        assert pair["foreign"].status_code == 404, pair["foreign"].text
        assert pair["missing"].json() == pair["foreign"].json()
    assert [c["name"] for c in business_b.get("/customers").json()] == ["B customer 4"]
    assert business_a.get("/api/customer-types").json()[0]["id"] == foreign_type


def test_another_business_reads_none_of_the_archived_stock_rows(
    business_a: TestClient, business_b: TestClient, engine: Engine
) -> None:
    variety = business_a.post("/api/products", json={"name": "Archived here"}).json()
    archive_by_hand(engine, variety["id"])
    assert [r["product_id"] for r in business_a.get("/stock?archived=true").json()["products"]] == [
        variety["id"]
    ]

    assert business_b.get("/stock?archived=true").json()["products"] == []


def test_another_business_gets_the_empty_suggestions_and_never_a_ids(
    business_a: TestClient, business_b: TestClient, seeded: dict[str, int]
) -> None:
    path = f"/sales/suggestions?on={SEEDED_ON}"

    # Other seeders record Sales too, so A's answer holds these ids among others.
    answer = business_a.get(path).json()
    assert seeded["suggested_customer_id"] in answer["recent_customer_ids"]
    assert seeded["suggested_product_id"] in answer["most_sold_product_ids"]
    assert answer["last_payment_method_id"] == seeded["suggested_method_id"]
    assert business_b.get(path).json() == {
        "recent_customer_ids": [],
        "most_sold_product_ids": [],
        "last_payment_method_id": None,
    }


@pytest.mark.parametrize("path", LISTS)
def test_another_business_lists_none_of_its_records(
    business_b: TestClient, seeded: dict[str, int], path: str
) -> None:
    response = business_b.get(path)

    assert response.status_code == 200
    assert MARKER not in response.text


def test_another_business_lists_none_of_the_reasons_seeded_in_the_first(
    business_a: TestClient, business_b: TestClient, seeded: dict[str, int]
) -> None:
    mine = [reason["name"] for reason in business_a.get("/api/withdrawal-reasons").json()]
    theirs = [reason["name"] for reason in business_b.get("/api/withdrawal-reasons").json()]

    assert f"{MARKER} reason" in mine
    assert theirs == ["Marketing", "Own use"]


@pytest.mark.parametrize(
    ("method", "path", "body"),
    [
        ("PATCH", "/api/payment-methods/{archived_method_id}", {"name": "Taken over"}),
        ("POST", "/api/payment-methods/{archived_method_id}/move", {"direction": "up"}),
        ("POST", "/api/payment-methods/{archived_method_id}/restore", None),
        ("DELETE", "/api/payment-methods/{archived_method_id}", None),
    ],
)
def test_another_business_cannot_reach_an_archived_payment_method(
    business_a: TestClient,
    business_b: TestClient,
    seeded: dict[str, int],
    method: str,
    path: str,
    body: dict[str, Any] | None,
) -> None:
    before = _lists_snapshot(business_a)

    response = business_b.request(method, _concrete(path, seeded), json=body)

    assert response.status_code == 404, response.text
    _assert_a_lists_unchanged(business_a, before)
    archived = [m["name"] for m in business_a.get("/api/payment-methods/archived").json()]
    assert archived == [f"{MARKER} archived method"]


def test_another_business_lists_none_of_the_payment_methods_seeded_in_the_first(
    business_a: TestClient, business_b: TestClient, seeded: dict[str, int]
) -> None:
    mine = [method["name"] for method in business_a.get("/api/payment-methods").json()]
    theirs = [method["name"] for method in business_b.get("/api/payment-methods").json()]

    assert f"{MARKER} offered method" in mine
    assert theirs == ["Cash", "Transfer"]
    assert business_b.get("/api/payment-methods/archived").json() == []


def test_business_a_sees_its_own_catalog_seed(
    business_a: TestClient, seeded: dict[str, int]
) -> None:
    """The negative check above (`MARKER not in response.text`) only proves something
    if the seed actually qualifies for business A's own catalog: a seed that silently
    failed to show, price or stock its variety would pass that check too, over empty
    data. This is the positive half: business A must see `MARKER` in its own `text`,
    `header` and a variety name."""
    catalog = business_a.get("/catalog").json()

    assert catalog["header"] == MARKER
    assert catalog["text"] is not None and MARKER in catalog["text"]
    assert any(variety["name"] == f"{MARKER} catalog variety" for variety in catalog["products"])
    assert any(
        variety["name"] == f"{MARKER} catalog variety" and variety["state"] == "in"
        for variety in catalog["products"]
    )


def test_another_business_reads_the_pinned_catalog_as_its_own_empty_state(
    business_a: TestClient, business_b: TestClient, seeded: dict[str, int]
) -> None:
    """A's saved token and channel never reach B: B's `publish_blocked_by` is the
    empty state's own value, while A's is `None`."""
    own = business_a.get("/pinned-catalog").json()
    other = business_b.get("/pinned-catalog")

    assert own["publish_blocked_by"] is None
    assert MARKER not in other.text
    assert other.json()["publish_blocked_by"] == "not_tested"


def test_another_business_cannot_look_up_with_the_saved_token_of_a_business(
    business_a: TestClient,
    business_b: TestClient,
    seeded: dict[str, int],
    telegram: FakeTelegram,
) -> None:
    """The lookup with no typed token takes the saved one of the caller's own business
    only: A has a saved token and a chat that wrote to its bot, and B, with none, is
    told so and never reaches A's chat or token."""
    telegram.set_private_chats(f"{MARKER}:bot-token", ["424242424"])
    own = business_a.post("/pinned-catalog/own-chat-lookup", json={"token": None})

    other = business_b.post("/pinned-catalog/own-chat-lookup", json={"token": None})

    assert own.status_code == 200, own.text
    assert own.json() == {"own_chat": "424242424"}
    assert other.status_code == 422
    assert other.json()["code"] == "pinned_catalog.token_required"
    assert "424242424" not in other.text
    assert MARKER not in other.text


def test_another_business_cannot_send_a_test_with_the_saved_settings_of_a_business(
    business_a: TestClient,
    business_b: TestClient,
    seeded: dict[str, int],
    telegram: FakeTelegram,
) -> None:
    """The saved-test send takes the token and the chat of the caller's own business
    only: B, with none, reaches Telegram with nothing of A's."""
    telegram.calls.clear()

    other = business_b.post("/pinned-catalog/test/saved", json={})

    assert other.status_code == 422, other.text
    assert other.json()["code"] == "pinned_catalog.token_required"
    assert telegram.calls == []
    assert MARKER not in other.text
    own = business_a.post("/pinned-catalog/test/saved", json={})
    assert own.status_code == 204, own.text
    assert [call[:3] for call in telegram.calls] == [
        ("send", f"{MARKER}:bot-token", f"{MARKER} own chat")
    ]


def test_the_list_check_catches_a_write_that_a_bare_404_check_would_miss(
    business_a: TestClient,
    business_b: TestClient,
    addresses: Mapping[str, int | str],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Proven negative (CODING_STANDARDS §5): before trusting the before/after list
    comparison in `_assert_another_business_cannot_reach_a_record`, it must be seen to
    fail on the shape of bug it exists for — a by-id route that writes to another
    business's record with no business filter, and then answers 404 regardless of what
    it found (Tech Lead, round-3 Q4). This calls the sweep's own check, not a copy of
    it: deleting the list-comparison lines from that helper would turn this test red,
    because the broken route below still answers 404, so the earlier assertions in the
    helper would no longer catch it."""

    def unfiltered_row(self: SqlExpenseCategories, category_id: int) -> ExpenseCategoryRow | None:
        return self._session.get(ExpenseCategoryRow, category_id)

    def removes_with_no_filter_then_always_answers_not_found(
        categories: SqlExpenseCategories, transaction: Transaction, category_id: int
    ) -> None:
        categories.remove(category_id)
        transaction.commit()
        raise CategoryNotFound(category_id)

    monkeypatch.setattr(SqlExpenseCategories, "_row", unfiltered_row)
    monkeypatch.setattr(
        manage_categories,
        "remove_category",
        removes_with_no_filter_then_always_answers_not_found,
    )

    with pytest.raises(AssertionError):
        _assert_another_business_cannot_reach_a_record(
            business_a,
            business_b,
            addresses,
            "DELETE",
            "/expense-categories/{category_id}",
        )


@pytest.mark.parametrize(
    ("method", "path"), SINGLETON_WRITES, ids=[f"{m} {p}" for m, p in SINGLETON_WRITES]
)
def test_a_singleton_write_from_b_never_touches_a(
    business_a: TestClient,
    business_b: TestClient,
    seeded: dict[str, int],
    method: str,
    path: str,
) -> None:
    _assert_a_business_s_write_touches_only_its_own_business(business_a, business_b, method, path)


def test_the_singleton_check_catches_a_write_that_always_touches_business_1(
    business_a: TestClient,
    business_b: TestClient,
    seeded: dict[str, int],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Proven negative (CODING_STANDARDS §5), modelled on the proof above for
    `_assert_another_business_cannot_reach_a_record`: a singleton route (no `{` in its
    path, so a record id cannot anchor the check) that ignores the session and always
    renames business 1 — `business_a`'s, since it opens first — must fail the
    singleton check when B calls it."""

    original_rename_business = manage_business.rename_business

    def renames_business_one_no_matter_who_asks(
        accounts: Accounts, transaction: Transaction, business_id: int, raw_name: str
    ) -> manage_business.BusinessProfile:
        return original_rename_business(accounts, transaction, 1, raw_name)

    monkeypatch.setattr(manage_business, "rename_business", renames_business_one_no_matter_who_asks)

    with pytest.raises(AssertionError):
        _assert_a_business_s_write_touches_only_its_own_business(
            business_a, business_b, "PATCH", "/business"
        )


def test_another_business_reads_debtors_as_zero_while_a_has_debt(
    business_a: TestClient, business_b: TestClient, seeded: dict[str, int]
) -> None:
    a_debtors = business_a.get("/payments/debtors").json()
    assert a_debtors["total_owed"] > 0
    assert a_debtors["sales_owing_count"] > 0
    assert a_debtors["debtors"] != []

    b_debtors = business_b.get("/payments/debtors").json()
    assert b_debtors == {
        "total_owed": 0,
        "sales_owing_count": 0,
        "debtors": [],
        "customer_count": 0,
        "debtor_count": 0,
        "buckets": {"this_week": 0, "days_8_30": 0, "over_30": 0},
    }


def _owes_one_sale(client: TestClient, *, name: str, on: str, quantity: str) -> dict[str, Any]:
    """A business's own priced variety, customer and one owing Sale: its number is 1 in
    whichever business, so two businesses collide on it."""
    variety = client.post("/api/products", json={"name": f"{name} variety"}).json()
    client.post(
        f"/api/products/{variety['id']}/prices",
        json={"effective_from": "2026-01-01", "list_price": 1_000},
    )
    customer = client.post(
        "/customers", json={"name": name, "phone": "11 3000-0000", "phone_country": "AR"}
    ).json()
    sale = client.post(
        "/sales",
        json={
            "payment": {"kind": "owing"},
            "customer_id": customer["id"],
            "date": on,
            "lines": [{"product_id": variety["id"], "quantity": quantity}],
        },
    )
    assert sale.status_code == 201, sale.text
    return {"customer": customer["id"], "number": sale.json()["number"]}


def test_each_business_reads_only_its_own_still_owing_lines_when_sale_numbers_collide(
    business_a: TestClient, business_b: TestClient
) -> None:
    a = _owes_one_sale(business_a, name="Ana", on="2026-09-10", quantity="3")
    b = _owes_one_sale(business_b, name="Beto", on="2026-09-14", quantity="5")
    assert a["number"] == b["number"], "both businesses start numbering at 1"

    a_debtors = business_a.get("/payments/debtors?with_lines=true").json()["debtors"]
    b_debtors = business_b.get("/payments/debtors?with_lines=true").json()["debtors"]

    assert [(row["customer"]["id"], row["still_owing"]) for row in a_debtors] == [
        (a["customer"], [{"sale_number": a["number"], "date": "2026-09-10", "remaining": 3_000}])
    ]
    assert [(row["customer"]["id"], row["still_owing"]) for row in b_debtors] == [
        (b["customer"], [{"sale_number": b["number"], "date": "2026-09-14", "remaining": 5_000}])
    ]


def test_another_business_sees_none_of_a_debtor_a_credit_or_a_customer_without_sales(
    business_a: TestClient, business_b: TestClient, seeded: dict[str, int]
) -> None:
    """A holds a debtor (seeded), a customer with no sales (seeded) and, added here, a
    Credit; B's counts and age groups stay at zero while A's own include all three."""
    variety_id = seeded["suggested_product_id"]
    before = business_a.get("/payments/debtors").json()
    credit = business_a.post(
        "/customers",
        json={"name": f"{MARKER} credit customer", "phone": "11 7777-7777", "phone_country": "AR"},
    ).json()["id"]
    sales = [
        business_a.post(
            "/sales",
            json={
                "payment": {"kind": "owing"},
                "customer_id": credit,
                "lines": [{"product_id": variety_id, "quantity": quantity}],
            },
        )
        for quantity in ("1", "2")
    ]
    kept, removed = (sale.json() for sale in sales)
    paid = business_a.post(
        f"/customers/{credit}/payments",
        json={
            "paid_on": SEEDED_ON,
            "amount": kept["total"] + removed["total"],
            "payment_method_id": 1,
        },
    )
    assert paid.status_code == 201, paid.text
    assert business_a.delete(f"/sales/{removed['id']}").status_code == 200
    assert business_a.get(f"/customers/{credit}/account").json()["standing"] == "credit"

    a_debtors = business_a.get("/payments/debtors").json()
    assert a_debtors["debtor_count"] == before["debtor_count"] >= 1
    assert a_debtors["customer_count"] == before["customer_count"] + 1
    assert a_debtors["total_owed"] == before["total_owed"]
    assert sum(a_debtors["buckets"].values()) == a_debtors["total_owed"] > 0

    b_debtors = business_b.get("/payments/debtors").json()
    assert b_debtors["customer_count"] == 0
    assert b_debtors["debtor_count"] == 0
    assert b_debtors["buckets"] == {"this_week": 0, "days_8_30": 0, "over_30": 0}
    assert b_debtors["debtors"] == []


def test_the_panel_money_in_shows_no_payment_method_of_another_business(
    business_a: TestClient,
    business_b: TestClient,
    seeded: dict[str, int],
) -> None:
    assert seeded["money_in_method_id"] > 0
    owner_money_in = business_a.get("/panel").json()["today"]["money_in"]
    other = business_b.get("/panel")

    by_name = {m["name"]: m for m in owner_money_in["methods"]}
    assert by_name[f"{MARKER} money-in method"]["amount"] == 1_000
    assert by_name[f"{MARKER} money-in method"]["payment_method_id"] == seeded["money_in_method_id"]
    assert owner_money_in["total"] == sum(m["amount"] for m in owner_money_in["methods"])
    assert other.status_code == 200, other.text
    assert other.json()["today"]["money_in"] == {"total": 0, "methods": []}
    assert MARKER not in other.text


def test_a_business_last_7_days_never_sees_another_business_first_record(
    business_a: TestClient, business_b: TestClient, clock: MovableClock
) -> None:
    """A's only record is today's; B's oldest is a Stock entry 3 days ago. A's series
    stays `null` (B's older record must not make it non-null), and B's null days start
    at B's own First record, not at A's."""
    today = clock().date()

    def stock_a_variety(client: TestClient, stocked_on: date, name: str) -> int:
        variety = client.post("/api/products", json={"name": name}).json()
        priced = client.post(
            f"/api/products/{variety['id']}/prices",
            json={"effective_from": "2020-01-01", "list_price": 1_000},
        )
        assert priced.status_code == 201, priced.text
        entry = client.post(
            "/stock/entries",
            json={
                "product_id": variety["id"],
                "origin": "opening_stock",
                "quantity": "10",
                "date": stocked_on.isoformat(),
            },
        )
        assert entry.status_code == 201, entry.text
        return int(variety["id"])

    a_variety = stock_a_variety(business_a, today, f"{MARKER} series variety")
    sold = business_a.post(
        "/sales",
        json={
            "date": today.isoformat(),
            "payment": {"kind": "paid", "payment_method_id": 1},
            "lines": [{"product_id": a_variety, "quantity": "1"}],
        },
    )
    assert sold.status_code == 201, sold.text
    stock_a_variety(business_b, today - timedelta(days=3), "B series variety")

    a_series = business_a.get("/panel").json()["today"]["last_7_days"]
    b_series = business_b.get("/panel").json()["today"]["last_7_days"]

    assert a_series is None
    assert b_series == [
        {"day": (today - timedelta(days=n)).isoformat(), "sales": None if n > 3 else 0}
        for n in range(6, -1, -1)
    ]


def test_another_business_reads_the_panel_as_zero_while_a_has_every_figure(
    business_a: TestClient, business_b: TestClient, clock: MovableClock
) -> None:
    """The panel route joins the isolation sweep (plan invariant, subtask brief): A
    seeds a sale with a gift line, a sale left owing, a later payment, an expense, a
    purchase and a negative adjustment, all dated today; B's panel must equal a
    freshly opened business's. The adjustment proves the combined stock read stays
    filtered by business: without the `business_id` filter it would draw from A's
    lot and B would show a shortfall too."""
    today = clock().date().isoformat()
    variety = business_a.post("/api/products", json={"name": f"{MARKER} panel variety"}).json()
    business_a.post(
        f"/api/products/{variety['id']}/prices",
        json={"effective_from": "2026-01-01", "list_price": 10_000},
    )
    customer = business_a.post(
        "/customers",
        json={"name": f"{MARKER} panel customer", "phone": "11 7777-8888", "phone_country": "AR"},
    ).json()
    gifted = business_a.post(
        "/sales",
        json={
            "date": today,
            "payment": {"kind": "paid", "payment_method_id": 1},
            "lines": [{"product_id": variety["id"], "quantity": "3", "gift": True}],
        },
    )
    assert gifted.status_code == 201, gifted.text
    owing = business_a.post(
        "/sales",
        json={
            "date": today,
            "customer_id": customer["id"],
            "payment": {"kind": "owing"},
            "lines": [{"product_id": variety["id"], "quantity": "2"}],
        },
    )
    assert owing.status_code == 201, owing.text
    payment = business_a.post(
        f"/customers/{customer['id']}/payments",
        json={"paid_on": today, "amount": 1_000, "payment_method_id": 1},
    )
    assert payment.status_code == 201, payment.text
    category = business_a.post(
        "/expense-categories", json={"name": f"{MARKER} panel category"}
    ).json()
    expense = business_a.post(
        "/expenses",
        json={
            "spent_on": today,
            "category_id": category["id"],
            "amount": 500,
            "detail": f"{MARKER} panel expense",
        },
    )
    assert expense.status_code == 201, expense.text
    purchase = business_a.post(
        "/stock/entries",
        json={
            "product_id": variety["id"],
            "origin": "purchase",
            "quantity": "50",
            "total_cost": 2_000,
            "date": today,
        },
    )
    assert purchase.status_code == 201, purchase.text
    adjustment = business_a.post(
        "/stock/entries",
        json={
            "product_id": variety["id"],
            "origin": "adjustment",
            "quantity": "-5",
            "date": today,
        },
    )
    assert adjustment.status_code == 201, adjustment.text

    a_panel = business_a.get("/panel").json()
    today_figures = a_panel["periods"]["today"]
    assert today_figures["sales"] > 0
    assert today_figures["expenses"] > 0
    assert today_figures["purchases"] > 0
    assert today_figures["shortfall"] is not None
    assert today_figures["shortfall"]["amount"] > 0
    assert a_panel["debts"]["total_owed"] > 0
    assert a_panel["stock"] != []

    b_panel = business_b.get("/panel").json()

    def _fresh(start: str, end: str, gifts: dict[str, Any]) -> dict[str, Any]:
        return {
            "start": start,
            "end": end,
            "sales": 0,
            "sales_count": 0,
            "average_sale": None,
            "quantity_sold_by_unit": [],
            "cost_of_goods": 0,
            "pending_cost": False,
            "shortfall": None,
            "withdrawals": [],
            "expenses": 0,
            "purchases": 0,
            "profit": 0,
            "profit_pending": False,
            "cash": 0,
            **gifts,
        }

    no_gifts = {"gift_cost": {"amount": 0, "any_pending": False, "all_pending": False}}
    bounds = compute_periods(TODAY)
    assert b_panel["periods"]["today"] == _fresh(today, today, {})
    assert b_panel["periods"]["week"] == _fresh(
        bounds.week.start.isoformat(), bounds.week.end.isoformat(), no_gifts
    )
    assert b_panel["periods"]["month"] == _fresh(
        bounds.month.start.isoformat(), bounds.month.end.isoformat(), no_gifts
    )
    assert b_panel["debts"] == {
        "total_owed": 0,
        "sales_owing_count": 0,
        "oldest": None,
        "teaser": [],
    }
    assert b_panel["stock"] == []
    assert b_panel["product_units"] == []
    assert b_panel["today"]["last_7_days"] is None
    assert b_panel["today"]["owed"] == {
        "total_owed": 0,
        "debtor_count": 0,
        "sales_owing_count": 0,
        "debtors": [],
    }

    # B now has its own debtor with its own phone: A's phone and debtor name still never
    # reach B's panel, and each Business's today.owed holds its own stored phone.
    b_variety = business_b.post("/api/products", json={"name": "B panel variety"}).json()
    business_b.post(
        f"/api/products/{b_variety['id']}/prices",
        json={"effective_from": "2026-01-01", "list_price": 10_000},
    )
    b_customer = business_b.post(
        "/customers",
        json={"name": "B panel customer", "phone": "11 3333-4444", "phone_country": "AR"},
    ).json()
    b_owing = business_b.post(
        "/sales",
        json={
            "date": today,
            "customer_id": b_customer["id"],
            "payment": {"kind": "owing"},
            "lines": [{"product_id": b_variety["id"], "quantity": "1"}],
        },
    )
    assert b_owing.status_code == 201, b_owing.text
    assert b_customer["phone"] is not None
    assert customer["phone"] is not None
    assert b_customer["phone"] != customer["phone"]

    b_response = business_b.get("/panel")
    assert b_response.status_code == 200, b_response.text
    assert customer["phone"] not in b_response.text
    assert customer["name"] not in b_response.text
    [a_row] = business_a.get("/panel").json()["today"]["owed"]["debtors"]
    [b_row] = b_response.json()["today"]["owed"]["debtors"]
    assert a_row["phone"] == customer["phone"]
    assert b_row["phone"] == b_customer["phone"]
    for client in (business_a, business_b):
        [teaser] = client.get("/panel").json()["debts"]["teaser"]
        [debtor] = client.get("/payments/debtors").json()["debtors"]
        assert "phone" not in teaser
        assert "phone" not in debtor
        assert debtor["customer"]["phone"] is not None


def test_another_business_reads_none_of_the_low_or_best_selling_products(
    business_a: TestClient, business_b: TestClient, engine: Engine, clock: MovableClock
) -> None:
    """A seeds a low Product, a hidden low one, an archived one sold this week and one
    sold with no entries: none of their ids or names reaches B's Today block, and B's
    month Profit is its own Month row."""
    today = clock().date().isoformat()
    ids = {}
    for key in ("low", "hidden", "archived", "negative"):
        variety = business_a.post("/api/products", json={"name": f"{MARKER} {key}"}).json()
        business_a.post(
            f"/api/products/{variety['id']}/prices",
            json={"effective_from": "2026-01-01", "list_price": 1_000},
        )
        ids[key] = variety["id"]
    for key in ("low", "hidden", "archived"):
        entry = business_a.post(
            "/stock/entries",
            json={"product_id": ids[key], "origin": "opening_stock", "quantity": "2"},
        )
        assert entry.status_code == 201, entry.text
    for key in ("low", "hidden"):
        threshold = business_a.put(f"/stock/products/{ids[key]}/threshold", json={"quantity": "10"})
        assert threshold.status_code == 200, threshold.text
    hidden = business_a.put(
        f"/catalog/products/{ids['hidden']}",
        json={"shown": False, "emoji": None, "indica_share": None, "aroma": None},
    )
    assert hidden.status_code == 200, hidden.text
    for key in ("archived", "negative"):
        sale = business_a.post(
            "/sales",
            json={
                "date": today,
                "payment": {"kind": "paid", "payment_method_id": 1},
                "lines": [{"product_id": ids[key], "quantity": "1"}],
            },
        )
        assert sale.status_code == 201, sale.text
    archive_by_hand(engine, ids["archived"])
    a_block = business_a.get("/panel").json()["today"]
    assert a_block["low_stock"]["count"] == 3
    assert [row["name"] for row in a_block["best_sellers"]] != []

    b_response = business_b.get("/panel")
    b_block = b_response.json()["today"]

    assert b_block["low_stock"] == {"count": 0, "rows": []}
    assert b_block["best_sellers"] == []
    assert b_block["month_profit"] == {"amount": 0, "pending_quantity_by_unit": []}
    assert MARKER not in b_response.text


def test_another_business_gets_404_deleting_an_on_the_spot_payment(
    business_a: TestClient, business_b: TestClient, engine: Engine, seeded: dict[str, int]
) -> None:
    """`seed_sales`'s own cash sale (`seeded["sale_id"]`) carries an on-the-spot
    payment: its id is read straight from the test engine (CODING_STANDARDS §5), the
    way a repository-level test already does for `business_id`), since no route
    answers a payment's own id for an on-the-spot sale."""
    with Session(engine) as session:
        on_the_spot = session.scalar(
            select(PaymentRow).where(PaymentRow.sale_id == seeded["sale_id"])
        )
    assert on_the_spot is not None

    response = business_b.delete(f"/payments/{on_the_spot.id}")

    assert response.status_code == 404, response.text
    assert business_a.get(f"/sales/{seeded['sale_id']}").status_code == 200


def test_the_delete_check_catches_a_payment_delete_that_ignores_business(
    business_a: TestClient,
    business_b: TestClient,
    addresses: Mapping[str, int | str],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Proven negative (CODING_STANDARDS §5), modelled on the expense-category proof
    above: a delete that finds a payment by id alone, ignoring the business, and
    always succeeds must make the sweep's own check fail when B deletes A's id —
    otherwise `SqlPayments.get` filtering on `business_id` would never be proven to
    matter."""

    def deletes_by_id_alone_and_always_succeeds(
        payments: SqlPayments, transaction: Transaction, payment_id: int
    ) -> None:
        payments._session.execute(sa_delete(PaymentRow).where(PaymentRow.id == payment_id))
        transaction.commit()

    monkeypatch.setattr(
        payments_router_module,
        "delete_payment_use_case",
        deletes_by_id_alone_and_always_succeeds,
    )

    with pytest.raises(AssertionError):
        _assert_another_business_cannot_reach_a_record(
            business_a, business_b, addresses, "DELETE", "/payments/{payment_id}"
        )


def test_another_business_s_analysis_is_exactly_the_empty_shape(
    business_a: TestClient, business_b: TestClient
) -> None:
    """`GET /analysis` has no path parameter, so it is only ever exercised as one of
    `LISTS` by the sweep above. This is the plan's own extra proof (ADR-0020,
    CODING_STANDARDS section 9): B, with no records of its own, must answer exactly
    the fixed empty shape — every field of it, not a sample — while A's answer
    carries real sales and the `MARKER` variety. Nothing of A's ever reaches B."""
    seed_sales(business_a)

    a_analysis = business_a.get("/analysis").json()
    b_analysis = business_b.get("/analysis").json()

    assert a_analysis["first_record"] is not None
    assert a_analysis["month"]["sales"] > 0
    assert a_analysis["month"]["average_sale"] is not None
    assert any(MARKER in variety["name"] for variety in a_analysis["month"]["products"])
    # The new period figures and What you have left carry A's own records only.
    assert a_analysis["month"]["quantity_sold_by_unit"] != []
    assert a_analysis["weeks"][0]["quantity_sold_by_unit"] != []
    assert a_analysis["weeks"][0]["average_sale"] is not None
    assert (
        a_analysis["months"][0]["quantity_sold_by_unit"]
        == a_analysis["month"]["quantity_sold_by_unit"]
    )
    assert [row["name"] for row in a_analysis["stock"]] == [f"{MARKER} sales variety"]
    assert MARKER not in str(b_analysis)

    current_month = str(Month.containing(TODAY))
    assert b_analysis == {
        "today": TODAY.isoformat(),
        "first_record": None,
        "month": {
            "month": current_month,
            "previous": None,
            "next": None,
            "sales": 0,
            "sales_without_shipping": 0,
            "quantity_sold_by_unit": [],
            "average_sale": None,
            "purchases": 0,
            "cash": 0,
            "average_margin": {"amount": 0, "percent": None, "pending_quantity_by_unit": []},
            "shortfall": None,
            "withdrawals": [],
            "products": [],
            "gift_cost": {"amount": 0, "pending_by_unit": [], "all_pending": False},
        },
        "weeks": [],
        "months": [],
        "weekdays": [
            {"weekday": weekday, "sales": 0, "count": 0, "best": False} for weekday in range(1, 8)
        ],
        "since_first_record": None,
        "month_expenses": {"categories": [], "total": 0, "purchases": 0},
        "since_first_record_expenses": {"categories": [], "total": 0, "purchases": 0},
        "stock": [],
        "product_units": [],
    }


def test_another_business_s_kilogram_product_never_reaches_a_s_units(
    business_a: TestClient, business_b: TestClient
) -> None:
    """Business B sells a Product measured in kilograms today; A, all in grams, never shows
    "kilogram" in `product_units` or in any `quantity_sold_by_unit` of `/panel` or `/analysis`."""
    today = TODAY.isoformat()
    for client, name, unit in (
        (business_a, f"{MARKER} gram product", "gram"),
        (business_b, "B kilogram product", "kilogram"),
    ):
        product = client.post("/api/products", json={"name": name}).json()
        if unit != "gram":
            patched = client.patch(
                f"/api/products/{product['id']}", json={"name": name, "unit": unit}
            )
            assert patched.status_code == 200, patched.text
        client.post(
            f"/api/products/{product['id']}/prices",
            json={"effective_from": "2026-01-01", "list_price": 10_000},
        )
        method_id = client.get("/api/payment-methods").json()[0]["id"]
        sold = client.post(
            "/sales",
            json={
                "date": today,
                "payment": {"kind": "paid", "payment_method_id": method_id},
                "lines": [{"product_id": product["id"], "quantity": "3", "gift": False}],
            },
        )
        assert sold.status_code == 201, sold.text

    b_panel = business_b.get("/panel").json()
    assert b_panel["product_units"] == ["kilogram"]
    assert b_panel["periods"]["today"]["quantity_sold_by_unit"] == [
        {"unit": "kilogram", "quantity": 3}
    ]
    for body in (business_a.get("/panel").json(), business_a.get("/analysis").json()):
        assert body["product_units"] == ["gram"]
        assert "kilogram" not in str(body)


def test_each_business_has_its_own_onboarding_row_and_reads_no_other(
    business_a: TestClient, business_b: TestClient, engine: Engine
) -> None:
    # Opening each business through its invitation seeded its row (docs/adr/0036).
    with Session(engine) as session:
        rows = session.scalars(select(OnboardingRow)).all()
        assert len(rows) == 2
        ids = {row.business_id for row in rows}
        assert len(ids) == 2
        a_id, b_id = sorted(ids)
        assert SqlOnboardings(session, a_id).get() == Onboarding.opened()
        assert SqlOnboardings(session, b_id).get() == Onboarding.opened()
        assert SqlOnboardings(session, max(ids) + 1).get() is None


def test_another_business_dismissing_the_import_notice_leaves_a_s_own(
    business_a: TestClient, business_b: TestClient, engine: Engine
) -> None:
    with Session(engine) as session:
        a_id = session.scalars(
            select(BusinessRow.id).where(BusinessRow.name.like(f"%{MARKER}%"))
        ).one()
        SqlFirstRuns(session, a_id).imported(NOW)
        session.commit()
    before = business_a.get("/first-run").json()
    assert before["import_notice"] is True

    dismissed = business_b.post("/first-run/import-notice/dismissal")

    assert dismissed.status_code == 204, dismissed.text
    assert business_a.get("/first-run").json() == before
    with Session(engine) as session:
        stored = SqlFirstRuns(session, a_id).get()
    assert stored is not None
    assert stored.import_notice_over_at is None
    assert business_b.get("/first-run").json()["import_notice"] is False


def test_another_business_has_no_priced_target_while_a_has_one(
    business_a: TestClient, business_b: TestClient
) -> None:
    variety = business_a.post("/api/products", json={"name": "Priced variety"}).json()
    business_a.post(
        f"/api/products/{variety['id']}/prices",
        json={"effective_from": "2026-01-01", "list_price": 11_000},
    )

    mine = business_a.get("/onboarding-progress").json()
    theirs = business_b.get("/onboarding-progress").json()

    assert mine["priced_target"] == {"id": variety["id"], "name": "Priced variety"}
    assert theirs["priced_target"] is None
    assert theirs["price_target"] is None


@pytest.mark.parametrize(
    ("method", "path"),
    [
        ("GET", "/api/products/{id}"),
        ("POST", "/api/products/{id}/archive"),
        ("POST", "/api/products/{id}/restore"),
        ("PATCH", "/api/products/{id}"),
        ("POST", "/api/products/{id}/prices"),
        ("DELETE", "/api/products/{id}"),
    ],
)
def test_another_business_cannot_reach_an_archived_variety(
    business_a: TestClient, business_b: TestClient, method: str, path: str
) -> None:
    variety = business_a.post("/api/products", json={"name": f"{MARKER} archived"}).json()
    business_a.post(f"/api/products/{variety['id']}/archive")
    body = {"name": "Renamed", "effective_from": "2026-02-01", "list_price": 12_000}

    response = business_b.request(method, path.format(id=variety["id"]), json=body)

    assert response.status_code == 404, response.text
    assert response.json()["code"] == "variety.not_found"
    b_archived = business_b.get("/api/products", params={"archived": "true"}).json()
    assert b_archived == []
    assert business_a.get(f"/api/products/{variety['id']}").json()["archived"] is True


@pytest.mark.parametrize("archived", [False, True])
def test_another_business_cannot_delete_a_variety_with_no_history(
    business_a: TestClient, business_b: TestClient, archived: bool
) -> None:
    variety = business_a.post("/api/products", json={"name": f"{MARKER} deletable"}).json()
    if archived:
        business_a.post(f"/api/products/{variety['id']}/archive")

    response = business_b.delete(f"/api/products/{variety['id']}")

    assert response.status_code == 404, response.text
    assert response.json()["code"] == "variety.not_found"
    assert business_a.get(f"/api/products/{variety['id']}").status_code == 200


def test_another_business_reads_none_of_the_archived_catalog_attributes(
    business_a: TestClient, business_b: TestClient, engine: Engine
) -> None:
    variety = business_a.post("/api/products", json={"name": "Archived catalog here"}).json()
    attributes = business_a.put(
        f"/catalog/products/{variety['id']}",
        json={"shown": False, "emoji": None, "indica_share": 40, "aroma": MARKER},
    )
    assert attributes.status_code == 200, attributes.text
    archive_by_hand(engine, variety["id"])
    assert [r["product_id"] for r in business_a.get("/catalog/archived").json()] == [variety["id"]]

    assert business_b.get("/catalog/archived").json() == []


def test_each_business_reads_only_its_own_product_description(
    business_a: TestClient, business_b: TestClient, engine: Engine
) -> None:
    """Each Business saves its own through the route and reads only that one back."""
    owners = [(business_a, f"Ours {MARKER}"), (business_b, "Theirs")]
    ids = []
    for business, description in owners:
        variety = business.post("/api/products", json={"name": "Described"}).json()
        saved = business.put(
            f"/catalog/products/{variety['id']}",
            json={
                "shown": True,
                "emoji": None,
                "indica_share": None,
                "aroma": None,
                "description": description,
            },
        )
        assert saved.status_code == 200, saved.text
        ids.append(variety["id"])

    for business, description in owners:
        listed = business.get("/catalog").json()["products"]
        assert [r["description"] for r in listed] == [description]

    for variety_id in ids:
        archive_by_hand(engine, variety_id)

    for business, description in owners:
        archived = business.get("/catalog/archived").json()
        assert [r["description"] for r in archived] == [description]


def test_b_cannot_change_the_description_of_as_product(
    business_a: TestClient, business_b: TestClient
) -> None:
    variety = business_a.post("/api/products", json={"name": "Described"}).json()
    body = {"shown": True, "emoji": None, "indica_share": None, "aroma": None}
    saved = business_a.put(
        f"/catalog/products/{variety['id']}", json=body | {"description": f"Ours {MARKER}"}
    )
    assert saved.status_code == 200, saved.text

    for description in ("Theirs", None):
        refused = business_b.put(
            f"/catalog/products/{variety['id']}", json=body | {"description": description}
        )
        assert refused.status_code == 404, refused.text
        assert refused.json()["code"] == "catalog.variety_not_found"

    (row,) = business_a.get("/catalog").json()["products"]
    assert row["description"] == f"Ours {MARKER}"


def _priced_variety(client: TestClient) -> int:
    variety = client.post("/api/products", json={"name": "Lavanda"}).json()
    client.post(
        f"/api/products/{variety['id']}/prices",
        json={"effective_from": "2026-01-01", "list_price": 10_000},
    )
    return int(variety["id"])


def _sell_one(client: TestClient, variety_id: int) -> dict[str, Any]:
    response = client.post(
        "/sales",
        json={
            "payment": payment_body("cash", client),
            "lines": [{"product_id": variety_id, "quantity": "1"}],
        },
    )
    assert response.status_code == 201, response.text
    return dict(response.json())


def test_two_businesses_both_start_at_sale_number_1_and_neither_learns_the_other_s_count(
    business_a: TestClient, business_b: TestClient
) -> None:
    variety_a = _priced_variety(business_a)
    sales_a = [_sell_one(business_a, variety_a) for _ in range(3)]
    sale_b = _sell_one(business_b, _priced_variety(business_b))

    # B's sale has the fourth global id and is still B's first sale.
    assert sale_b["id"] == 4
    assert sale_b["number"] == 1
    detail_b = business_b.get(f"/sales/{sale_b['id']}").json()
    assert detail_b["number"] == 1
    assert detail_b["bill"]["number"] == 1
    assert business_a.get(f"/sales/{sales_a[-1]['id']}").json()["number"] == 3

    # The bill carries no sale id: its fields are closed and the number is not the id.
    assert not {"id", "sale_id"} & detail_b["bill"].keys()
    assert detail_b["bill"]["number"] != sale_b["id"]

    # B's list holds B's one sale; A's holds A's three. Neither carries the other's.
    assert [row["number"] for row in business_b.get("/sales").json()] == [1]
    assert sorted(row["number"] for row in business_a.get("/sales").json()) == [1, 2, 3]

    # B asking for A's sale learns nothing: not found, and no number anywhere in the body.
    refused = business_b.get(f"/sales/{sales_a[-1]['id']}")
    assert refused.status_code == 404
    assert "number" not in refused.text
    assert business_b.delete(f"/sales/{sales_a[-1]['id']}").status_code == 404
    assert business_a.get(f"/sales/{sales_a[-1]['id']}").json()["number"] == 3


def test_a_scale_0_and_a_scale_2_business_hold_their_own_money_and_neither_shows_a_scale(
    business_a: TestClient, business_b: TestClient, engine: Engine
) -> None:
    """One installation, one business at each scale: the same sale reads back as 11000 in
    both, each stored at its own scale, and no response of either names a scale."""
    for client, amount in ((business_a, 11_000), (business_b, 22_000)):
        variety = client.post("/api/products", json={"name": "Plant"}).json()
        client.post(
            f"/api/products/{variety['id']}/prices",
            json={"effective_from": "2026-01-01", "list_price": amount},
        )
        customer = client.post(
            "/customers", json={"name": "Fran", "phone": "11 2345-6789", "phone_country": "AR"}
        ).json()
        sold = client.post(
            "/sales",
            json={
                "payment": {"kind": "owing"},
                "customer_id": customer["id"],
                "lines": [{"product_id": variety["id"], "quantity": "1"}],
            },
        )
        assert sold.status_code == 201, sold.text

    with engine.connect() as connection:
        stored = {
            int(row[0]): int(row[1])
            for row in connection.execute(
                text("SELECT business_id, line_total FROM sale_line ORDER BY business_id")
            )
        }
    scales = _scales(engine)
    assert stored == {1: 11_000 * 10 ** scales[0], 2: 22_000 * 10 ** scales[1]}

    assert business_a.get("/payments/debtors").json()["total_owed"] == 11_000
    assert business_b.get("/payments/debtors").json()["total_owed"] == 22_000
    for client in (business_a, business_b):
        for path in ("/panel", "/analysis", "/payments/debtors", "/sales", "/business"):
            assert "scale" not in client.get(path).text, path


def test_another_business_cannot_see_or_remove_a_type_price_of_this_one(
    business_a: TestClient, business_b: TestClient, seeded: dict[str, int], engine: Engine
) -> None:
    """B's repository finds none of A's rows and removes none; B's delete of A's type
    answers 404 and A's row is still there."""
    with Session(engine) as session:
        business_of_b = session.scalars(
            select(BusinessRow.id).where(BusinessRow.id != _owner(session, seeded["type_id"]))
        ).one()
    with Session(engine) as session:
        theirs = SqlCustomerTypePrices(session, business_of_b)
        assert theirs.tied_price(seeded["entry_id"], seeded["type_id"]) is None
        assert theirs.prices_of_type(seeded["type_id"], [seeded["entry_id"]]) == {}
        theirs.remove_for_entry(seeded["entry_id"])
        theirs.remove_for_product(seeded["variety_id"])
        theirs.remove_for_type(seeded["type_id"])
        session.commit()

    assert business_b.delete(f"/api/customer-types/{seeded['type_id']}").status_code == 404
    with Session(engine) as session:
        assert len(session.scalars(select(CustomerTypePriceRow)).all()) == 1


def _owner(session: Session, type_id: int) -> int:
    row = session.get(CustomerTypeRow, type_id)
    assert row is not None
    return row.business_id


def test_another_business_never_changes_still_owed(
    business_a: TestClient, business_b: TestClient
) -> None:
    """The same customer name and phone, the same sale and a part-payment in business B
    leave A's sale unpaid with its whole total, on the list and on the detail."""

    def record(client: TestClient) -> dict[str, Any]:
        variety = client.post("/api/products", json={"name": "Misma flor"}).json()
        client.post(
            f"/api/products/{variety['id']}/prices",
            json={"effective_from": "2026-01-01", "list_price": 11_000},
        )
        customer = client.post(
            "/customers",
            json={"name": "Misma clienta", "phone": "11 4444-5555", "phone_country": "AR"},
        ).json()
        sale = client.post(
            "/sales",
            json=_sale_body(variety_id=variety["id"], customer_id=customer["id"]),
        )
        assert sale.status_code == 201, sale.text
        sold: dict[str, Any] = sale.json()
        sold["customer_id"] = customer["id"]
        return sold

    mine = record(business_a)
    theirs = record(business_b)
    method = business_b.get("/api/payment-methods").json()[0]["id"]
    paid = business_b.post(
        f"/customers/{theirs['customer_id']}/payments",
        json={"paid_on": NOW.date().isoformat(), "amount": 4_000, "payment_method_id": method},
    )
    assert paid.status_code == 201, paid.text
    assert business_b.get(f"/sales/{theirs['id']}").json()["payment_state"] == "part_paid"

    listed = business_a.get("/sales").json()
    detail = business_a.get(f"/sales/{mine['id']}").json()

    assert theirs["id"] != mine["id"]
    assert [sale["id"] for sale in listed] == [mine["id"]]
    for read in (listed[0], detail):
        assert (read["payment_state"], read["still_owed"]) == ("unpaid", mine["total"])
    assert business_a.get(f"/sales/{theirs['id']}").status_code == 404


def test_each_business_lists_only_its_own_methods_each_in_use_by_its_own_expense(
    business_a: TestClient, business_b: TestClient
) -> None:
    """`in_use` reads each business's own Expenses: a method only an Expense points at
    is in use for its owner, and neither list names the other's method."""
    used: dict[str, int] = {}
    for key, client in (("a", business_a), ("b", business_b)):
        method = client.post("/api/payment-methods", json={"name": f"Used {key}"})
        assert method.status_code == 201, method.text
        used[key] = int(method.json()["id"])
        category = next(c for c in client.get("/expense-categories").json() if c["name"] == "Other")
        expense = client.post(
            "/expenses",
            json={
                "spent_on": "2026-10-02",
                "category_id": category["id"],
                "amount": 1_000,
                "detail": "fletes",
                "payment_method_id": used[key],
            },
        )
        assert expense.status_code == 201, expense.text

    for key, client in (("a", business_a), ("b", business_b)):
        listed = client.get("/api/payment-methods").json()
        other = "b" if key == "a" else "a"
        assert [m["id"] for m in listed if m["in_use"]] == [used[key]]
        assert used[other] not in [m["id"] for m in listed]
        assert f"Used {other}" not in [m["name"] for m in listed]


def test_a_search_of_sales_returns_only_the_session_business_s_sales(
    business_a: TestClient, business_b: TestClient, seeded: dict[str, int]
) -> None:
    """B has a Sale with the same number as A's and a lookalike customer with a Sale."""
    product = business_b.post("/api/products", json={"name": f"{MARKER} b variety"}).json()
    business_b.post(
        f"/api/products/{product['id']}/prices",
        json={"effective_from": "2026-01-01", "list_price": 11_000},
    )
    customer = business_b.post("/customers", json={"name": f"{MARKER} sales customer"}).json()
    b_sale = business_b.post(
        "/sales", json=_sale_body(variety_id=product["id"], customer_id=customer["id"])
    ).json()
    a_sale_numbers = {s["number"] for s in business_a.get("/sales").json()}
    assert b_sale["number"] in a_sale_numbers
    a_sales = {s["id"] for s in business_a.get("/sales").json()}
    assert b_sale["id"] not in a_sales

    by_name = business_a.get(f"/search?q={MARKER} sales customer").json()["sales"]
    by_number = business_a.get(f"/search?q=%23{b_sale['number']}").json()["sales"]

    assert by_name and by_number
    assert {hit["id"] for hit in by_name + by_number} <= a_sales
    assert [hit["id"] for hit in by_number] == [
        s["id"] for s in business_a.get("/sales").json() if s["number"] == b_sale["number"]
    ]
    assert [
        hit["id"] for hit in business_b.get(f"/search?q=%23{b_sale['number']}").json()["sales"]
    ] == [b_sale["id"]]

"""`SqlSchemaRows`, the `SchemaRows` port over SQLAlchemy, over a file-backed SQLite
database with two businesses seeded through the real API: one of everything for the
business being removed, so the delete this subtask builds (no file, no CLI yet) can be
proven to reach every table the schema holds and nothing of the other business.
"""

from __future__ import annotations

import base64
from datetime import date, datetime, timedelta
from pathlib import Path
from typing import Any, cast

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import text
from sqlalchemy import types as sa_types
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session

from app.accounts.adapters.sql_accounts import SqlAccounts
from app.accounts.application.invitations import invite_partner
from app.business_removal.adapters.sql_schema_rows import SqlSchemaRows, _column_type
from app.business_removal.domain.classification import delete_order, other_type_columns
from app.business_removal.domain.export_document import Business, build_document
from app.business_removal.domain.labels import exported_tables
from app.business_removal.domain.schema import ColumnType
from app.db import make_engine
from app.main import create_app
from app.settings import Settings
from tests.conftest import NOW, PASSWORD, TEST_HASHER, MovableClock, open_business, signed_in
from tests.fakes.telegram import FakeTelegram
from tests.payment_body import payment_body
from tests.pricing_switches import set_switches

SETTINGS = Settings(secret_key="removal-test-secret", database_url="sqlite://")


def _seed_everything(client: TestClient, owner_email: str) -> dict[str, int]:
    """One of every record kind a business can hold (mirrors
    `tests/test_business_isolation.py`'s seeders), plus a failed login attempt. The
    leaving business's pending, used and expired join invitations are seeded
    separately, by `_seed_join_invitations`, since they need the business id and a
    session rather than the signed-in client alone."""
    variety = client.post("/api/products", json={"name": "Removal variety"}).json()
    client.post(
        f"/api/products/{variety['id']}/prices",
        json={"effective_from": "2026-01-01", "list_price": 11_000},
    )
    customer_type = client.post("/api/customer-types", json={"name": "Removal type"}).json()
    customer = client.post(
        "/customers",
        json={
            "name": "Removal customer",
            "phone": "11 2345-6789",
            "phone_country": "AR",
            "customer_type_id": customer_type["id"],
        },
    ).json()
    category = client.post("/expense-categories", json={"name": "Removal category"}).json()
    client.post(
        "/expenses",
        json={
            "spent_on": "2026-10-02",
            "category_id": category["id"],
            "amount": 1_000,
            "detail": "Removal expense",
        },
    )
    entry = client.post(
        "/stock/entries",
        json={"product_id": variety["id"], "origin": "opening_stock", "quantity": "50"},
    ).json()
    client.put(f"/stock/products/{variety['id']}/threshold", json={"quantity": "5"})
    client.put(
        f"/catalog/products/{variety['id']}",
        json={"shown": True, "emoji": None, "indica_share": None, "aroma": "removal"},
    )
    client.put("/catalog/header-footer", json={"header": "removal", "footer": "removal"})
    cash_sale = client.post(
        "/sales",
        json={
            "payment": payment_body("cash", client),
            "lines": [{"product_id": variety["id"], "quantity": "5"}],
        },
    ).json()
    client.post(
        "/sales",
        json={
            "payment": {"kind": "owing"},
            "customer_id": customer["id"],
            "lines": [{"product_id": variety["id"], "quantity": "5"}],
        },
    )
    client.post(
        f"/customers/{customer['id']}/payments",
        json={
            "paid_on": "2026-09-20",
            "amount": 1_000,
            "payment_method_id": client.get("/api/payment-methods").json()[0]["id"],
        },
    )
    # A failed login against the business's own user: `login_guard` is keyed by email,
    # so this is the row the removal must take along with that user (round-3 Q3's
    # "the removed users' emails' login-attempt history").
    client.post("/auth/login", json={"email": owner_email, "password": "wrong password"})
    return {"variety_id": variety["id"], "stock_entry_id": entry["id"], "sale_id": cash_sale["id"]}


@pytest.fixture
def file_engine(tmp_path: Path) -> Engine:
    return make_engine(f"sqlite:///{tmp_path / 'removal.db'}")


@pytest.fixture
def clock() -> MovableClock:
    """The one clock the app, its invitations and the seeded rows all run on."""
    return MovableClock(NOW)


@pytest.fixture
def app(file_engine: Engine, clock: MovableClock) -> FastAPI:
    return create_app(
        SETTINGS,
        engine=file_engine,
        hasher=TEST_HASHER,
        telegram=FakeTelegram(),
        clock=clock,
        upkeep_ticker=False,
    )


@pytest.fixture
def leaving_token(app: FastAPI, file_engine: Engine, clock: MovableClock) -> str:
    with TestClient(app) as client:
        return open_business(client, file_engine, clock, "Leaving Business", "leaving@example.com")


@pytest.fixture
def staying_token(
    app: FastAPI, file_engine: Engine, clock: MovableClock, leaving_token: str
) -> str:
    with TestClient(app) as client:
        return open_business(client, file_engine, clock, "Staying Business", "staying@example.com")


def _issue_join_invitation(engine: Engine, business_id: int, now: datetime) -> str:
    """Issues a join invitation the way `POST /invitations` does, but lets the test
    pick `now` directly so an expired one needs no clock to move."""
    with Session(engine) as session:
        issued = invite_partner(SqlAccounts(session), session, business_id=business_id, now=now)
        session.commit()
    return issued.token


def _seed_join_invitations(
    client: TestClient, engine: Engine, business_id: int, clock: MovableClock
) -> None:
    """A pending, a used and an expired join invitation for one business (round-3
    Q1's three statuses), so the delete is proven to sweep all of them, whatever their
    status."""
    today = clock()
    _issue_join_invitation(engine, business_id, today)  # left pending, never accepted.

    used_token = _issue_join_invitation(engine, business_id, today)
    accepted = client.post(
        f"/invitations/{used_token}/accept",
        json={"email": "partner@example.com", "password": PASSWORD},
    )
    assert accepted.status_code == 201, accepted.text

    # Issued well before its 7-day lifetime, so it is already expired as of today,
    # without moving the clock.
    _issue_join_invitation(engine, business_id, today - timedelta(days=30))


def _seed_withdrawal(client: TestClient, variety_id: int) -> None:
    """A two-line stock withdrawal recorded through its route, so the removal meets both
    tables with more than one line of one withdrawal, filed under a reason the business
    added, so the removal also meets the reason a withdrawal points at."""
    reason = client.post("/api/withdrawal-reasons", json={"name": "Regalos a clientes"})
    assert reason.status_code == 201, reason.text
    response = client.post(
        "/stock/withdrawals",
        json={
            "reason_id": reason.json()["id"],
            "date": "2026-01-01",
            "lines": [
                {"product_id": variety_id, "quantity": "5"},
                {"product_id": variety_id, "quantity": "1.5"},
            ],
        },
    )
    assert response.status_code == 201, response.text


@pytest.fixture
def seeded(
    app: FastAPI,
    file_engine: Engine,
    clock: MovableClock,
    leaving_token: str,
    staying_token: str,
) -> dict[str, Any]:
    with TestClient(app) as client:
        leaving = signed_in(client, leaving_token)
        leaving_records = _seed_everything(leaving, "leaving@example.com")
        leaving_business_id = _business_id(file_engine, "leaving@example.com")
        _seed_join_invitations(leaving, file_engine, leaving_business_id, clock)
        _seed_withdrawal(leaving, leaving_records["variety_id"])

        staying = signed_in(client, staying_token)
        staying_records = _seed_everything(staying, "staying@example.com")
        _seed_withdrawal(staying, staying_records["variety_id"])
    # One first-run row each (docs/adr/0046), so the delete meets the table with data.
    with file_engine.begin() as connection:
        for email in ("leaving@example.com", "staying@example.com"):
            connection.execute(
                text("INSERT INTO first_run (business_id, imported_at) VALUES (:b, :at)"),
                {"b": _business_id(file_engine, email), "at": "2026-10-01 12:00:00"},
            )
        # One type price each, tied to the business's Price entry (no route writes one yet).
        connection.execute(
            text(
                "INSERT INTO customer_type_price (business_id, variety_id, customer_type_id, "
                "price, effective_on, price_entry_id) "
                "SELECT price_entry.business_id, price_entry.variety_id, customer_type.id, "
                "price_entry.list_price / 2, price_entry.effective_on, price_entry.id "
                "FROM price_entry JOIN customer_type "
                "ON customer_type.business_id = price_entry.business_id"
            )
        )
        # One Save key each, tied to the business's Sale (no route writes one yet).
        connection.execute(
            text(
                "INSERT INTO sale_save_key (business_id, save_key, content_fingerprint, "
                "first_answer, sale_id) "
                "SELECT business_id, 'key-' || id, 'fingerprint', 'answer', id FROM sale"
            )
        )
        # One photo per Product, for both Businesses (no route writes one yet).
        connection.execute(
            text(
                "INSERT INTO product_photo "
                "(business_id, variety_id, version, checksum, thumbnail, photo) "
                "SELECT business_id, id, 'version', 'checksum', x'01', x'02' FROM variety"
            )
        )
    return {"leaving": leaving_records, "staying": staying_records}


def _business_id(engine: Engine, email: str) -> int:
    with Session(engine) as session:
        row = session.execute(
            text("SELECT business_id FROM app_user WHERE email = :email"), {"email": email}
        ).first()
    assert row is not None
    return int(row[0])


def _table_counts(engine: Engine, table_names: list[str]) -> dict[str, int]:
    with engine.connect() as connection:
        return {
            name: connection.execute(text(f"SELECT COUNT(*) FROM {name}")).scalar_one()
            for name in table_names
        }


def test_business_of_finds_the_business_from_any_of_its_users_emails(
    file_engine: Engine, leaving_token: str
) -> None:
    with Session(file_engine) as session:
        ref = SqlSchemaRows(session).business_of("  LEAVING@Example.com  ")

    assert ref is not None
    assert ref.name == "Leaving Business"


def test_business_of_answers_none_for_an_unknown_email(
    file_engine: Engine, leaving_token: str
) -> None:
    with Session(file_engine) as session:
        assert SqlSchemaRows(session).business_of("nobody@example.com") is None


def _counts_for_business(
    engine: Engine, table_names: list[str], business_id: int
) -> dict[str, int]:
    with engine.connect() as connection:
        counts = {}
        for name in table_names:
            filter_sql = "id" if name == "business" else "business_id"
            counts[name] = connection.execute(
                text(f"SELECT COUNT(*) FROM {name} WHERE {filter_sql} = :bid"),
                {"bid": business_id},
            ).scalar_one()
        return counts


def test_delete_business_empties_every_owned_table_and_leaves_the_other_business_whole(
    app: FastAPI, file_engine: Engine, staying_token: str, seeded: dict[str, Any]
) -> None:
    staying_id = _business_id(file_engine, "staying@example.com")
    with Session(file_engine) as session:
        rows = SqlSchemaRows(session)
        schema = rows.schema()
        business = rows.business_of("leaving@example.com")
        assert business is not None
        order = delete_order(schema)
        exported_table_names = sorted(exported_tables(schema))

        before = _table_counts(file_engine, [*exported_table_names, "invitation", "login_guard"])
        staying_before = _counts_for_business(file_engine, exported_table_names, staying_id)

        deleted = rows.delete_business(business.id, order)
        session.commit()

    # The withdrawal and its two lines go before the reason they point at (RESTRICT), and
    # the reason the business added goes with the two it started with.
    assert order.index("stock_withdrawal_line") < order.index("stock_withdrawal")
    assert order.index("stock_withdrawal") < order.index("withdrawal_reason")
    assert (
        len(deleted.tables["stock_withdrawal"]),
        len(deleted.tables["stock_withdrawal_line"]),
    ) == (
        1,
        2,
    )
    assert len(deleted.tables["withdrawal_reason"]) == 3
    assert deleted.withheld_counts["invitation"] >= 1
    assert deleted.login_guard_count == 1
    for name in exported_table_names:
        assert deleted.tables[name] or name == "business"

    after = _table_counts(file_engine, [*exported_table_names, "invitation", "login_guard"])
    staying_after = _counts_for_business(file_engine, exported_table_names, staying_id)

    for name in exported_table_names:
        # Every row deleted belonged to the leaving business; the staying business's
        # rows of the same table are exactly what is left (criterion 6: untouched).
        assert before[name] - after[name] == len(deleted.tables[name])
    assert before["invitation"] - after["invitation"] == deleted.withheld_counts["invitation"]
    assert before["login_guard"] - after["login_guard"] == deleted.login_guard_count
    # The staying business's own rows, counted by its own id, are untouched exactly.
    assert staying_before == staying_after
    assert staying_after["app_user"] >= 1
    # And none of what's left still carries the removed business's id.
    with file_engine.connect() as connection:
        for name in exported_table_names:
            filter_sql = "id" if name == "business" else "business_id"
            remaining = connection.execute(
                text(f"SELECT COUNT(*) FROM {name} WHERE {filter_sql} = :bid"),
                {"bid": business.id},
            ).scalar_one()
            assert remaining == 0, f"{name} still has rows of the removed business"
        invitations_left = connection.execute(
            text("SELECT COUNT(*) FROM invitation WHERE business_id = :bid"),
            {"bid": business.id},
        ).scalar_one()
        assert invitations_left == 0
        # The removed business's own failed-login row is gone; the staying
        # business's own failed-login row, keyed by a different email, is not.
        leaving_guard_left = connection.execute(
            text("SELECT COUNT(*) FROM login_guard WHERE email = :email"),
            {"email": "leaving@example.com"},
        ).scalar_one()
        assert leaving_guard_left == 0
        staying_guard_left = connection.execute(
            text("SELECT COUNT(*) FROM login_guard WHERE email = :email"),
            {"email": "staying@example.com"},
        ).scalar_one()
        assert staying_guard_left == 1

    # The staying business still reads all of its own data through the API
    # (criterion 6: "keep working during the run").
    with TestClient(app) as client:
        staying = signed_in(client, staying_token)
        varieties = staying.get("/api/products")
        assert varieties.status_code == 200
        assert [v["name"] for v in varieties.json()] == ["Removal variety"]
        customers = staying.get("/customers")
        assert customers.status_code == 200
        assert [c["name"] for c in customers.json()] == ["Removal customer"]
        sales = staying.get("/sales")
        assert sales.status_code == 200
        assert len(sales.json()) == 2


def test_rows_reads_every_recorded_field_sorted_by_id(
    file_engine: Engine, seeded: dict[str, Any]
) -> None:
    with Session(file_engine) as session:
        rows = SqlSchemaRows(session)
        business = rows.business_of("leaving@example.com")
        assert business is not None
        varieties = rows.rows("variety", business.id)

    assert len(varieties) == 1
    assert varieties[0]["name"] == "Removal variety"
    ids = [cast(int, row["id"]) for row in varieties]
    assert ids == sorted(ids)


def test_a_table_added_after_migrating_is_found_ordered_and_emptied(
    file_engine: Engine, seeded: dict[str, Any]
) -> None:
    with file_engine.begin() as connection:
        connection.execute(
            text(
                "CREATE TABLE later_table ("
                "id INTEGER PRIMARY KEY, "
                "business_id INTEGER NOT NULL REFERENCES business(id), "
                "variety_id INTEGER NOT NULL REFERENCES variety(id), "
                "note TEXT NOT NULL)"
            )
        )

    with Session(file_engine) as session:
        rows = SqlSchemaRows(session)
        business = rows.business_of("leaving@example.com")
        assert business is not None
        variety_id = rows.rows("variety", business.id)[0]["id"]
        session.execute(
            text(
                "INSERT INTO later_table (business_id, variety_id, note) "
                "VALUES (:business_id, :variety_id, 'later')"
            ),
            {"business_id": business.id, "variety_id": variety_id},
        )
        session.commit()

    with Session(file_engine) as session:
        rows = SqlSchemaRows(session)
        schema = rows.schema()
        business = rows.business_of("leaving@example.com")
        assert business is not None
        order = delete_order(schema)

        assert "later_table" in order
        assert order.index("later_table") < order.index("variety")

        later_rows = rows.rows("later_table", business.id)
        assert len(later_rows) == 1

        deleted = rows.delete_business(business.id, order)
        session.commit()

    assert deleted.tables["later_table"] == {later_rows[0]["id"]}
    with file_engine.connect() as connection:
        remaining = connection.execute(text("SELECT COUNT(*) FROM later_table")).scalar_one()
    assert remaining == 0


def test_rows_parses_bool_date_and_naive_datetime_columns(tmp_path: Path) -> None:
    """`rows()` reflects the live schema rather than any app-side `TypeDecorator`
    (`SqlSchemaRows`'s own module docstring), so a boolean column must come back as a
    Python `bool`, a date column as a `datetime.date`, and an instant column as a naive
    `datetime` (`tzinfo is None`) — the offset `UtcDateTime` drops on the way in
    (`app/db.py`) never resurfaces through plain reflection. A frozen clock on a fresh
    app gives exact, known values instead of "whatever today happens to be"."""
    engine = make_engine(f"sqlite:///{tmp_path / 'types.db'}")
    app = create_app(
        SETTINGS,
        engine=engine,
        clock=MovableClock(NOW),
        hasher=TEST_HASHER,
        telegram=FakeTelegram(),
        upkeep_ticker=False,
    )
    with TestClient(app) as client:
        token = open_business(
            client, engine, MovableClock(NOW), "Types Business", "types@example.com"
        )
        signed = signed_in(client, token)
        set_switches(engine, bulk=False, vip=True, business_name="Types Business")
        customer = signed.post(
            "/customers",
            json={"name": "Vip customer", "phone": "11 2345-6789", "phone_country": "AR"},
        ).json()
        variety = signed.post("/api/products", json={"name": "Types variety"}).json()
        entry = signed.post(
            "/stock/entries",
            json={
                "date": "2026-01-01",
                "product_id": variety["id"],
                "origin": "opening_stock",
                "quantity": "50",
            },
        ).json()

    with Session(engine) as session:
        rows = SqlSchemaRows(session)
        business = rows.business_of("types@example.com")
        assert business is not None

        [customer_row] = rows.rows("customer", business.id)
        assert customer_row["id"] == customer["id"]
        # The frozen mark is read back as a bool and never written: it stays False.
        assert type(customer_row["is_vip"]) is bool
        assert customer_row["is_vip"] is False
        [settings_row] = rows.rows("pricing_settings", business.id)
        assert settings_row["is_vip_customers"] is True

        [entry_row] = rows.rows("stock_entry", business.id)
        assert entry_row["id"] == entry["id"]
        assert type(entry_row["entered_on"]) is date
        assert entry_row["entered_on"] == date(2026, 1, 1)

        recorded_at = entry_row["recorded_at"]
        assert type(recorded_at) is datetime
        assert recorded_at.tzinfo is None
        assert recorded_at == NOW.replace(tzinfo=None)


@pytest.mark.parametrize(
    "sa_type",
    [sa_types.LargeBinary(), sa_types.BLOB(), sa_types.BINARY(), sa_types.VARBINARY()],
    ids=["LargeBinary", "BLOB", "BINARY", "VARBINARY"],
)
def test_every_binary_type_is_a_binary_column(sa_type: sa_types.TypeEngine[Any]) -> None:
    assert _column_type(sa_type) is ColumnType.BINARY


def test_a_type_with_no_mapping_is_still_other() -> None:
    assert _column_type(sa_types.Float()) is ColumnType.OTHER


def test_a_binary_column_is_read_exported_as_base64_and_no_longer_refused(
    file_engine: Engine, leaving_token: str
) -> None:
    stored = b"\x89PNG\r\n\x1a\n\x00\xff\xfe\x00\x01"
    with file_engine.begin() as connection:
        connection.execute(
            text(
                "CREATE TABLE later_blob ("
                "id INTEGER PRIMARY KEY, "
                "business_id INTEGER NOT NULL REFERENCES business(id), "
                "name TEXT NOT NULL, "
                "image BLOB)"
            )
        )

    with Session(file_engine) as session:
        rows = SqlSchemaRows(session)
        business = rows.business_of("leaving@example.com")
        assert business is not None
        session.execute(
            text(
                "INSERT INTO later_blob (business_id, name, image) VALUES (:b, 'one', :image), "
                "(:b, 'two', NULL)"
            ),
            {"b": business.id, "image": stored},
        )
        session.commit()

    with Session(file_engine) as session:
        rows = SqlSchemaRows(session)
        schema = rows.schema()
        business = rows.business_of("leaving@example.com")
        assert business is not None
        assert schema.table("later_blob").column("image").type is ColumnType.BINARY
        assert other_type_columns(schema) == ()

        read = {name: rows.rows(name, business.id) for name in exported_tables(schema)}
        document = build_document(
            Business(business.id, business.name, business.language, business.default_phone_country),
            schema,
            read,
            datetime(2026, 10, 3, 12, 0, 0),
        )

    records = document["kinds"]["later_blob"]
    assert base64.b64decode(records[0]["image_base64"], validate=True) == stored
    assert records[1]["image_base64"] is None
    assert all("image" not in record for record in records)

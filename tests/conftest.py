"""Fixtures for the whole suite: a fresh in-memory database per test, a clock the test
can move, and clients signed in to two different businesses."""

import os
from collections.abc import Iterator
from datetime import UTC, date, datetime
from pathlib import Path

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session

from app.accounts.adapters.sql_accounts import SqlAccounts
from app.accounts.application.invitations import invite_new_business
from app.accounts.domain.account import Email
from app.accounts.domain.password import PasswordHasher, ScryptParams
from app.db import make_engine
from app.front_header import FRONT_HEADER_NAME, FRONT_HEADER_VALUE
from app.main import create_app
from app.products.adapters.sql_products import SqlProducts
from app.products.domain.product import Product, ProductName
from app.settings import Settings
from app.shared.copy import OperatorText
from app.shared.unit import Unit
from scripts.check_share import auto_workers
from tests.fakes.telegram import FakeTelegram

# 2026-10-02 15:00 in Buenos Aires (UTC-3). Tests reason about "today" from here.
NOW = datetime(2026, 10, 2, 18, 0, tzinfo=UTC)
TODAY = date(2026, 10, 2)
CLIENT_EMAIL = "uno@example.com"
OTHER_EMAIL = "otro@example.com"
PASSWORD = "correct horse battery staple"
# What a write by cookie or anonymously carries, as the front's own do; a client built by a
# test takes it as `TestClient(app, headers=FRONT_HEADERS)`.
FRONT_HEADERS = {FRONT_HEADER_NAME: FRONT_HEADER_VALUE}
SETTINGS = Settings(secret_key="test-secret-key", database_url="sqlite://")
# Cheap enough for a suite that opens two businesses per test; never used outside tests.
TEST_HASHER = PasswordHasher(ScryptParams(n=16, r=1, p=1))
# The money scales the suite runs at: a business opened before the flip stores whole units
# (0), a business opened now stores hundredths (2) (docs/adr/0058).
SCALES: tuple[int, ...] = (0, 2)


@pytest.hookimpl(optionalhook=True)
def pytest_xdist_auto_num_workers(config: pytest.Config) -> int:
    """`-n auto` starts the scheduler's share of workers (agentic-system ADR-0070)."""
    return auto_workers(os.environ, os.process_cpu_count() or 1)


class MovableClock:
    def __init__(self, instant: datetime) -> None:
        self._instant = instant

    def __call__(self) -> datetime:
        return self._instant

    def set(self, instant: datetime) -> None:
        self._instant = instant


def invite(engine: Engine, now: datetime) -> str:
    """A new-business invitation, issued the way `scripts/invite-business.sh` does."""
    with Session(engine) as session:
        return invite_new_business(SqlAccounts(session), session, now).token


def open_business(
    client: TestClient, engine: Engine, clock: MovableClock, name: str, email: str
) -> str:
    """Opens a business the way a new user does, over HTTP, and answers its session token."""
    accepted = client.post(
        f"/invitations/{invite(engine, clock())}/accept",
        json={"business_name": name, "email": email, "password": PASSWORD},
        headers=FRONT_HEADERS,
    )
    assert accepted.status_code == 201, accepted.text
    token: str = accepted.json()["token"]
    return token


def signed_in(client: TestClient, token: str) -> TestClient:
    client.cookies.clear()
    client.headers["Authorization"] = f"Bearer {token}"
    return client


def add_product(engine: Engine, email: str, name: str, unit: Unit) -> int:
    """Test-only: a Product of the business `email` belongs to, measured in `unit`, made
    through the products adapter's own `add`, for a test that wants the Product in place
    without a request. `POST /api/products` takes a `unit` too."""
    with Session(engine) as session:
        user = SqlAccounts(session).user_by_email(Email.of(email))
        assert user is not None, f"no user {email}"
        product = SqlProducts(session, user.business_id).add(
            Product(ProductName.of(name), unit=unit)
        )
        session.commit()
        assert product.id is not None
        return product.id


def reason_id(client: TestClient, name: str) -> int:
    """The id of the signed-in business's withdrawal reason called `name` ("Marketing"
    and "Own use" are the two every business starts with)."""
    listed = client.get("/api/withdrawal-reasons").json()
    return int(next(reason["id"] for reason in listed if reason["name"] == name))


@pytest.fixture(autouse=True)
def _error_records_dir(monkeypatch: pytest.MonkeyPatch, tmp_path: Path) -> None:
    """Keeps every test, and the processes it starts, away from the default Error records
    directory. Function-scoped because two tests must not share a directory. It does not
    create the directory."""
    monkeypatch.setenv("APOSTROPHE_ERROR_RECORDS_DIR", str(tmp_path / "error-records"))


@pytest.fixture
def clock() -> MovableClock:
    return MovableClock(NOW)


@pytest.fixture
def engine() -> Iterator[Engine]:
    engine = make_engine("sqlite://")
    yield engine
    engine.dispose()


@pytest.fixture
def telegram() -> FakeTelegram:
    """The one `Telegram` the test app wires in (the plan's invariant): no test but
    `tests/pinned_catalog/test_telegram_http.py` ever constructs the real adapter."""
    return FakeTelegram()


@pytest.fixture
def settings() -> Settings:
    """The one `Settings` the test app is built from. A test module that needs other
    languages overrides this fixture, never builds its own app."""
    return SETTINGS


@pytest.fixture(params=SCALES)
def money_scale(request: pytest.FixtureRequest) -> int:
    """The scale the businesses a test opens store their amounts at. A test that asks for
    it runs once per entry of `SCALES`; the `app` fixture hands it to the opening adapter
    through the app's own wiring, never through hand-built rows."""
    scale: int = request.param
    return scale


@pytest.fixture
def app(
    money_scale: int,
    engine: Engine,
    clock: MovableClock,
    telegram: FakeTelegram,
    settings: Settings,
) -> FastAPI:
    # Every test that builds the app runs once per scale, the whole suite at both.
    return create_app(
        settings,
        engine=engine,
        clock=clock,
        hasher=TEST_HASHER,
        telegram=telegram,
        upkeep_ticker=False,
        opening_money_scale=money_scale,
    )


@pytest.fixture
def anonymous_client(app: FastAPI) -> Iterator[TestClient]:
    with TestClient(app, headers=FRONT_HEADERS) as test_client:
        yield test_client


@pytest.fixture
def client(app: FastAPI, engine: Engine, clock: MovableClock) -> Iterator[TestClient]:
    """Signed in to a business of its own, carrying the token as a bearer header."""
    with TestClient(app, headers=FRONT_HEADERS) as test_client:
        token = open_business(test_client, engine, clock, "Primer Negocio", CLIENT_EMAIL)
        yield signed_in(test_client, token)


@pytest.fixture
def other_client(
    app: FastAPI, engine: Engine, clock: MovableClock, client: TestClient
) -> Iterator[TestClient]:
    """Signed in to a second business, on the same database as `client`."""
    with TestClient(app, headers=FRONT_HEADERS) as test_client:
        token = open_business(test_client, engine, clock, "Otro Negocio", OTHER_EMAIL)
        yield signed_in(test_client, token)


OPERATOR_TEXT_EN = SETTINGS.operator_translator()


@pytest.fixture
def operator_text_en() -> OperatorText:
    """The operator's translator in production English: the bytes the commands print."""
    return OPERATOR_TEXT_EN

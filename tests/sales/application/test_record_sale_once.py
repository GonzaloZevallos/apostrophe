"""`record_sale_once` over a real file database (docs/adr/0016): the use case's order
(fingerprint, find, add_sale, answer, hold, one commit) and its race. A business and its
product come from the `client` fixture over HTTP; the use case and the adapters under it
are built and called directly, one `Session` per simulated request."""

from collections.abc import Callable, Iterator
from datetime import date, timedelta
from decimal import Decimal
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import func, select
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session

from app.accounts.adapters.tables import BusinessRow, UserRow
from app.db import make_engine
from app.money_format.adapters.reader import SqlMoneyFormat
from app.pricing_settings.adapters.sql_pricing_settings import SqlPricingSettings
from app.sales.adapters.customer_facts import SqlCustomerFacts
from app.sales.adapters.price_book import SqlPriceBook
from app.sales.adapters.sql_sales import SqlSales
from app.sales.adapters.sql_save_keys import SqlSaveKeys
from app.sales.adapters.tables import SaleRow, SaleSaveKeyRow
from app.sales.application.errors import SaveKeyAlreadyUsed
from app.sales.application.ports import HeldSaveKey, SaveKeys
from app.sales.application.record_sale import LineInput
from app.sales.application.record_sale_once import Recorded, Replayed, record_sale_once
from app.sales.domain.pricing import VarietyPricing
from app.sales.domain.sale import CustomerFact, Sale, UnknownVariety
from app.sales.domain.save_key import (
    PaidWith,
    SaleContent,
    SaleContentLine,
    SaveKey,
)
from app.shared.money import MoneyFormat
from app.shared.payment_method import PaymentMethodId
from app.shared.pricing_settings import PricingSettings
from app.shared.quantity import Quantity
from tests.conftest import CLIENT_EMAIL, NOW, TODAY

KEY = SaveKey("use-case-key-0001")
OTHER_KEY = SaveKey("use-case-key-0002")


@pytest.fixture
def engine(tmp_path: Path) -> Iterator[Engine]:
    """A file database, so two sessions really are two connections."""
    engine = make_engine(f"sqlite:///{tmp_path / 'once.db'}")
    yield engine
    engine.dispose()


class ReadsNothing:
    """Every reader a replay must not reach: any call fails the test."""

    def for_variety(
        self, variety_id: int, day: date, customer_type_id: int | None = None
    ) -> VarietyPricing | None:
        raise AssertionError("a replay read the price book")

    def get(self, customer_id: int) -> CustomerFact | None:
        raise AssertionError("a replay read a customer")


class NoSettings:
    def current(self) -> PricingSettings:
        raise AssertionError("a replay read the pricing settings")


class NoMoneyFormat:
    def current(self) -> MoneyFormat:
        raise AssertionError("a replay read the money format")


class Setup:
    def __init__(self, engine: Engine, business_id: int, variety_id: int) -> None:
        self.engine = engine
        self.business_id = business_id
        self.variety_id = variety_id

    def content(self, note: str | None = None) -> SaleContent:
        return SaleContent(
            date=None,
            customer_id=None,
            shipping_charged=Decimal(0),
            note=note,
            lines=(SaleContentLine(self.variety_id, Quantity.of("1"), False, None),),
            payment=PaidWith(PaymentMethodId(1)),
        )

    def save(
        self,
        session: Session,
        content: SaleContent,
        *,
        key: SaveKey = KEY,
        sale_date: date = TODAY,
        render: Callable[[Sale], str] | None = None,
        save_keys: SaveKeys | None = None,
        readers: bool = True,
        variety_id: int | None = None,
    ) -> Recorded | Replayed:
        business_id = self.business_id
        return record_sale_once(
            SqlSales(session, business_id),
            SqlPriceBook(session, business_id) if readers else ReadsNothing(),
            SqlCustomerFacts(session, business_id) if readers else ReadsNothing(),
            SqlPricingSettings(session, business_id) if readers else NoSettings(),
            SqlMoneyFormat(session, business_id) if readers else NoMoneyFormat(),
            session,
            sale_date=sale_date,
            today=TODAY,
            customer_id=None,
            shipping_charged=Decimal(0),
            note=None,
            lines=[LineInput(variety_id or self.variety_id, Quantity.of("1"))],
            method=PaymentMethodId(1),
            left_owing=False,
            recorded_at=NOW,
            content=content,
            save_key=key,
            save_keys=save_keys or SqlSaveKeys(session, business_id),
            render_answer=render or (lambda sale: f"answer of sale {sale.number}"),
        )

    def counts(self) -> tuple[int, int, int]:
        with Session(self.engine) as session:
            sales = session.scalar(select(func.count()).select_from(SaleRow)) or 0
            keys = session.scalar(select(func.count()).select_from(SaleSaveKeyRow)) or 0
            counter = session.scalar(
                select(BusinessRow.last_sale_number).where(BusinessRow.id == self.business_id)
            )
            return sales, keys, counter or 0


@pytest.fixture
def setup(client: TestClient, engine: Engine) -> Setup:
    variety = client.post("/api/products", json={"name": "Lavanda"}).json()
    client.post(
        f"/api/products/{variety['id']}/prices",
        json={"effective_from": "2026-01-01", "list_price": 10},
    )
    with Session(engine) as session:
        user = session.scalar(select(UserRow).where(UserRow.email == CLIENT_EMAIL))
        assert user is not None
        return Setup(engine, user.business_id, int(variety["id"]))


def test_a_request_with_no_date_replays_when_the_resolved_date_moves(setup: Setup) -> None:
    content = setup.content()
    with Session(setup.engine) as session:
        first = setup.save(session, content, sale_date=TODAY)
    with Session(setup.engine) as session:
        second = setup.save(session, content, sale_date=TODAY + timedelta(days=1), readers=False)

    assert isinstance(first, Recorded)
    assert second == Replayed(first.answer)
    assert setup.counts() == (1, 1, 1)


def test_the_same_key_with_other_content_is_already_used(setup: Setup) -> None:
    with Session(setup.engine) as session:
        setup.save(session, setup.content())
    other = setup.content(note="another")

    with Session(setup.engine) as session, pytest.raises(SaveKeyAlreadyUsed):
        setup.save(session, other)

    assert setup.counts() == (1, 1, 1)


def test_a_key_whose_sale_is_deleted_is_already_used_and_records_nothing(setup: Setup) -> None:
    content = setup.content()
    with Session(setup.engine) as session:
        recorded = setup.save(session, content)
    assert isinstance(recorded, Recorded)
    with Session(setup.engine) as session:
        sale_id = session.scalar(select(SaleRow.id))
        assert sale_id is not None
        SqlSales(session, setup.business_id).delete(sale_id)
        session.commit()

    with Session(setup.engine) as session, pytest.raises(SaveKeyAlreadyUsed):
        setup.save(session, content)

    with Session(setup.engine) as session:
        held = SqlSaveKeys(session, setup.business_id).find(KEY)
        assert held == HeldSaveKey(held.fingerprint, recorded.answer, None) if held else False
    assert setup.counts() == (0, 1, 1)


def test_a_sale_refused_by_add_sale_leaves_no_key_row(setup: Setup) -> None:
    content = setup.content()

    with Session(setup.engine) as session, pytest.raises(UnknownVariety):
        setup.save(session, content, variety_id=999_999)

    assert setup.counts() == (0, 0, 0)
    with Session(setup.engine) as session:
        assert isinstance(setup.save(session, content), Recorded)
    assert setup.counts() == (1, 1, 1)


class OtherRequestWinsAfterFind:
    """B's `find` finds nothing; then request A records and commits before B goes on."""

    def __init__(self, inner: SaveKeys, race: Callable[[], None]) -> None:
        self._inner = inner
        self._race = race
        self._found = 0

    def find(self, key: SaveKey) -> HeldSaveKey | None:
        held = self._inner.find(key)
        self._found += 1
        if self._found == 1:
            assert held is None
            self._race()
        return held

    def hold(self, key: SaveKey, fingerprint: str, sale_id: int, answer: str) -> None:
        self._inner.hold(key, fingerprint, sale_id, answer)


def test_the_request_that_loses_the_race_replays_the_winner_s_body(setup: Setup) -> None:
    content = setup.content()

    def request_a_commits() -> None:
        with Session(setup.engine) as a_session:
            won = setup.save(a_session, content, render=lambda sale: "answer of A")
            assert won == Recorded("answer of A")

    with Session(setup.engine) as b_session:
        racing = OtherRequestWinsAfterFind(
            SqlSaveKeys(b_session, setup.business_id), request_a_commits
        )
        result = setup.save(b_session, content, render=lambda sale: "answer of B", save_keys=racing)

    assert result == Replayed("answer of A")
    assert setup.counts() == (1, 1, 1)


def test_the_request_that_loses_the_race_with_other_content_is_already_used(
    setup: Setup,
) -> None:
    def request_a_commits() -> None:
        with Session(setup.engine) as a_session:
            setup.save(a_session, setup.content(), render=lambda sale: "answer of A")

    with Session(setup.engine) as b_session:
        racing = OtherRequestWinsAfterFind(
            SqlSaveKeys(b_session, setup.business_id), request_a_commits
        )
        with pytest.raises(SaveKeyAlreadyUsed):
            setup.save(b_session, setup.content(note="B differs"), save_keys=racing)

    assert setup.counts() == (1, 1, 1)


def test_an_unrelated_key_is_not_replayed(setup: Setup) -> None:
    with Session(setup.engine) as session:
        setup.save(session, setup.content())
    with Session(setup.engine) as session:
        second = setup.save(session, setup.content(), key=OTHER_KEY)

    assert isinstance(second, Recorded)
    assert setup.counts() == (2, 2, 2)

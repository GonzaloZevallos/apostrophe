"""`SqlVarietyCatalog.units` over a real database: one business's Units, never another's."""

from datetime import UTC, datetime

from fastapi.testclient import TestClient
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session

from app.accounts.adapters.sql_accounts import SqlAccounts
from app.accounts.domain.account import Email
from app.products.adapters.sql_products import SqlProducts
from app.shared.unit import Unit
from app.stock.adapters.variety_catalog import SqlVarietyCatalog
from tests.conftest import CLIENT_EMAIL, OTHER_EMAIL, add_product


def _business_id(engine: Engine, email: str) -> int:
    with Session(engine) as session:
        user = SqlAccounts(session).user_by_email(Email.of(email))
        assert user is not None
        return user.business_id


def test_units_answers_only_this_business_s_products_archived_included(
    client: TestClient, other_client: TestClient, engine: Engine
) -> None:
    mine = add_product(engine, CLIENT_EMAIL, "Maceta", Unit.UNIT)
    archived = add_product(engine, CLIENT_EMAIL, "Vieja", Unit.KILOGRAM)
    theirs = add_product(engine, OTHER_EMAIL, "Ajena", Unit.METER)
    with Session(engine) as session:
        business_id = _business_id(engine, CLIENT_EMAIL)
        products = SqlProducts(session, business_id)
        old = products.get(archived)
        assert old is not None
        old.archive(datetime(2026, 10, 6, tzinfo=UTC))
        products.save(old)
        session.commit()

        catalog = SqlVarietyCatalog(session, business_id)

        assert catalog.units([mine, archived, theirs, 999_999]) == {
            mine: Unit.UNIT,
            archived: Unit.KILOGRAM,
        }
        assert catalog.units([theirs]) == {}
        assert catalog.units([]) == {}

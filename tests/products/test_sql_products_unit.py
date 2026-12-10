"""`SqlProducts` stores a product's unit and reads it back as a `Unit`; a stored value that
is not one of the seven keys is refused, never coerced to gram."""

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import text
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session

from app.products.adapters.sql_products import SqlProducts
from app.products.domain.product import Product, ProductName
from app.shared.unit import Unit


def _business_id(engine: Engine) -> int:
    with engine.connect() as connection:
        return int(connection.execute(text("SELECT min(id) FROM business")).scalar_one())


def test_a_product_keeps_the_unit_it_was_added_with(client: TestClient, engine: Engine) -> None:
    business_id = _business_id(engine)
    with Session(engine) as session:
        added = SqlProducts(session, business_id).add(
            Product(ProductName.of("Aceite"), unit=Unit.LITER)
        )
        session.commit()
        assert added.id is not None
        read = SqlProducts(session, business_id).get(added.id)

    assert read is not None
    assert read.unit is Unit.LITER


def test_a_stored_unit_that_is_not_one_of_the_seven_keys_is_refused(
    client: TestClient, engine: Engine
) -> None:
    business_id = _business_id(engine)
    with Session(engine) as session:
        added = SqlProducts(session, business_id).add(
            Product(ProductName.of("Aceite"), unit=Unit.GRAM)
        )
        session.commit()
        assert added.id is not None
        session.execute(text("UPDATE variety SET unit = 'ounce'"))
        session.commit()
        session.expire_all()

        with pytest.raises(ValueError, match="'ounce' is not a valid Unit"):
            SqlProducts(session, business_id).get(added.id)

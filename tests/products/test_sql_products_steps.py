"""Storage holds one Bulk step per Price entry, so saving more fails whole.

Temporary: the part of GH-1762 that stores several steps removes this module with the error.
"""

from datetime import date

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session

from app.accounts.adapters.tables import BusinessRow
from app.products.adapters.sql_products import SqlProducts, UnstorableBulkSteps
from app.products.adapters.tables import PriceEntryRow, ProductRow
from app.products.domain.product import BulkTerms, PriceEntry, Product, ProductName
from app.shared.quantity import Quantity
from app.shared.unit import Unit

MESSAGE = "a price entry with more than one bulk step cannot be stored yet"


def _business_id(engine: Engine) -> int:
    with Session(engine) as session:
        return session.scalars(select(BusinessRow.id)).one()


def _two_steps(effective_from: date) -> PriceEntry:
    return PriceEntry(
        effective_from=effective_from,
        list_price=11_000,
        steps=(BulkTerms(10_000, Quantity.of(10)), BulkTerms(9_000, Quantity.of(20))),
    )


def test_adding_a_product_with_two_steps_is_refused_and_writes_nothing(
    client: TestClient, engine: Engine
) -> None:
    product = Product(
        ProductName.of("Rosa"),
        unit=Unit.GRAM,
        price_entries=(PriceEntry.of(date(2026, 1, 1), 11_000), _two_steps(date(2026, 2, 1))),
    )

    with Session(engine) as session:
        with pytest.raises(UnstorableBulkSteps) as refused:
            SqlProducts(session, _business_id(engine)).add(product)
        session.commit()

    assert str(refused.value) == MESSAGE
    with Session(engine) as session:
        assert session.scalars(select(ProductRow)).all() == []
        assert session.scalars(select(PriceEntryRow)).all() == []


def test_saving_two_steps_is_refused_and_leaves_the_name_and_entries_as_they_were(
    client: TestClient, engine: Engine
) -> None:
    business_id = _business_id(engine)
    with Session(engine) as session:
        entry = PriceEntry.of(date(2026, 1, 1), 11_000, 10_000, Quantity.of(10))
        added = SqlProducts(session, business_id).add(
            Product(ProductName.of("Rosa"), unit=Unit.GRAM, price_entries=(entry,))
        )
        session.commit()
    assert added.id is not None

    with Session(engine) as session:
        products = SqlProducts(session, business_id)
        product = products.get(added.id)
        assert product is not None
        product.rename(ProductName.of("Lavanda"))
        product.record_price(_two_steps(date(2026, 2, 1)))
        with pytest.raises(UnstorableBulkSteps) as refused:
            products.save(product)
        session.commit()

    assert str(refused.value) == MESSAGE
    with Session(engine) as session:
        stored = SqlProducts(session, business_id).get(added.id)
    assert stored == added

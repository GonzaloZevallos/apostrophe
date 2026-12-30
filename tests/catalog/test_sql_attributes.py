"""`SqlCatalogAttributes.put` is a single SQLite upsert on `(business_id, variety_id)`,
never a read followed by an insert (the plan's invariant): calling it twice for the
same variety must leave exactly one row, with the second call's values, never two.

A business and a variety are opened through the fixtures first, so the session itself
is still real; the attributes repository is then exercised directly, because this is a
repository seam test, not a behaviour test (CODING_STANDARDS §5's one agreed exception
for the catalog, per the plan).
"""

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select, text
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session

from app.catalog.adapters.sql_attributes import SqlCatalogAttributes
from app.catalog.adapters.tables import CatalogAttributeRow
from app.catalog.application.ports import Keep
from app.catalog.domain.attributes import CatalogAttributes, ProductDescription

# `client` opens the first (and, in these tests, only) business on a fresh engine.
BUSINESS_ID = 1


def _variety_id(client: TestClient) -> int:
    variety: int = client.post("/api/products", json={"name": "Upsert variety"}).json()["id"]
    return variety


def test_put_twice_for_the_same_variety_updates_in_place_with_no_duplicate_row(
    client: TestClient, engine: Engine
) -> None:
    variety_id = _variety_id(client)

    with Session(engine) as session:
        repo = SqlCatalogAttributes(session, BUSINESS_ID)
        repo.put(variety_id, CatalogAttributes.of(True, "🌿", 50, "cítrico"), Keep.KEEP)
        repo.put(variety_id, CatalogAttributes.of(False, None, 100, None), Keep.KEEP)
        session.commit()

    with Session(engine) as session:
        rows = session.scalars(
            select(CatalogAttributeRow).where(
                CatalogAttributeRow.business_id == BUSINESS_ID,
                CatalogAttributeRow.variety_id == variety_id,
            )
        ).all()
        assert len(rows) == 1
        assert rows[0].is_shown is False
        assert rows[0].emoji is None
        assert rows[0].indica_share == 100
        assert rows[0].aroma is None

        stored = SqlCatalogAttributes(session, BUSINESS_ID).all()[variety_id]
        assert stored.shown is False
        assert stored.indica_share is not None
        assert stored.indica_share.percent == 100


def test_a_variety_with_no_row_reads_as_the_default(client: TestClient, engine: Engine) -> None:
    variety_id = _variety_id(client)

    with Session(engine) as session:
        repo = SqlCatalogAttributes(session, BUSINESS_ID)

        assert variety_id not in repo.all()


def _saved_variety(client: TestClient, engine: Engine) -> int:
    variety_id = _variety_id(client)
    with Session(engine) as session:
        repo = SqlCatalogAttributes(session, BUSINESS_ID)
        repo.put(variety_id, CatalogAttributes.of(True, "🌿", 50, "cítrico"), Keep.KEEP)
        session.commit()
    return variety_id


def _describe(engine: Engine, variety_id: int, description: str) -> None:
    with engine.begin() as connection:
        written = connection.execute(
            text("UPDATE catalog_attribute SET description = :stored WHERE variety_id = :id"),
            {"stored": description, "id": variety_id},
        )
        assert written.rowcount == 1


@pytest.mark.parametrize(
    ("stored", "read"),
    [
        ("Primera línea\n\nSegunda", "Primera línea\n\nSegunda"),
        ("Primera línea\r\nSegunda\n", "Primera línea\nSegunda"),
    ],
    ids=["as stored", "normalised"],
)
def test_all_reads_a_stored_description(
    client: TestClient, engine: Engine, stored: str, read: str
) -> None:
    variety_id = _saved_variety(client, engine)
    _describe(engine, variety_id, stored)

    with Session(engine) as session:
        attributes = SqlCatalogAttributes(session, BUSINESS_ID).all()[variety_id]

    assert attributes.description == ProductDescription(read)


def _stored_description(engine: Engine, variety_id: int) -> str | None:
    """The column as it is: `all()` would normalise it on the way out."""
    with Session(engine) as session:
        return (
            session.scalars(
                select(CatalogAttributeRow).where(CatalogAttributeRow.variety_id == variety_id)
            )
            .one()
            .description
        )


GIVEN = pytest.mark.parametrize(
    ("given", "stored"),
    [(ProductDescription("The one given"), "The one given"), (None, None)],
    ids=["a value", "none"],
)


@GIVEN
def test_put_on_a_variety_with_no_row_stores_the_description_it_is_given(
    client: TestClient, engine: Engine, given: ProductDescription | None, stored: str | None
) -> None:
    variety_id = _variety_id(client)
    attributes = CatalogAttributes.of(True, None, None, None, description="Only carried")

    with Session(engine) as session:
        SqlCatalogAttributes(session, BUSINESS_ID).put(variety_id, attributes, given)
        session.commit()

    assert _stored_description(engine, variety_id) == stored


def test_put_on_a_variety_with_no_row_stores_no_description(
    client: TestClient, engine: Engine
) -> None:
    variety_id = _variety_id(client)

    with Session(engine) as session:
        repo = SqlCatalogAttributes(session, BUSINESS_ID)
        repo.put(
            variety_id,
            CatalogAttributes.of(True, None, None, None, description="Never written"),
            Keep.KEEP,
        )
        session.commit()

    with Session(engine) as session:
        row = session.scalars(
            select(CatalogAttributeRow).where(CatalogAttributeRow.variety_id == variety_id)
        ).one()
        assert row.description is None


@pytest.mark.parametrize(
    "carried", [None, "Another description"], ids=["carrying none", "carrying another"]
)
def test_put_over_a_row_with_a_description_leaves_the_description_as_it_was(
    client: TestClient, engine: Engine, carried: str | None
) -> None:
    variety_id = _saved_variety(client, engine)
    _describe(engine, variety_id, "Primera línea\nSegunda")

    with Session(engine) as session:
        repo = SqlCatalogAttributes(session, BUSINESS_ID)
        attributes = CatalogAttributes.of(False, None, 100, "dulce", description=carried)
        repo.put(variety_id, attributes, Keep.KEEP)
        session.commit()

    with Session(engine) as session:
        row = session.scalars(
            select(CatalogAttributeRow).where(CatalogAttributeRow.variety_id == variety_id)
        ).one()
        assert (row.is_shown, row.emoji, row.indica_share, row.aroma) == (False, None, 100, "dulce")
        assert row.description == "Primera línea\nSegunda"


@GIVEN
def test_put_over_a_row_stores_the_description_it_is_given(
    client: TestClient, engine: Engine, given: ProductDescription | None, stored: str | None
) -> None:
    variety_id = _saved_variety(client, engine)
    _describe(engine, variety_id, "Stored before")
    attributes = CatalogAttributes.of(True, None, None, None, description="Only carried")

    with Session(engine) as session:
        SqlCatalogAttributes(session, BUSINESS_ID).put(variety_id, attributes, given)
        session.commit()

    assert _stored_description(engine, variety_id) == stored

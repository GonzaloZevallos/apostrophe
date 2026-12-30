"""`write_variety_attributes` over the real SQL adapters: what it does with each choice for
the Product description, which no route can make yet."""

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session

from app.catalog.adapters.sql_attributes import SqlCatalogAttributes
from app.catalog.adapters.sql_catalog_varieties import SqlCatalogVarieties
from app.catalog.adapters.tables import CatalogAttributeRow
from app.catalog.application.errors import CatalogVarietyArchived, CatalogVarietyNotFound
from app.catalog.application.set_variety_attributes import write_variety_attributes
from app.catalog.domain.errors import DescriptionTooLong
from tests.fakes.archive import archive_by_hand

# `client` opens the first (and, in these tests, only) business on a fresh engine.
BUSINESS_ID = 1


def _variety_id(client: TestClient) -> int:
    variety: int = client.post("/api/products", json={"name": "Described"}).json()["id"]
    return variety


def _write(
    session: Session,
    variety_id: int,
    description: str | None,
    *,
    shown: bool = True,
    emoji: str | None = "🌿",
    indica_share: int | None = 50,
    aroma: str | None = "cítrico",
) -> None:
    """The session is the use case's transaction: nothing but the use case commits it."""
    write_variety_attributes(
        SqlCatalogVarieties(session, BUSINESS_ID),
        SqlCatalogAttributes(session, BUSINESS_ID),
        session,
        variety_id,
        shown,
        emoji,
        indica_share,
        aroma,
        description,
    )


def _stored(engine: Engine, variety_id: int) -> tuple[object, ...] | None:
    """The row's five columns as they are, read in a session of its own."""
    with Session(engine) as session:
        row = session.scalars(
            select(CatalogAttributeRow).where(CatalogAttributeRow.variety_id == variety_id)
        ).one_or_none()
        if row is None:
            return None
        return (row.is_shown, row.emoji, row.indica_share, row.aroma, row.description)


def _save_described(engine: Engine, variety_id: int) -> None:
    with Session(engine) as session:
        _write(session, variety_id, "Stored before")


def test_text_is_stored_normalised(client: TestClient, engine: Engine) -> None:
    variety_id = _variety_id(client)

    with Session(engine) as session:
        _write(session, variety_id, "  Primera línea\r\n\r\nSegunda\rTercera \n")

    assert _stored(engine, variety_id) == (
        True,
        "🌿",
        50,
        "cítrico",
        "Primera línea\n\nSegunda\nTercera",
    )


@pytest.mark.parametrize("cleared", [None, " \r\n\t "], ids=["none", "blank text"])
def test_none_and_blank_text_clear_a_stored_description(
    client: TestClient, engine: Engine, cleared: str | None
) -> None:
    variety_id = _variety_id(client)
    _save_described(engine, variety_id)

    with Session(engine) as session:
        _write(session, variety_id, cleared)

    assert _stored(engine, variety_id) == (True, "🌿", 50, "cítrico", None)


@pytest.mark.parametrize(
    ("target", "refusal", "message"),
    [
        ("usable", DescriptionTooLong, "a product description has at most 500 characters"),
        ("unknown", CatalogVarietyNotFound, "no variety 999999 in the catalog"),
        ("archived", CatalogVarietyArchived, "variety {} is archived"),
    ],
)
def test_a_refused_call_stores_nothing(
    client: TestClient,
    engine: Engine,
    target: str,
    refusal: type[Exception],
    message: str,
) -> None:
    """The unknown and the archived Product are refused as such, although the description
    is too long too. The session commits after the refusal, so that anything written
    before it would be found."""
    saved_id = _variety_id(client)
    _save_described(engine, saved_id)
    if target == "archived":
        archive_by_hand(engine, saved_id)
    variety_id = 999_999 if target == "unknown" else saved_id

    with Session(engine) as session:
        with pytest.raises(refusal) as refused:
            _write(
                session,
                variety_id,
                "x" * 501,
                shown=False,
                emoji="🍪",
                indica_share=90,
                aroma="dulce",
            )
        session.commit()

    assert str(refused.value) == message.format(variety_id)
    assert _stored(engine, saved_id) == (True, "🌿", 50, "cítrico", "Stored before")
    if target == "unknown":
        assert _stored(engine, variety_id) is None

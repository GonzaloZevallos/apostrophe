"""Every Catalog price carries its Product's unit abbreviation: a unit Product through the
real `SqlProducts`, read through `GET /catalog` and written out by Publish."""

from __future__ import annotations

from fastapi.testclient import TestClient
from sqlalchemy import text
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session

from app.products.adapters.sql_products import SqlProducts
from app.products.domain.product import Product, ProductName
from app.shared.unit import Unit
from tests.fakes.telegram import FakeTelegram

TOKEN = "123456789:token-units"
PRICE_LINE = "• Price: $2.000/u"


def _unit_product_with_price_and_stock(client: TestClient, engine: Engine) -> int:
    # No route chooses a Unit yet, so the unit Product goes in through the real adapter.
    with Session(engine) as session:
        business_id = int(session.execute(text("SELECT id FROM business")).scalar_one())
        added = SqlProducts(session, business_id).add(
            Product(name=ProductName("Sticker"), unit=Unit.UNIT)
        )
        session.commit()
    assert added.id is not None
    priced = client.post(
        f"/api/products/{added.id}/prices",
        json={"effective_from": "2026-01-01", "list_price": 2_000},
    )
    assert priced.status_code == 201, priced.text
    stocked = client.post(
        "/stock/entries",
        json={"product_id": added.id, "origin": "opening_stock", "quantity": "50"},
    )
    assert stocked.status_code == 201, stocked.text
    return added.id


def test_the_catalog_writes_a_unit_products_price_with_its_abbreviation(
    client: TestClient, engine: Engine
) -> None:
    _unit_product_with_price_and_stock(client, engine)

    text_ = client.get("/catalog").json()["text"]

    assert PRICE_LINE in text_
    assert "per gram" not in text_


def test_publish_sends_the_unit_products_price_with_its_abbreviation(
    client: TestClient, engine: Engine, telegram: FakeTelegram
) -> None:
    _unit_product_with_price_and_stock(client, engine)
    tested = client.post(
        "/pinned-catalog/test",
        json={"token": TOKEN, "own_chat": "111", "channel_chat": "@canal"},
    )
    assert tested.status_code == 200, tested.text

    published = client.post("/pinned-catalog/publish")

    assert published.status_code == 200, published.text
    sent = [call[3] for call in telegram.calls if call[0] == "send" and call[2] == "@canal"]
    assert len(sent) == 1
    assert PRICE_LINE in sent[0]

"""`GET /api/catalog/products/{product_id}/text` (docs/product/product-catalog-text.md),
through `TestClient`: one Product's Catalog block, or the state that says why there is none.
"""

from dataclasses import replace
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import text
from sqlalchemy.engine import Engine

from app.settings import Settings
from app.shared.language import ENGLISH, TEST_LOCALE, Language
from tests.conftest import SETTINGS
from tests.fakes.archive import archive_by_hand
from tests.fixture_locales import MARK, build_fixture_locales

GERMAN = Language("de")


@pytest.fixture
def settings(request: pytest.FixtureRequest, tmp_path: Path) -> Settings:
    """With the fixture locales; a test may force a language through an indirect param."""
    return replace(
        SETTINGS,
        selectable_languages=(ENGLISH, GERMAN),
        locales_dir=build_fixture_locales(tmp_path),
        forced_language=getattr(request, "param", None),
    )


def _product(client: TestClient, name: str) -> int:
    response = client.post("/api/products", json={"name": name})
    assert response.status_code == 201, response.text
    product: int = response.json()["id"]
    return product


def _price(
    client: TestClient,
    product: int,
    *,
    effective_from: str = "2026-01-01",
    list_price: int = 11_000,
    bulk_price: int | None = None,
    bulk_minimum: str | None = None,
    vip_price: int | None = None,
) -> None:
    response = client.post(
        f"/api/products/{product}/prices",
        json={
            "effective_from": effective_from,
            "list_price": list_price,
            "bulk_price": bulk_price,
            "bulk_minimum": bulk_minimum,
            "vip_price": vip_price,
        },
    )
    assert response.status_code == 201, response.text


def _move(client: TestClient, product: int, origin: str, quantity: str) -> None:
    response = client.post(
        "/stock/entries",
        json={"product_id": product, "origin": origin, "quantity": quantity},
    )
    assert response.status_code == 201, response.text


def _offered(client: TestClient, name: str) -> int:
    product = _product(client, name)
    _price(client, product)
    _move(client, product, "opening_stock", "50")
    return product


def _read(client: TestClient, product: int) -> dict[str, Any]:
    response = client.get(f"/api/catalog/products/{product}/text")
    assert response.status_code == 200, response.text
    body: dict[str, Any] = response.json()
    return body


GELATO = "Gelato\n• Price: $11.000/g"


def test_a_product_with_price_and_stock_gives_its_block(client: TestClient) -> None:
    product = _offered(client, "Gelato")
    _offered(client, "Another one")

    assert _read(client, product) == {"state": "in", "text": GELATO}


def test_low_stock_counts_as_stock(client: TestClient) -> None:
    product = _product(client, "Gelato")
    _price(client, product)
    _move(client, product, "opening_stock", "5")
    threshold = client.put(f"/stock/products/{product}/threshold", json={"quantity": "50"})
    assert threshold.json()["status"] == "low", threshold.text

    assert _read(client, product) == {"state": "in", "text": GELATO}


@pytest.mark.parametrize(
    ("priced", "movements", "state"),
    [
        (False, ["50"], "no_price"),
        (False, [], "no_price"),
        (True, ["10", "-10"], "sold_out"),
        (True, [], "no_entries"),
    ],
    ids=["no price", "neither price nor stock", "sold out", "no stock movements"],
)
def test_without_an_offer_the_text_is_null_and_the_state_says_why(
    client: TestClient, priced: bool, movements: list[str], state: str
) -> None:
    product = _product(client, "Gelato")
    if priced:
        _price(client, product)
    for quantity in movements:
        origin = "adjustment" if quantity.startswith("-") else "opening_stock"
        _move(client, product, origin, quantity)

    assert _read(client, product) == {"state": state, "text": None}


def _attributes(
    client: TestClient,
    product: int,
    *,
    shown: bool = True,
    emoji: str | None = None,
    indica_share: int | None = None,
    aroma: str | None = None,
) -> None:
    response = client.put(
        f"/catalog/products/{product}",
        json={"shown": shown, "emoji": emoji, "indica_share": indica_share, "aroma": aroma},
    )
    assert response.status_code == 200, response.text


def _switch(client: TestClient, *, bulk: bool, vip: bool = False) -> None:
    response = client.put(
        "/pricing-settings", json={"is_bulk_pricing": bulk, "is_vip_customers": vip}
    )
    assert response.status_code == 200, response.text


def _catalog_block(client: TestClient, name: str) -> str:
    """The block of the only Product the Catalog offers, header and footer blanked, without
    the app's marks around the name."""
    blanked = client.put("/catalog/header-footer", json={"header": "", "footer": ""})
    assert blanked.status_code == 200, blanked.text
    catalog_text: str = client.get("/catalog").json()["text"]
    return catalog_text.replace(f"**{name}**", name, 1)


@pytest.mark.parametrize(
    ("settings", "stored", "aroma_line"),
    [
        (None, "en", "• Aroma/flavor: **Citrus**"),
        (TEST_LOCALE, "en", None),
        (None, "de", "• Aroma/flavor: **Citrus**"),
    ],
    indirect=["settings"],
    ids=["en", "en-XA", "de"],
)
@pytest.mark.parametrize("is_bulk_pricing", [True, False], ids=["bulk", "no bulk"])
@pytest.mark.parametrize("filled", [True, False], ids=["every attribute", "none"])
def test_the_text_is_the_catalog_block_without_the_apps_marks(
    client: TestClient,
    stored: str,
    aroma_line: str | None,
    is_bulk_pricing: bool,
    filled: bool,
) -> None:
    changed = client.put("/business/language", json={"language": stored})
    assert changed.status_code == 200, changed.text
    name = "Gel*ato **x**"
    product = _product(client, name)
    _switch(client, bulk=True)
    _price(client, product, bulk_price=10_000, bulk_minimum="10")
    _switch(client, bulk=is_bulk_pricing)
    _move(client, product, "opening_stock", "50")
    if filled:
        _attributes(client, product, emoji="\U0001f352", indica_share=60, aroma="**Citrus**")

    text = _read(client, product)["text"]

    assert text == _catalog_block(client, name)
    assert name in text
    assert MARK not in text
    assert ("$10.000" in text) is is_bulk_pricing
    if filled and aroma_line is not None:
        assert aroma_line in text
    if filled and aroma_line is None:
        assert "**Citrus**" in text and "Aroma/flavor" not in text


def test_a_stored_catalog_language_leaves_the_text_as_in_the_catalog(client: TestClient) -> None:
    product = _offered(client, "Gelato")
    stored = client.put(
        "/catalog/header-footer",
        json={"header": "", "footer": "", "catalog_language": "spanish"},
    )
    assert stored.json()["catalog_language"] == "spanish", stored.text

    assert _read(client, product)["text"] == _catalog_block(client, "Gelato")


def test_a_hidden_product_gives_its_text_and_stays_hidden(client: TestClient) -> None:
    product = _offered(client, "Gelato")
    _attributes(client, product, shown=False, indica_share=60)

    answer = _read(client, product)

    catalog = client.get("/catalog").json()
    assert [(row["shown"], row["state"]) for row in catalog["products"]] == [(False, "hidden")]
    _attributes(client, product, indica_share=60)
    assert answer == {"state": "in", "text": _catalog_block(client, "Gelato")}


def _describe(engine: Engine, product: int, description: str) -> None:
    """No route accepts a description, so a test writes the column of a row already saved."""
    with engine.begin() as connection:
        written = connection.execute(
            text("UPDATE catalog_attribute SET description = :stored WHERE variety_id = :id"),
            {"stored": description, "id": product},
        )
        assert written.rowcount == 1


DESCRIPTION = "Grown **indoors**.\n\nSmall batch."


def test_a_stored_description_ends_the_text_as_it_ends_the_catalog_block(
    client: TestClient, engine: Engine
) -> None:
    product = _offered(client, "Gelato")
    _attributes(client, product)
    _describe(engine, product, DESCRIPTION)

    answer = _read(client, product)

    assert answer == {"state": "in", "text": f"{GELATO}\n{DESCRIPTION}"}
    assert answer["text"] == _catalog_block(client, "Gelato")


def test_a_hidden_product_gives_its_description_and_keeps_it_out_of_the_catalog(
    client: TestClient, engine: Engine
) -> None:
    product = _offered(client, "Gelato")
    _offered(client, "Another one")
    _attributes(client, product, shown=False)
    _describe(engine, product, DESCRIPTION)

    assert _read(client, product) == {"state": "in", "text": f"{GELATO}\n{DESCRIPTION}"}
    catalog_text = client.get("/catalog").json()["text"]
    assert "Another one" in catalog_text
    assert "Gelato" not in catalog_text
    assert DESCRIPTION not in catalog_text


def test_a_hidden_product_with_no_price_says_no_price(client: TestClient) -> None:
    product = _product(client, "Gelato")
    _attributes(client, product, shown=False)

    assert _read(client, product) == {"state": "no_price", "text": None}


def test_an_archived_product_is_refused_as_archived(client: TestClient, engine: Engine) -> None:
    product = _offered(client, "Gelato")
    archive_by_hand(engine, product)

    response = client.get(f"/api/catalog/products/{product}/text")

    assert response.status_code == 404
    assert response.json()["code"] == "variety.archived"


def test_unknown_and_foreign_products_are_not_found_alike(
    client: TestClient, other_client: TestClient, engine: Engine
) -> None:
    foreign = _offered(other_client, "Theirs")
    foreign_archived = _offered(other_client, "Theirs, archived")
    archive_by_hand(engine, foreign_archived)

    responses = [
        client.get(f"/api/catalog/products/{product}/text")
        for product in (999_999, foreign, foreign_archived)
    ]

    assert [response.status_code for response in responses] == [404, 404, 404]
    assert [response.json()["code"] for response in responses] == ["variety.not_found"] * 3
    assert len({tuple(sorted(response.json())) for response in responses}) == 1


def test_the_vip_price_is_never_in_the_text(client: TestClient) -> None:
    product = _product(client, "Gelato")
    _switch(client, bulk=True, vip=True)
    _price(client, product, bulk_price=10_000, bulk_minimum="10", vip_price=9_000)
    _move(client, product, "opening_stock", "50")

    assert _read(client, product)["text"] == f"{GELATO}\n• From 10 g: $10.000/g"


def test_a_change_of_price_shows_in_the_next_answer(client: TestClient) -> None:
    product = _offered(client, "Gelato")
    assert _read(client, product)["text"] == GELATO

    _price(client, product, effective_from="2026-02-01", list_price=12_000)

    assert _read(client, product)["text"] == "Gelato\n• Price: $12.000/g"


def test_a_change_of_stock_shows_in_the_next_answer(client: TestClient) -> None:
    product = _offered(client, "Gelato")
    assert _read(client, product)["state"] == "in"

    _move(client, product, "adjustment", "-50")

    assert _read(client, product) == {"state": "sold_out", "text": None}

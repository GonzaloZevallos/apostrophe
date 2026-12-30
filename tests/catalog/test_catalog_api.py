"""Behaviour seams for the catalog API (CONTEXT.md: Catalog), through `TestClient` with
the movable clock: which varieties qualify today (PRD success criterion 2), that a
refusal never echoes what was typed (CODING_STANDARDS §9), and that a new business
opens with its default header and footer already there.
"""

import json
import logging
from typing import Any

import pytest
from fastapi.testclient import TestClient
from httpx2 import Response
from sqlalchemy import text
from sqlalchemy.engine import Engine

from tests.fakes.archive import archive_by_hand

TODAY = "2026-10-02"


def _variety(client: TestClient, name: str) -> int:
    variety: int = client.post("/api/products", json={"name": name}).json()["id"]
    return variety


def _price(client: TestClient, variety_id: int) -> None:
    response = client.post(
        f"/api/products/{variety_id}/prices",
        json={"effective_from": "2026-01-01", "list_price": 11_000},
    )
    assert response.status_code == 201, response.text


def _stock(client: TestClient, variety_id: int, quantity: str) -> None:
    response = client.post(
        "/stock/entries",
        json={"product_id": variety_id, "origin": "opening_stock", "quantity": quantity},
    )
    assert response.status_code == 201, response.text


def _draw(client: TestClient, variety_id: int, quantity: str) -> None:
    response = client.post(
        "/stock/entries",
        json={"product_id": variety_id, "origin": "adjustment", "quantity": f"-{quantity}"},
    )
    assert response.status_code == 201, response.text


def _state_of(client: TestClient, variety_id: int) -> str:
    catalog = client.get("/catalog").json()
    matches = [v for v in catalog["products"] if v["product_id"] == variety_id]
    assert len(matches) == 1
    state: str = matches[0]["state"]
    return state


@pytest.mark.parametrize(
    ("shown", "priced", "stocked", "expected"),
    [
        (False, True, True, "hidden"),
        (True, False, True, "no_price"),
        (True, True, False, "no_entries"),
        (True, True, True, "in"),
    ],
    ids=["hidden", "no_price", "no_entries", "in"],
)
def test_inclusion_matrix(
    client: TestClient, shown: bool, priced: bool, stocked: bool, expected: str
) -> None:
    variety_id = _variety(client, f"Matrix {expected}")
    if priced:
        _price(client, variety_id)
    if stocked:
        _stock(client, variety_id, "50")
    put = client.put(
        f"/catalog/products/{variety_id}",
        json={"shown": shown, "emoji": None, "indica_share": None, "aroma": None},
    )
    assert put.status_code == 200, put.text

    assert _state_of(client, variety_id) == expected


def test_low_stock_still_qualifies_as_in(client: TestClient) -> None:
    """The PRD's inclusion metric: 'a variety with low stock still appears'. Stock's own
    `low` status (below its threshold, but still above zero) must still read as `in`,
    never compared to grams by the catalog itself."""
    variety_id = _variety(client, "Matrix low")
    _price(client, variety_id)
    _stock(client, variety_id, "5")
    threshold = client.put(f"/stock/products/{variety_id}/threshold", json={"quantity": "50"})
    assert threshold.status_code == 200, threshold.text
    assert threshold.json()["status"] == "low", threshold.text

    assert _state_of(client, variety_id) == "in"
    catalog = client.get("/catalog").json()
    assert catalog["text"] is not None and "Matrix low" in catalog["text"]


def test_sold_out_state_when_stock_was_drawn_down_to_zero(client: TestClient) -> None:
    variety_id = _variety(client, "Matrix sold out")
    _price(client, variety_id)
    _stock(client, variety_id, "10")
    _draw(client, variety_id, "10")

    assert _state_of(client, variety_id) == "sold_out"


def test_only_in_varieties_qualify_for_the_text(client: TestClient) -> None:
    in_variety = _variety(client, "Qualifies")
    _price(client, in_variety)
    _stock(client, in_variety, "50")
    hidden_variety = _variety(client, "Hidden one")
    _price(client, hidden_variety)
    _stock(client, hidden_variety, "50")
    client.put(
        f"/catalog/products/{hidden_variety}",
        json={"shown": False, "emoji": None, "indica_share": None, "aroma": None},
    )

    catalog = client.get("/catalog").json()

    assert catalog["text"] is not None
    assert "Qualifies" in catalog["text"]
    assert "Hidden one" not in catalog["text"]


def _catalog_text(client: TestClient) -> str:
    catalog_text: str | None = client.get("/catalog").json()["text"]
    assert catalog_text is not None
    return catalog_text


def _describe(engine: Engine, variety_id: int, description: str) -> None:
    """No route accepts a description, so a test writes the column of a row already saved."""
    with engine.begin() as connection:
        written = connection.execute(
            text("UPDATE catalog_attribute SET description = :stored WHERE variety_id = :id"),
            {"stored": description, "id": variety_id},
        )
        assert written.rowcount == 1


def test_a_stored_description_ends_its_products_block_in_the_catalog_text(
    client: TestClient, other_client: TestClient, engine: Engine
) -> None:
    variety_id = _variety(client, "Described")
    _price(client, variety_id)
    _stock(client, variety_id, "50")
    saved = client.put(
        f"/catalog/products/{variety_id}",
        json={"shown": True, "emoji": None, "indica_share": 50, "aroma": "dulce"},
    )
    assert saved.status_code == 200, saved.text
    blanked = client.put("/catalog/header-footer", json={"header": "", "footer": ""})
    assert blanked.status_code == 200, blanked.text
    theirs = _variety(other_client, "Theirs")
    _price(other_client, theirs)
    _stock(other_client, theirs, "50")
    before = _catalog_text(client)
    theirs_before = _catalog_text(other_client)

    _describe(engine, variety_id, "First line\nSecond line")

    assert _catalog_text(client) == before + "\nFirst line\nSecond line"
    theirs_after = _catalog_text(other_client)
    assert theirs_after == theirs_before
    assert "First line" not in theirs_after


def test_a_description_never_puts_a_product_into_the_catalog_text(
    client: TestClient, engine: Engine
) -> None:
    qualifying = _variety(client, "Qualifies")
    _price(client, qualifying)
    _stock(client, qualifying, "50")
    hidden = _variety(client, "Hidden one")
    archived = _variety(client, "Archived one")
    unpriced = _variety(client, "Unpriced one")
    out_of_stock = _variety(client, "Out of stock one")
    for variety_id in (hidden, archived, out_of_stock):
        _price(client, variety_id)
    for variety_id in (hidden, archived, unpriced):
        _stock(client, variety_id, "50")
    described = {
        hidden: "Text of the hidden one",
        archived: "Text of the archived one",
        unpriced: "Text of the unpriced one",
        out_of_stock: "Text of the out of stock one",
    }
    for variety_id, description in described.items():
        saved = client.put(
            f"/catalog/products/{variety_id}",
            json={
                "shown": variety_id != hidden,
                "emoji": None,
                "indica_share": None,
                "aroma": None,
            },
        )
        assert saved.status_code == 200, saved.text
        _describe(engine, variety_id, description)
    archive_by_hand(engine, archived)

    catalog_text = _catalog_text(client)

    assert "Qualifies" in catalog_text
    for description in described.values():
        assert description not in catalog_text


def test_nothing_qualifies_answers_a_null_text(client: TestClient) -> None:
    catalog = client.get("/catalog").json()

    assert catalog["text"] is None


@pytest.mark.parametrize(
    ("path", "body", "needle"),
    [
        (
            "/catalog/header-footer",
            {"header": "x" * 501, "footer": ""},
            "x" * 501,
        ),
        (
            "/catalog/header-footer",
            {"header": "", "footer": "y" * 501},
            "y" * 501,
        ),
    ],
    ids=["header_too_long", "footer_too_long"],
)
def test_a_too_long_header_or_footer_is_refused_without_echoing_it(
    client: TestClient, path: str, body: dict[str, Any], needle: str
) -> None:
    response = client.put(path, json=body)

    assert response.status_code == 422, response.text
    assert needle not in response.text


def _save_header_footer(client: TestClient, **extra: str | None) -> dict[str, Any]:
    response = client.put(
        "/catalog/header-footer", json={"header": "Hola", "footer": "Chau", **extra}
    )
    assert response.status_code == 200, response.text
    body: dict[str, Any] = response.json()
    return body


def test_the_catalog_language_is_stored_kept_when_not_given_and_switched_back(
    client: TestClient,
) -> None:
    assert _save_header_footer(client, catalog_language="spanish")["catalog_language"] == "spanish"
    assert _save_header_footer(client)["catalog_language"] == "spanish"
    assert _save_header_footer(client, catalog_language=None)["catalog_language"] == "spanish"
    assert client.get("/catalog").json()["catalog_language"] == "spanish"

    assert _save_header_footer(client, catalog_language="english")["catalog_language"] == "english"
    assert client.get("/catalog").json()["catalog_language"] == "english"


def _stored_header_footer(engine: Engine) -> tuple[str, str, str]:
    with engine.connect() as connection:
        header, footer, language = connection.execute(
            text("SELECT header, footer, catalog_language FROM catalog_header_footer")
        ).one()
    return header, footer, language


def _store_by_hand(engine: Engine, catalog_language: str) -> None:
    with engine.begin() as connection:
        connection.execute(
            text("UPDATE catalog_header_footer SET catalog_language = :value"),
            {"value": catalog_language},
        )


def test_every_answer_that_returns_the_catalog_carries_the_catalog_language(
    client: TestClient,
) -> None:
    variety_id = _variety(client, "Carries it")
    saved = _save_header_footer(client, catalog_language="spanish")

    read = client.get("/catalog")
    product = client.put(
        f"/catalog/products/{variety_id}",
        json={"shown": True, "emoji": None, "indica_share": None, "aroma": None},
    )

    assert product.status_code == 200, product.text
    assert [
        saved["catalog_language"],
        read.json()["catalog_language"],
        product.json()["catalog_language"],
    ] == ["spanish", "spanish", "spanish"]


def test_an_unknown_catalog_language_is_refused_and_changes_nothing(
    client: TestClient, engine: Engine
) -> None:
    _save_header_footer(client, catalog_language="spanish")

    response = client.put(
        "/catalog/header-footer",
        json={"header": "Otro", "footer": "Otro", "catalog_language": "french"},
    )

    assert response.status_code == 422, response.text
    assert response.json()["code"] == "RequestInvalid"
    assert _stored_header_footer(engine) == ("Hola", "Chau", "spanish")


@pytest.mark.parametrize(
    ("header", "footer", "code"),
    [
        ("x" * 501, "", "catalog.header_too_long"),
        ("", "y" * 501, "catalog.footer_too_long"),
    ],
    ids=["header_too_long", "footer_too_long"],
)
def test_a_refused_header_or_footer_leaves_the_stored_catalog_language(
    client: TestClient, engine: Engine, header: str, footer: str, code: str
) -> None:
    _save_header_footer(client, catalog_language="spanish")

    response = client.put(
        "/catalog/header-footer",
        json={"header": header, "footer": footer, "catalog_language": "english"},
    )

    assert response.status_code == 422, response.text
    assert response.json()["code"] == code
    assert _stored_header_footer(engine) == ("Hola", "Chau", "spanish")


def test_saving_the_catalog_language_never_changes_another_businesss(
    client: TestClient, other_client: TestClient
) -> None:
    _save_header_footer(client, catalog_language="spanish")

    assert client.get("/catalog").json()["catalog_language"] == "spanish"
    assert other_client.get("/catalog").json()["catalog_language"] == "english"


def test_reading_the_catalog_over_a_corrupt_catalog_language_raises(
    client: TestClient, engine: Engine
) -> None:
    _store_by_hand(engine, "klingon")

    with pytest.raises(ValueError, match="'klingon' is not a valid CatalogLanguageChoice"):
        client.get("/catalog")


def test_a_save_without_a_language_over_a_corrupt_one_raises_and_changes_nothing(
    client: TestClient, engine: Engine
) -> None:
    _save_header_footer(client)
    _store_by_hand(engine, "klingon")

    with pytest.raises(ValueError, match="'klingon' is not a valid CatalogLanguageChoice"):
        client.put("/catalog/header-footer", json={"header": "Otro", "footer": "Otro"})

    assert _stored_header_footer(engine) == ("Hola", "Chau", "klingon")


def test_a_save_naming_a_language_replaces_a_corrupt_one(
    client: TestClient, engine: Engine
) -> None:
    _store_by_hand(engine, "klingon")

    saved = _save_header_footer(client, catalog_language="spanish")

    assert saved["catalog_language"] == "spanish"
    assert _stored_header_footer(engine) == ("Hola", "Chau", "spanish")


def test_an_invalid_emoji_is_refused_without_echoing_the_aroma(client: TestClient) -> None:
    variety_id = _variety(client, "Echo check")

    response = client.put(
        f"/catalog/products/{variety_id}",
        json={
            "shown": True,
            "emoji": "not an emoji",
            "indica_share": None,
            "aroma": "a very specific aroma marker",
        },
    )

    assert response.status_code == 422, response.text
    assert response.json()["code"] == "catalog.emoji_invalid"
    assert "a very specific aroma marker" not in response.text
    assert "not an emoji" not in response.text


def test_an_out_of_range_indica_share_is_refused(client: TestClient) -> None:
    variety_id = _variety(client, "Share check")

    response = client.put(
        f"/catalog/products/{variety_id}",
        json={"shown": True, "emoji": None, "indica_share": 101, "aroma": None},
    )

    assert response.status_code == 422, response.text
    assert response.json()["code"] == "catalog.indica_share_invalid"


def test_setting_attributes_of_a_missing_variety_answers_404(client: TestClient) -> None:
    response = client.put(
        "/catalog/products/999999",
        json={"shown": True, "emoji": None, "indica_share": None, "aroma": None},
    )

    assert response.status_code == 404, response.text
    assert response.json()["code"] == "catalog.variety_not_found"


def test_a_new_business_opens_with_both_openings_in_one_commit(client: TestClient) -> None:
    """`CompositeOpening` (ADR-0006) must run `ExpenseCategoriesOpening` and
    `CatalogHeaderFooterOpening` together, inside `accept_invitation`'s single commit:
    a new business has its four default expense categories and its default catalog
    header and footer already there, with no catalog attribute rows."""
    catalog = client.get("/catalog").json()
    categories = client.get("/expense-categories").json()

    assert catalog["header"] == "\U0001f33f **CATALOG** \U0001f33f"
    assert catalog["footer"] == "\U0001f4e9 Questions and orders by private message."
    assert catalog["products"] == []
    assert len(categories) == 4


def test_a_business_only_ever_sees_its_own_catalog(
    client: TestClient, other_client: TestClient
) -> None:
    variety_id = _variety(client, "Only mine")
    _price(client, variety_id)
    _stock(client, variety_id, "50")
    client.put(
        f"/catalog/products/{variety_id}",
        json={"shown": True, "emoji": None, "indica_share": 60, "aroma": "cítrico"},
    )
    client.put("/catalog/header-footer", json={"header": "Mi negocio", "footer": "Gracias"})

    mine = client.get("/catalog").json()
    other = other_client.get("/catalog").json()

    assert mine["header"] == "Mi negocio"
    assert mine["text"] is not None and "Only mine" in mine["text"]
    assert other["header"] != "Mi negocio"
    assert other["text"] is None
    assert all(v["name"] != "Only mine" for v in other["products"])


def test_an_archived_variety_is_absent_from_the_catalog_text_and_the_list(
    client: TestClient, engine: Engine
) -> None:
    kept = _variety(client, "Kept")
    gone = _variety(client, "Gone")
    for variety_id in (kept, gone):
        _price(client, variety_id)
        _stock(client, variety_id, "20")
    assert "Gone" in client.get("/catalog").json()["text"]
    archive_by_hand(engine, gone)

    catalog = client.get("/catalog").json()

    assert "Gone" not in catalog["text"]
    assert "Kept" in catalog["text"]
    assert [v["product_id"] for v in catalog["products"]] == [kept]


def test_the_attributes_of_an_archived_variety_cannot_be_edited(
    client: TestClient, engine: Engine
) -> None:
    gone = _variety(client, "Gone")
    archive_by_hand(engine, gone)

    response = client.put(
        f"/catalog/products/{gone}",
        json={"shown": True, "emoji": None, "indica_share": None, "aroma": None},
    )

    assert response.status_code == 404
    assert response.json()["code"] == "variety.archived"


def test_the_attributes_of_a_missing_variety_keep_the_catalog_refusal(
    client: TestClient,
) -> None:
    response = client.put(
        "/catalog/products/9999",
        json={"shown": True, "emoji": None, "indica_share": None, "aroma": None},
    )

    assert (response.status_code, response.json()["code"]) == (404, "catalog.variety_not_found")


def _set_attributes(client: TestClient, variety_id: int, body: dict[str, Any]) -> None:
    response = client.put(f"/catalog/products/{variety_id}", json=body)
    assert response.status_code == 200, response.text


def test_archived_lists_only_archived_varieties_with_their_stored_attributes_by_name(
    client: TestClient, engine: Engine
) -> None:
    live = _variety(client, "Live")
    zeta = _variety(client, "Zeta")
    alfa = _variety(client, "Alfa")
    plain = _variety(client, "Mate")
    _set_attributes(
        client, zeta, {"shown": False, "emoji": "🌿", "indica_share": 70, "aroma": "Cítrico"}
    )
    for variety_id in (zeta, alfa, plain):
        archive_by_hand(engine, variety_id)

    response = client.get("/catalog/archived")

    assert response.status_code == 200
    assert response.json() == [
        {
            "product_id": alfa,
            "name": "Alfa",
            "shown": True,
            "emoji": None,
            "indica_share": None,
            "aroma": None,
            "description": None,
        },
        {
            "product_id": plain,
            "name": "Mate",
            "shown": True,
            "emoji": None,
            "indica_share": None,
            "aroma": None,
            "description": None,
        },
        {
            "product_id": zeta,
            "name": "Zeta",
            "shown": False,
            "emoji": "🌿",
            "indica_share": 70,
            "aroma": "Cítrico",
            "description": None,
        },
    ]
    assert live not in [row["product_id"] for row in response.json()]


def test_archived_is_an_empty_list_when_nothing_is_archived(client: TestClient) -> None:
    _variety(client, "Live")

    response = client.get("/catalog/archived")

    assert response.status_code == 200
    assert response.json() == []


DESCRIPTION = "First line\nSecond line\n\nAfter a blank line"


def _description_on(client: TestClient, path: str, variety_id: int) -> str | None:
    """The `description` one of the two Catalog reads answers for a Product it lists."""
    body = client.get(path).json()
    rows = body if path == "/catalog/archived" else body["products"]
    (row,) = [r for r in rows if r["product_id"] == variety_id]
    description: str | None = row["description"]
    return description


def _listed_on(client: TestClient) -> tuple[list[int], list[int]]:
    live = [r["product_id"] for r in client.get("/catalog").json()["products"]]
    archived = [r["product_id"] for r in client.get("/catalog/archived").json()]
    return live, archived


_NOTHING_SET: dict[str, Any] = {"shown": True, "emoji": None, "indica_share": None, "aroma": None}


def test_the_catalog_returns_a_stored_description_as_stored(
    client: TestClient, engine: Engine
) -> None:
    variety_id = _variety(client, "Described")
    _set_attributes(client, variety_id, _NOTHING_SET)
    _describe(engine, variety_id, DESCRIPTION)

    assert _description_on(client, "/catalog", variety_id) == DESCRIPTION


def test_an_archived_products_stored_description_is_returned_as_stored(
    client: TestClient, engine: Engine
) -> None:
    variety_id = _variety(client, "Described")
    _set_attributes(client, variety_id, _NOTHING_SET)
    _describe(engine, variety_id, DESCRIPTION)
    archive_by_hand(engine, variety_id)

    assert _description_on(client, "/catalog/archived", variety_id) == DESCRIPTION


def test_a_product_with_no_description_reads_a_null_one_on_both_reads(client: TestClient) -> None:
    """With and without an attributes row, the key is there and null."""
    no_row = _variety(client, "No row")
    no_description = _variety(client, "No description")
    _set_attributes(client, no_description, _NOTHING_SET)

    for variety_id in (no_row, no_description):
        assert _description_on(client, "/catalog", variety_id) is None

    for variety_id in (no_row, no_description):
        archived = client.post(f"/api/products/{variety_id}/archive")
        assert archived.status_code == 200, archived.text
        assert _description_on(client, "/catalog/archived", variety_id) is None


def test_a_description_follows_its_product_through_archive_restore_and_delete(
    client: TestClient, engine: Engine
) -> None:
    variety_id = _variety(client, "Described")
    _set_attributes(client, variety_id, _NOTHING_SET)
    _describe(engine, variety_id, DESCRIPTION)

    archived = client.post(f"/api/products/{variety_id}/archive")

    assert archived.status_code == 200, archived.text
    assert _listed_on(client) == ([], [variety_id])
    assert _description_on(client, "/catalog/archived", variety_id) == DESCRIPTION

    restored = client.post(f"/api/products/{variety_id}/restore")

    assert restored.status_code == 200, restored.text
    assert _listed_on(client) == ([variety_id], [])
    assert _description_on(client, "/catalog", variety_id) == DESCRIPTION

    deleted = client.delete(f"/api/products/{variety_id}")

    assert deleted.status_code == 204, deleted.text
    assert _listed_on(client) == ([], [])


def test_saving_the_other_attributes_answers_the_stored_description(
    client: TestClient, engine: Engine
) -> None:
    variety_id = _variety(client, "Described")
    _set_attributes(client, variety_id, _NOTHING_SET)
    _describe(engine, variety_id, DESCRIPTION)

    saved = client.put(
        f"/catalog/products/{variety_id}",
        json={"shown": False, "emoji": "🌿", "indica_share": 30, "aroma": "dulce"},
    )

    assert saved.status_code == 200, saved.text
    (row,) = saved.json()["products"]
    assert (row["aroma"], row["description"]) == ("dulce", DESCRIPTION)
    assert _description_on(client, "/catalog", variety_id) == DESCRIPTION


def _put_description(client: TestClient, variety_id: int, description: object) -> Response:
    return client.put(
        f"/catalog/products/{variety_id}", json={**_NOTHING_SET, "description": description}
    )


def test_the_route_saves_a_description_in_normalised_form(client: TestClient) -> None:
    variety_id = _variety(client, "Described")

    saved = _put_description(client, variety_id, " \r\n**Bold** line\r\nsecond\r\rthird  \n")

    assert saved.status_code == 200, saved.text
    assert _description_on(client, "/catalog", variety_id) == "**Bold** line\nsecond\n\nthird"


def _product_row(client: TestClient, variety_id: int) -> dict[str, Any]:
    rows: list[dict[str, Any]] = client.get("/catalog").json()["products"]
    (row,) = [r for r in rows if r["product_id"] == variety_id]
    return row


# Every other attribute differs from `_NOTHING_SET`, so a refusal that stored any shows.
_CHANGED: dict[str, Any] = {"shown": False, "emoji": "🌿", "indica_share": 30, "aroma": "dulce"}


def _put_raw_description(client: TestClient, variety_id: int, as_json: str) -> Response:
    """`as_json` goes into the body byte for byte: the client cannot encode a lone
    surrogate, nor would it send an emoji as two escapes."""
    body = json.dumps({**_CHANGED, "description": "TYPED"}).replace('"TYPED"', as_json)
    return client.put(
        f"/catalog/products/{variety_id}",
        content=body.encode("ascii"),
        headers={"Content-Type": "application/json"},
    )


@pytest.mark.parametrize(
    "sent",
    ['"secreto \\ud800"', '["secreto"]', '{"secreto": 1}', "4815162342"],
    ids=["lone_surrogate", "list", "object", "number"],
)
def test_a_malformed_description_is_refused_the_same_for_every_product(
    client: TestClient, sent: str
) -> None:
    variety_id = _variety(client, "Described")
    assert _put_description(client, variety_id, "Kept").status_code == 200
    before = _product_row(client, variety_id)

    existing = _put_raw_description(client, variety_id, sent)
    unknown = _put_raw_description(client, 9999, sent)

    assert (existing.status_code, unknown.status_code) == (422, 422)
    assert existing.json() == unknown.json()
    assert existing.json()["code"] == "RequestInvalid"
    assert [error["loc"] for error in existing.json()["detail"]] == [["body", "description"]]
    for echoed in ("secreto", "ud800", "4815162342"):
        assert echoed not in existing.text
    assert _product_row(client, variety_id) == before


def test_an_omitted_description_keeps_the_stored_one(client: TestClient) -> None:
    described = _variety(client, "Described")
    bare = _variety(client, "Bare")
    assert _put_description(client, described, "Kept").status_code == 200

    for variety_id in (described, bare):
        _set_attributes(client, variety_id, _CHANGED)

    assert _product_row(client, described)["description"] == "Kept"
    assert _product_row(client, bare)["description"] is None


@pytest.mark.parametrize("sent", [None, "", " \r\n\t "], ids=["null", "empty", "blank"])
def test_a_null_or_blank_description_clears_the_stored_one(
    client: TestClient, sent: str | None
) -> None:
    variety_id = _variety(client, "Described")
    assert _put_description(client, variety_id, "Gone soon").status_code == 200

    cleared = _put_description(client, variety_id, sent)

    assert cleared.status_code == 200, cleared.text
    assert _product_row(client, variety_id)["description"] is None


# Trimmed away before the 500 are counted, so the sent text is longer than the stored one.
_AT_THE_LIMIT = "  " + "ñ" * 499 + "🌿" + "\r\n"
_OVER_THE_LIMIT = "z" * 501


def test_a_description_of_500_code_points_is_saved_and_one_of_501_refused_whole(
    client: TestClient,
) -> None:
    variety_id = _variety(client, "Described")
    saved = _put_description(client, variety_id, _AT_THE_LIMIT)
    assert saved.status_code == 200, saved.text
    assert _product_row(client, variety_id)["description"] == "ñ" * 499 + "🌿"
    before = _product_row(client, variety_id)

    refused = client.put(
        f"/catalog/products/{variety_id}", json={**_CHANGED, "description": _OVER_THE_LIMIT}
    )

    assert refused.status_code == 422, refused.text
    assert refused.json()["code"] == "catalog.description_too_long"
    assert "zzz" not in refused.text
    assert _product_row(client, variety_id) == before


@pytest.mark.parametrize("sent", ["short", _OVER_THE_LIMIT], ids=["short", "too_long"])
def test_an_archived_product_refuses_a_description_of_any_length(
    client: TestClient, engine: Engine, sent: str
) -> None:
    variety_id = _variety(client, "Described")
    assert _put_description(client, variety_id, "Kept").status_code == 200
    archive_by_hand(engine, variety_id)

    refused = _put_description(client, variety_id, sent)

    assert (refused.status_code, refused.json()["code"]) == (404, "variety.archived")
    assert sent not in refused.text
    assert _description_on(client, "/catalog/archived", variety_id) == "Kept"


def test_an_emoji_sent_as_two_escapes_is_saved(client: TestClient) -> None:
    variety_id = _variety(client, "Described")

    saved = _put_raw_description(client, variety_id, '"\\ud83d\\ude00"')

    assert saved.status_code == 200, saved.text
    assert _product_row(client, variety_id)["description"] == "\U0001f600"


def test_no_log_line_carries_a_description(
    client: TestClient, caplog: pytest.LogCaptureFixture
) -> None:
    variety_id = _variety(client, "Described")
    caplog.set_level(logging.DEBUG)

    saved = _put_description(client, variety_id, "secreto guardado")
    too_long = _put_description(client, variety_id, "secreto " * 80)
    malformed = _put_raw_description(client, variety_id, '"secreto \\ud800"')

    assert [r.status_code for r in (saved, too_long, malformed)] == [200, 422, 422]
    assert caplog.records, "nothing was captured, so nothing was checked"
    assert "secreto" not in caplog.text

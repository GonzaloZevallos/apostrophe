"""What the catalog text is written in: the stored Catalog language alone. `spanish` gets the
Spanish layout; `english` is English, or the operator's forced language, whatever the
business's stored app language (docs/adr/0050). `GET /catalog`, the attribute and
header/footer PUTs, Test it / Publish, the upkeep after a write and the Ticker's start-of-day
run, over fixture locales (`en`, `en-XA`, a generated `de`), with real adapters and the fake
Telegram port."""

from __future__ import annotations

import logging
from dataclasses import replace
from datetime import date, timedelta
from pathlib import Path
from typing import Any

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import select, text
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session

from app.accounts.adapters.tables import BusinessRow
from app.clock import business_day
from app.main import create_app
from app.pinned_catalog.adapters.safe_upkeep import run_upkeep_safely
from app.pinned_catalog.adapters.ticker import _tick as run_tick
from app.pinned_catalog.application.sync_all import sync_all_published
from app.settings import Settings
from app.shared.language import ENGLISH, TEST_LOCALE, Language
from tests.conftest import SETTINGS, TEST_HASHER, MovableClock, open_business, signed_in
from tests.fakes.telegram import FakeTelegram
from tests.fixture_locales import MARK, build_fixture_locales

GERMAN = Language("de")


@pytest.fixture
def settings(tmp_path: Path) -> Settings:
    return replace(
        SETTINGS,
        selectable_languages=(ENGLISH, GERMAN),
        locales_dir=build_fixture_locales(tmp_path),
    )


def _qualifying_variety(client: TestClient, name: str) -> int:
    variety: int = client.post("/api/products", json={"name": name}).json()["id"]
    priced = client.post(
        f"/api/products/{variety}/prices",
        json={"effective_from": "2026-01-01", "list_price": 11_000},
    )
    assert priced.status_code == 201, priced.text
    stocked = client.post(
        "/stock/entries",
        json={"product_id": variety, "origin": "opening_stock", "quantity": "50"},
    )
    assert stocked.status_code == 201, stocked.text
    return variety


def _attributes(client: TestClient, variety: int) -> dict[str, Any]:
    response = client.put(
        f"/catalog/products/{variety}",
        json={"shown": True, "emoji": None, "indica_share": 60, "aroma": "Citrus"},
    )
    assert response.status_code == 200, response.text
    body: dict[str, Any] = response.json()
    return body


def _change_language(client: TestClient, tag: str) -> None:
    changed = client.put("/business/language", json={"language": tag})
    assert changed.status_code == 200, changed.text


def _text(client: TestClient) -> str:
    text: str = client.get("/catalog").json()["text"]
    return text


def _save(
    client: TestClient, language: str | None = None, header: str = "Hola", footer: str = "Chau"
) -> None:
    body = {"header": header, "footer": footer}
    if language is not None:
        body["catalog_language"] = language
    saved = client.put("/catalog/header-footer", json=body)
    assert saved.status_code == 200, saved.text


def _spanish_gelato(price: str = "$11.000 x g") -> str:
    return f"Hola\n\n\U0001f319 \u00cdNDICA\n\nGelato (60%)\n{price}\n\nChau"


def _english_source(price: str = "$11.000/g") -> str:
    """The English text as `GET /catalog` gives it, the name still in its markers."""
    return (
        "Hola\n\n**Gelato**\n\u2022 60% indica / 40% sativa\n\u2022 Aroma/flavor: Citrus\n"
        f"\u2022 Price: {price}\n\nChau"
    )


def _english_sent(price: str = "$11.000/g") -> str:
    """The English text as Telegram receives it."""
    return (
        "Hola\n\nGelato\n\u2022 60% indica / 40% sativa\n\u2022 Aroma/flavor: Citrus\n"
        f"\u2022 Price: {price}\n\nChau"
    )


def test_an_english_business_reads_english_whatever_its_stored_language(
    client: TestClient, other_client: TestClient
) -> None:
    for each in (client, other_client):
        _attributes(each, _qualifying_variety(each, "Gelato"))
        _save(each)
    _change_language(client, "de")

    assert _text(client) == _english_source()
    assert _text(other_client) == _english_source()


def test_the_puts_answer_with_the_text_the_next_get_gives(
    client: TestClient, other_client: TestClient
) -> None:
    for each, tag in ((client, "de"), (other_client, "en")):
        variety = _qualifying_variety(each, "Gelato")
        if tag == "de":
            _change_language(each, "de")
        saved = _attributes(each, variety)
        assert saved["text"] == _text(each)
        assert MARK not in saved["text"]
        header = each.put("/catalog/header-footer", json={"header": "Hi", "footer": "Bye"})
        assert header.json()["text"] == _text(each)
        assert MARK not in header.json()["text"]


def _publish(client: TestClient, token: str) -> None:
    tested = client.post(
        "/pinned-catalog/test",
        json={"token": token, "own_chat": "111", "channel_chat": "@canal"},
    )
    assert tested.status_code == 200, tested.text
    published = client.post("/pinned-catalog/publish")
    assert published.status_code == 200, published.text


def _sent(telegram: FakeTelegram, kind: str, token: str) -> list[str]:
    return [call[3] for call in telegram.calls if call[0] == kind and call[1] == token]


TOKEN_DE = "123456789:token-de"
TOKEN_EN = "123456789:token-en"


def test_test_it_and_publish_send_english_for_a_german_stored_language(
    client: TestClient, telegram: FakeTelegram
) -> None:
    _attributes(client, _qualifying_variety(client, "Gelato"))
    _save(client)
    _change_language(client, "de")

    _publish(client, TOKEN_DE)

    assert _sent(telegram, "send", TOKEN_DE) == [_english_sent()] * 2


def test_the_upkeep_after_a_write_edits_in_english_for_a_german_stored_language(
    client: TestClient, telegram: FakeTelegram
) -> None:
    variety = _qualifying_variety(client, "Gelato")
    _attributes(client, variety)
    _save(client)
    _publish(client, TOKEN_DE)
    _change_language(client, "de")
    telegram.calls.clear()

    _new_price(client, variety, "2026-10-01")

    assert _sent(telegram, "edit", TOKEN_DE) == [_english_sent("$12.000/g")]


def test_a_language_change_leaves_the_text_and_calls_nothing_for_an_up_to_date_pin(
    client: TestClient, telegram: FakeTelegram
) -> None:
    _attributes(client, _qualifying_variety(client, "Gelato"))
    _save(client)
    _publish(client, TOKEN_DE)
    telegram.calls.clear()

    _change_language(client, "de")

    assert telegram.calls == []
    assert _text(client) == _english_source()
    status = client.get("/pinned-catalog/status").json()["status"]
    assert status["state"] == "up_to_date"
    assert client.post("/pinned-catalog/publish").status_code == 200


def _set_stored_language(engine: Engine, business_id: int, tag: str) -> None:
    with Session(engine) as session:
        session.get_one(BusinessRow, business_id).language = tag
        session.commit()


def _two_pinned_businesses(
    client: TestClient, other_client: TestClient, telegram: FakeTelegram
) -> None:
    for each, token in ((client, TOKEN_DE), (other_client, TOKEN_EN)):
        _attributes(each, _qualifying_variety(each, "Gelato"))
        _publish(each, token)
    telegram.calls.clear()


def _start_of_day(app: FastAPI, clock: MovableClock) -> None:
    clock.set(clock() + timedelta(days=1))
    run_tick(app.state, business_day(clock()))


def test_the_start_of_day_run_edits_in_english_for_a_german_stored_language(
    app: FastAPI,
    engine: Engine,
    clock: MovableClock,
    telegram: FakeTelegram,
    client: TestClient,
    other_client: TestClient,
) -> None:
    for each, token in ((client, TOKEN_DE), (other_client, TOKEN_EN)):
        variety = _qualifying_variety(each, "Gelato")
        _attributes(each, variety)
        _save(each)
        _publish(each, token)
        _new_price(each, variety, "2026-10-03")
    _set_stored_language(engine, 1, "de")
    telegram.calls.clear()

    _start_of_day(app, clock)

    assert _sent(telegram, "edit", TOKEN_DE) == [_english_sent("$12.000/g")]
    assert _sent(telegram, "edit", TOKEN_EN) == [_english_sent("$12.000/g")]


def test_the_forced_language_reaches_both_pins_and_changes_no_stored_language(
    engine: Engine,
    clock: MovableClock,
    telegram: FakeTelegram,
    settings: Settings,
    client: TestClient,
    other_client: TestClient,
) -> None:
    _two_pinned_businesses(client, other_client, telegram)
    _set_stored_language(engine, 1, "de")
    forced = create_app(
        replace(settings, forced_language=TEST_LOCALE),
        engine=engine,
        clock=clock,
        hasher=TEST_HASHER,
        telegram=telegram,
        upkeep_ticker=False,
    )

    _start_of_day(forced, clock)

    for token in (TOKEN_DE, TOKEN_EN):
        edits = _sent(telegram, "edit", token)
        assert len(edits) == 1
        assert "Aroma/flavor" not in edits[0]
        assert MARK not in edits[0]
    with Session(engine) as session:
        assert [row.language for row in session.scalars(select(BusinessRow))] == ["de", "en"]


def test_a_business_removed_between_the_listing_and_its_snapshot_calls_nothing(
    app: FastAPI, telegram: FakeTelegram, clock: MovableClock
) -> None:
    class Removed:
        def due(self, today: date) -> list[int]:
            return [999]

    sync_all_published(
        business_day(clock()),
        Removed(),
        lambda business_id: run_upkeep_safely(app.state, business_id, business_day(clock())),
    )

    assert telegram.calls == []


TOKEN_ES = "123456789:token-es"


def _new_price(client: TestClient, variety: int, effective_from: str, **bulk: object) -> None:
    priced = client.post(
        f"/api/products/{variety}/prices",
        json={"effective_from": effective_from, "list_price": 12_000, **bulk},
    )
    assert priced.status_code == 201, priced.text


def test_the_screen_test_it_publish_and_the_upkeep_give_the_same_spanish_layout(
    client: TestClient, telegram: FakeTelegram
) -> None:
    variety = _qualifying_variety(client, "Gelato")
    _attributes(client, variety)
    _save(client, "spanish")

    assert _text(client) == _spanish_gelato()
    _publish(client, TOKEN_ES)
    assert _sent(telegram, "send", TOKEN_ES) == [_spanish_gelato()] * 2
    telegram.calls.clear()

    _new_price(client, variety, "2026-10-01")

    assert _sent(telegram, "edit", TOKEN_ES) == [_spanish_gelato("$12.000 x g")]
    assert _text(client) == _spanish_gelato("$12.000 x g")


def _switch_bulk_price(client: TestClient, *, on: bool) -> None:
    switched = client.put(
        "/pricing-settings", json={"is_bulk_pricing": on, "is_vip_customers": False}
    )
    assert switched.status_code == 200, switched.text


def test_the_spanish_text_leaves_out_a_bulk_price_switched_off(client: TestClient) -> None:
    variety = _qualifying_variety(client, "Gelato")
    _attributes(client, variety)
    _switch_bulk_price(client, on=True)
    _new_price(client, variety, "2026-10-01", bulk_price=10_000, bulk_minimum="10")
    _save(client, "spanish")
    assert _text(client) == _spanish_gelato("$12.000 x g \u00b7 desde 10 g: $10.000")

    _switch_bulk_price(client, on=False)

    assert _text(client) == _spanish_gelato("$12.000 x g")


NOTHING_TO_OFFER_CASES = [("Hola", "Chau", "Hola\n\nChau"), ("", "", "Nothing to offer for now.")]


@pytest.mark.parametrize(("header", "footer", "sent"), NOTHING_TO_OFFER_CASES)
def test_nothing_to_offer_in_spanish_sends_only_the_sellers_lines_or_the_english_one(
    client: TestClient, telegram: FakeTelegram, header: str, footer: str, sent: str
) -> None:
    _save(client, "spanish", header, footer)

    assert client.get("/catalog").json()["text"] is None
    _publish(client, TOKEN_ES)

    assert _sent(telegram, "send", TOKEN_ES) == [sent] * 2


@pytest.mark.parametrize(
    ("stocked", "header", "footer", "screen", "sent"),
    [
        (True, "Hola", "Chau", _spanish_gelato(), _spanish_gelato()),
        *[(False, header, footer, None, sent) for header, footer, sent in NOTHING_TO_OFFER_CASES],
    ],
    ids=["with_a_product", "nothing_to_offer", "nothing_to_offer_and_blank"],
)
def test_the_forced_language_changes_no_spanish_text(
    engine: Engine,
    clock: MovableClock,
    telegram: FakeTelegram,
    settings: Settings,
    stocked: bool,
    header: str,
    footer: str,
    screen: str | None,
    sent: str,
) -> None:
    forced = create_app(
        replace(settings, forced_language=TEST_LOCALE),
        engine=engine,
        clock=clock,
        hasher=TEST_HASHER,
        telegram=telegram,
        upkeep_ticker=False,
    )
    with TestClient(forced) as http:
        client = signed_in(http, open_business(http, engine, clock, "Uno", "uno@example.com"))
        if stocked:
            _attributes(client, _qualifying_variety(client, "Gelato"))
        _save(client, "spanish", header, footer)

        assert client.get("/catalog").json()["text"] == screen
        _publish(client, TOKEN_ES)

    assert _sent(telegram, "send", TOKEN_ES) == [sent] * 2


@pytest.mark.parametrize(("header", "footer"), [("Hola", "Chau"), ("Buenas", "Saludos")])
def test_a_saved_catalog_language_edits_the_pin_once_with_no_post_or_new_test(
    client: TestClient, telegram: FakeTelegram, header: str, footer: str
) -> None:
    _attributes(client, _qualifying_variety(client, "Gelato"))
    _save(client)
    _publish(client, TOKEN_ES)
    telegram.calls.clear()

    _save(client, "spanish", header, footer)

    assert [call[0] for call in telegram.calls] == ["edit"]
    assert telegram.calls[0][3] == _text(client)
    assert "\u00cdNDICA" in telegram.calls[0][3]
    assert telegram.calls[0][3].startswith(header) and telegram.calls[0][3].endswith(footer)
    status = client.get("/pinned-catalog/status").json()["status"]
    assert status["state"] == "up_to_date"
    assert client.post("/pinned-catalog/publish").status_code == 200


def test_a_save_that_leaves_the_text_identical_makes_no_edit(
    client: TestClient, engine: Engine, telegram: FakeTelegram
) -> None:
    _save(client, "english", "", "")
    _publish(client, TOKEN_ES)
    assert client.get("/pinned-catalog/status").json()["status"]["state"] == "up_to_date"
    telegram.calls.clear()

    _save(client, "spanish", "", "")

    assert telegram.calls == []
    assert client.get("/pinned-catalog/status").json()["status"]["state"] == "up_to_date"
    assert client.get("/catalog").json()["catalog_language"] == "spanish"

    # `english` would add the nothing-to-offer line under the header.
    _save(client, header="Hola", footer="")

    assert [(call[0], call[3]) for call in telegram.calls] == [("edit", "Hola")]


def _set_catalog_language(engine: Engine, business_id: int, value: str) -> None:
    with engine.begin() as connection:
        connection.execute(
            text(
                "UPDATE catalog_header_footer SET catalog_language = :value "
                "WHERE business_id = :business_id"
            ),
            {"value": value, "business_id": business_id},
        )


def test_the_start_of_day_run_gives_each_business_its_own_catalog_language(
    app: FastAPI,
    engine: Engine,
    clock: MovableClock,
    telegram: FakeTelegram,
    client: TestClient,
    other_client: TestClient,
) -> None:
    for each, token in ((client, TOKEN_ES), (other_client, TOKEN_EN)):
        variety = _qualifying_variety(each, "Gelato")
        _attributes(each, variety)
        _save(each)
        _publish(each, token)
        _new_price(each, variety, "2026-10-03")
    _set_catalog_language(engine, 1, "spanish")
    telegram.calls.clear()

    _start_of_day(app, clock)

    assert _sent(telegram, "edit", TOKEN_ES) == [_spanish_gelato("$12.000 x g")]
    english = _sent(telegram, "edit", TOKEN_EN)
    assert len(english) == 1
    assert "\u2022 Price: $12.000/g" in english[0]
    assert "\u00cdNDICA" not in english[0]


SELLER_TEXT = ("Encabezado secreto", "Pie secreto", "Gelato")


def _published_with_seller_text(client: TestClient, telegram: FakeTelegram) -> int:
    header, footer, name = SELLER_TEXT
    variety = _qualifying_variety(client, name)
    _attributes(client, variety)
    _save(client, header=header, footer=footer)
    _publish(client, TOKEN_ES)
    telegram.calls.clear()
    return variety


def test_an_unknown_catalog_language_fails_the_screen_test_it_and_publish(
    client: TestClient,
    engine: Engine,
    telegram: FakeTelegram,
    caplog: pytest.LogCaptureFixture,
) -> None:
    _published_with_seller_text(client, telegram)
    _set_catalog_language(engine, 1, "klingon")
    unknown = "'klingon' is not a valid CatalogLanguageChoice"

    with caplog.at_level(logging.DEBUG):
        with pytest.raises(ValueError, match=unknown):
            client.get("/catalog")
        with pytest.raises(ValueError, match=unknown):
            client.post(
                "/pinned-catalog/test",
                json={"token": TOKEN_ES, "own_chat": "111", "channel_chat": "@canal"},
            )
        with pytest.raises(ValueError, match=unknown):
            client.post("/pinned-catalog/publish")

    assert telegram.calls == []
    assert not [each for each in SELLER_TEXT if each in caplog.text]


@pytest.mark.parametrize("stored", ["english", "klingon"])
def test_the_upkeep_edits_the_pin_after_a_price_change_unless_the_language_is_unknown(
    client: TestClient,
    engine: Engine,
    telegram: FakeTelegram,
    caplog: pytest.LogCaptureFixture,
    stored: str,
) -> None:
    variety = _published_with_seller_text(client, telegram)
    _set_catalog_language(engine, 1, stored)

    with caplog.at_level(logging.DEBUG):
        _new_price(client, variety, "2026-10-01")

    failures = [r.message for r in caplog.records if r.name == "apostrophe.pinned_catalog"]
    if stored == "english":
        assert [call[0] for call in telegram.calls] == ["edit"]
        assert failures == []
    else:
        assert telegram.calls == []
        assert failures == ["pinned catalog sync failed: ValueError"]
        assert not [each for each in SELLER_TEXT if each in caplog.text]

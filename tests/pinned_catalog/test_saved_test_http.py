"""`POST /pinned-catalog/test/saved` through `TestClient` with the real adapters: the only
send goes to the saved own chat, the Bot settings' row stays as it was, and neither the
answer nor a log line carries the token, the chat or the Catalog."""

from __future__ import annotations

import logging
from collections.abc import Callable, Sequence

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import text
from sqlalchemy.engine import Engine

from app.pinned_catalog.domain.errors import SendRefusal, TelegramRefused, TelegramUnreachable
from tests.fakes.telegram import FakeTelegram

URL = "/pinned-catalog/test/saved"
TOKEN = "123456789:top-secret-bot-token"
OWN_CHAT = "987654321"
CHANNEL = "@mi_canal_privado"
HEADER = "Encabezado secreto"
SENT = [(TOKEN, OWN_CHAT)]
Arrange = Callable[[TestClient, Engine, FakeTelegram], None]


def _test_it(client: TestClient, channel: str | None) -> None:
    tested = client.post(
        "/pinned-catalog/test",
        json={"token": TOKEN, "own_chat": OWN_CHAT, "channel_chat": channel},
    )
    assert tested.status_code == 200, tested.text


def _with_an_outdated_pin(client: TestClient, telegram: FakeTelegram) -> None:
    """Published, then the Catalog changed while Telegram could not be reached, so any
    write or channel call the route made would show."""
    _test_it(client, CHANNEL)
    published = client.post("/pinned-catalog/publish")
    assert published.status_code == 200, published.text
    telegram.fail_next(TelegramUnreachable(), "edit")
    changed = client.put("/catalog/header-footer", json={"header": HEADER, "footer": ""})
    assert changed.status_code == 200, changed.text
    telegram.calls.clear()


def _row(engine: Engine) -> list[dict[str, object]]:
    with engine.connect() as connection:
        rows = connection.execute(text("SELECT * FROM pinned_catalog")).mappings()
        return [dict(row) for row in rows]


def _assert_nothing_secret(answer: str, logged: str) -> None:
    for secret in (TOKEN, OWN_CHAT, HEADER):
        assert secret not in answer
        assert secret not in logged


def test_it_sends_the_catalog_to_the_saved_own_chat_and_writes_nothing(
    client: TestClient, engine: Engine, telegram: FakeTelegram, caplog: pytest.LogCaptureFixture
) -> None:
    _with_an_outdated_pin(client, telegram)
    before = _row(engine)

    with caplog.at_level(logging.DEBUG):
        response = client.post(URL, json={})

    assert response.status_code == 204, response.text
    [(method, token, chat, plain)] = telegram.calls
    assert (method, token, chat) == ("send", TOKEN, OWN_CHAT)
    assert HEADER in plain
    assert _row(engine) == before
    _assert_nothing_secret(response.text, caplog.text)


def _without(column: str) -> Arrange:
    """A missing saved setting the API cannot reach on a Business that has a pin."""

    def arrange(client: TestClient, engine: Engine, telegram: FakeTelegram) -> None:
        with engine.begin() as connection:
            connection.execute(text(f"UPDATE pinned_catalog SET {column} = NULL"))

    return arrange


def _add_products(client: TestClient, count: int, aroma: str) -> None:
    for index in range(count):
        product = client.post("/api/products", json={"name": f"V{index}"}).json()
        client.post(
            f"/api/products/{product['id']}/prices",
            json={"effective_from": "2026-01-01", "list_price": 9000},
        )
        client.post(
            "/stock/entries",
            json={"product_id": product["id"], "origin": "opening_stock", "quantity": "50"},
        )
        client.put(
            f"/catalog/products/{product['id']}",
            json={"shown": True, "emoji": None, "indica_share": None, "aroma": aroma},
        )


def _over_the_limit(client: TestClient, engine: Engine, telegram: FakeTelegram) -> None:
    """18 products with the longest aroma allowed take the text past Telegram's limit."""
    _add_products(client, 18, "a" * 200)
    telegram.calls.clear()


@pytest.mark.parametrize("products", [0, 1], ids=["empty-catalog", "one-product"])
def test_it_sends_the_text_publicar_posts_for_the_same_data(
    client: TestClient, telegram: FakeTelegram, products: int
) -> None:
    _add_products(client, products, "citrus")
    _test_it(client, CHANNEL)
    telegram.calls.clear()

    tested = client.post(URL, json={})
    published = client.post("/pinned-catalog/publish")

    assert tested.status_code == 204, tested.text
    assert published.status_code == 200, published.text
    own, channel = [call for call in telegram.calls if call[0] == "send"]
    assert (own[2], channel[2]) == (OWN_CHAT, CHANNEL)
    assert own[3] == channel[3]
    assert ("V0" in own[3]) == bool(products)


def _telegram_fails(failure: Exception) -> Arrange:
    def arrange(client: TestClient, engine: Engine, telegram: FakeTelegram) -> None:
        telegram.fail_next(failure, "send")

    return arrange


def _record_sends(telegram: FakeTelegram, monkeypatch: pytest.MonkeyPatch) -> list[tuple[str, str]]:
    """The token and chat of every send tried, refused ones included: the shared fake
    records only the calls that succeed."""
    tried: list[tuple[str, str]] = []
    send = telegram.send

    def record(token: str, chat: str, plain: str, spans: Sequence[tuple[int, int]]) -> int:
        tried.append((token, chat))
        return send(token, chat, plain, spans)

    monkeypatch.setattr(telegram, "send", record)
    return tried


@pytest.mark.parametrize(
    ("arrange", "code", "sends"),
    [
        (_without("token_ciphertext"), "token_required", []),
        (_without("own_chat"), "own_chat_required", []),
        (_over_the_limit, "too_long", []),
        (_telegram_fails(TelegramRefused(SendRefusal.TOKEN_INVALID)), "token_invalid", SENT),
        (
            _telegram_fails(TelegramRefused(SendRefusal.CHAT_NOT_STARTED)),
            "own_chat_not_started",
            SENT,
        ),
        (_telegram_fails(TelegramRefused(SendRefusal.CHAT_NOT_FOUND)), "own_chat_not_found", SENT),
        (_telegram_fails(TelegramRefused(SendRefusal.NO_RIGHTS)), "test_failed", SENT),
        (_telegram_fails(TelegramRefused(SendRefusal.OTHER)), "test_failed", SENT),
        (_telegram_fails(TelegramUnreachable()), "telegram_unreachable", SENT),
    ],
    ids=[
        "token_required",
        "own_chat_required",
        "too_long",
        "token_invalid",
        "own_chat_not_started",
        "own_chat_not_found",
        "no_rights",
        "other",
        "telegram_unreachable",
    ],
)
def test_each_refusal_answers_its_code_and_writes_and_sends_nothing(
    client: TestClient,
    engine: Engine,
    telegram: FakeTelegram,
    caplog: pytest.LogCaptureFixture,
    monkeypatch: pytest.MonkeyPatch,
    arrange: Arrange,
    code: str,
    sends: list[tuple[str, str]],
) -> None:
    _with_an_outdated_pin(client, telegram)
    arrange(client, engine, telegram)
    before = _row(engine)
    tried = _record_sends(telegram, monkeypatch)

    with caplog.at_level(logging.DEBUG):
        response = client.post(URL, json={})

    assert response.status_code == 422, response.text
    assert response.json()["code"] == f"pinned_catalog.{code}"
    assert tried == sends
    assert telegram.calls == []
    assert _row(engine) == before
    _assert_nothing_secret(response.text, caplog.text)


def test_it_succeeds_with_no_channel_saved(client: TestClient, telegram: FakeTelegram) -> None:
    _test_it(client, None)
    telegram.calls.clear()

    response = client.post(URL, json={})

    assert response.status_code == 204, response.text
    assert [call[:3] for call in telegram.calls] == [("send", TOKEN, OWN_CHAT)]


def test_a_request_body_cannot_change_the_token_the_chat_or_the_business(
    client: TestClient, other_client: TestClient, telegram: FakeTelegram
) -> None:
    _test_it(client, None)
    telegram.calls.clear()

    response = client.post(
        URL, json={"token": "1:another-token", "own_chat": "222", "business_id": 2}
    )

    assert response.status_code == 204, response.text
    assert [call[:3] for call in telegram.calls] == [("send", TOKEN, OWN_CHAT)]


def test_an_unknown_saved_catalog_language_fails_as_test_it_does(
    client: TestClient, engine: Engine, telegram: FakeTelegram
) -> None:
    _with_an_outdated_pin(client, telegram)
    with engine.begin() as connection:
        connection.execute(text("UPDATE catalog_header_footer SET catalog_language = 'klingon'"))
    before = _row(engine)

    with pytest.raises(ValueError, match="'klingon' is not a valid CatalogLanguageChoice"):
        client.post(URL, json={})

    assert telegram.calls == []
    assert _row(engine) == before

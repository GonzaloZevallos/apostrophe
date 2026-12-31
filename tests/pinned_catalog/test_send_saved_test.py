"""The `send_saved_test` use case with fakes: the text and bold are Publicar's own, the
refusals come in their order, and the Business's lock covers the read and the send."""

from __future__ import annotations

from collections.abc import Sequence
from dataclasses import dataclass, field
from datetime import UTC, date, datetime

import pytest

from app.pinned_catalog.application.channel_telegram import ChannelTelegram
from app.pinned_catalog.application.ports import (
    EditOutcome,
    PinFacts,
    PinSnapshot,
    SettingsSnapshot,
)
from app.pinned_catalog.application.push import BusinessLocks, push, send_saved_test
from app.pinned_catalog.domain.errors import OwnChatRequired, TokenRequired
from app.pinned_catalog.domain.status import PinFailure

BUSINESS = 7
TODAY = date(2026, 10, 2)
NOW = datetime(2026, 10, 2, 18, 0, tzinfo=UTC)
TOKEN = "123456789:top-secret-bot-token"
OWN_CHAT = "987654321"
CHANNEL = "@mi_canal_privado"

NO_PIN = PinFacts(
    message_id=None,
    message_chat=None,
    message_token_fingerprint=None,
    last_published_text=None,
    last_published_at=None,
    last_failure=None,
    last_checked_on=None,
)


@dataclass
class RecordingTelegram:
    """Keeps the `spans` of each call, which the shared `FakeTelegram` drops."""

    calls: list[tuple[str, str, str, str, list[tuple[int, int]]]] = field(default_factory=list)
    locks: BusinessLocks | None = None
    locked_during: list[bool] = field(default_factory=list)

    def send(self, token: str, chat: str, plain: str, spans: Sequence[tuple[int, int]]) -> int:
        if self.locks is not None:
            self.locked_during.append(self.locks.for_business(BUSINESS).locked())
        self.calls.append(("send", token, chat, plain, list(spans)))
        return 1

    def edit(
        self,
        token: str,
        chat: str,
        message_id: int,
        plain: str,
        spans: Sequence[tuple[int, int]],
    ) -> EditOutcome:
        self.calls.append(("edit", token, chat, plain, list(spans)))
        return "edited"

    def pin(self, token: str, chat: str, message_id: int) -> None:
        self.calls.append(("pin", token, chat, str(message_id), []))


@dataclass
class FakeSnapshots:
    text: str
    token: str | None = TOKEN
    own_chat: str | None = OWN_CHAT
    channel_chat: str | None = CHANNEL
    locks: BusinessLocks | None = None
    locked_during: list[bool] = field(default_factory=list)

    def snapshot(self, business_id: int, today: date) -> PinSnapshot:
        if self.locks is not None:
            self.locked_during.append(self.locks.for_business(business_id).locked())
        settings = SettingsSnapshot(
            token=self.token,
            token_fingerprint=None if self.token is None else "fingerprint",
            token_saved_on=None if self.token is None else TODAY,
            own_chat=self.own_chat,
            channel_chat=self.channel_chat,
        )
        return PinSnapshot(settings=settings, pin=NO_PIN, text=self.text)


class IgnoringRecorder:
    def record(
        self,
        business_id: int,
        expected_token_fingerprint: str | None,
        expected_channel_chat: str | None,
        *,
        message_id: int | None,
        message_chat: str | None,
        message_token_fingerprint: str | None,
        last_published_text: str | None,
        last_published_at: datetime | None,
        last_failure: PinFailure | None,
        last_checked_on: date | None,
    ) -> None:
        pass


@pytest.mark.parametrize(
    "text",
    ["**Hoy** \U0001f36c\n**Gelato** $9.000", "**Nothing to offer for now.**"],
    ids=["varieties", "empty-catalog"],
)
def test_the_own_chat_gets_the_text_and_bold_that_publicar_posts(text: str) -> None:
    snapshots = FakeSnapshots(text)
    published, tested = RecordingTelegram(), RecordingTelegram()

    push(
        ChannelTelegram(published),
        snapshots,
        IgnoringRecorder(),
        BusinessLocks(),
        BUSINESS,
        "publish",
        TODAY,
        NOW,
    )
    send_saved_test(tested, snapshots, BusinessLocks(), BUSINESS, TODAY)

    _, _, _, plain, spans = published.calls[0]
    assert spans
    assert tested.calls == [("send", TOKEN, OWN_CHAT, plain, spans)]


@pytest.mark.parametrize(
    ("token", "own_chat", "refusal"),
    [
        (None, None, TokenRequired),
        (None, OWN_CHAT, TokenRequired),
        (TOKEN, None, OwnChatRequired),
        (TOKEN, "", OwnChatRequired),
    ],
    ids=["neither", "no-token", "no-own-chat", "blank-own-chat"],
)
def test_a_missing_saved_setting_is_refused_token_first_and_sends_nothing(
    token: str | None, own_chat: str | None, refusal: type[Exception]
) -> None:
    telegram = RecordingTelegram()
    snapshots = FakeSnapshots("Hoy", token=token, own_chat=own_chat)

    with pytest.raises(refusal):
        send_saved_test(telegram, snapshots, BusinessLocks(), BUSINESS, TODAY)

    assert telegram.calls == []


def test_the_lock_is_held_while_reading_and_sending_then_released() -> None:
    locks = BusinessLocks()
    telegram = RecordingTelegram(locks=locks)
    snapshots = FakeSnapshots("Hoy", locks=locks)

    send_saved_test(telegram, snapshots, locks, BUSINESS, TODAY)

    assert snapshots.locked_during == [True]
    assert telegram.locked_during == [True]
    assert not locks.for_business(BUSINESS).locked()


def test_the_lock_is_released_after_a_refusal() -> None:
    locks = BusinessLocks()

    with pytest.raises(OwnChatRequired):
        send_saved_test(
            RecordingTelegram(), FakeSnapshots("Hoy", own_chat=None), locks, BUSINESS, TODAY
        )

    assert not locks.for_business(BUSINESS).locked()

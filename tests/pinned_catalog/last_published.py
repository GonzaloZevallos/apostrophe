"""Test-only: puts a Pinned catalog's Last published text back to an older wording.

It exists only for the #1363 rollout case (a Pinned catalog whose stored text still holds the
old gram-worded bulk line) and goes away with that test."""

from __future__ import annotations

from collections.abc import Callable
from datetime import date
from typing import cast

from fastapi import FastAPI
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session

from app.catalog.application.ports import (
    CatalogLanguage,
    CatalogMoneyFormat,
    CatalogPricingSettings,
    CatalogWordsSource,
)
from app.pinned_catalog.adapters.sql_recorder import SqlPinRecorder
from app.pinned_catalog.adapters.sql_snapshot import SqlPinSnapshots
from app.pinned_catalog.adapters.token_cipher import TokenCipher


def _snapshots(app: FastAPI) -> SqlPinSnapshots:
    state = app.state
    return SqlPinSnapshots(
        cast(Engine, state.engine),
        cast(TokenCipher, state.pinned_catalog_cipher),
        cast(Callable[[Session, int], CatalogPricingSettings], state.catalog_pricing_settings),
        cast(Callable[[Session, int], CatalogMoneyFormat], state.catalog_money_format),
        cast(CatalogWordsSource, state.catalog_words),
        cast(Callable[[Session], CatalogLanguage], state.catalog_language),
    )


def stored_text(app: FastAPI, business_id: int, today: date) -> str | None:
    """The Last published text the Pinned catalog holds now."""
    return _snapshots(app).snapshot(business_id, today).pin.last_published_text


def replace_last_published_text(app: FastAPI, business_id: int, today: date, text: str) -> None:
    """Reads the pin facts through `SqlPinSnapshots.snapshot`, writes them back through
    `SqlPinRecorder.record` changing only `last_published_text`, then reads the text back and
    asserts it is the one stored, so the caller's test cannot pass for the wrong reason."""
    snapshot = _snapshots(app).snapshot(business_id, today)
    facts = snapshot.pin
    SqlPinRecorder(cast(Engine, app.state.engine)).record(
        business_id,
        snapshot.settings.token_fingerprint,
        snapshot.settings.channel_chat,
        message_id=facts.message_id,
        message_chat=facts.message_chat,
        message_token_fingerprint=facts.message_token_fingerprint,
        last_published_text=text,
        last_published_at=facts.last_published_at,
        last_failure=facts.last_failure,
        last_checked_on=facts.last_checked_on,
    )
    assert stored_text(app, business_id, today) == text

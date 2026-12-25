"""An unexpected API failure leaves one Error record and sends the marker: through
`TestClient`, and through `record_failure` and `route_templates` themselves."""

import json
from collections.abc import Iterator
from dataclasses import replace
from datetime import timedelta
from pathlib import Path
from typing import Any, NoReturn

import pytest
from fastapi import APIRouter, FastAPI
from fastapi.testclient import TestClient

from app.accounts.application import invitations
from app.accounts.domain.session_token import SESSION_LIFETIME
from app.error_records.adapters.api_failures import (
    MARKER_HEADER,
    RouteUnderTwoPrefixes,
    route_templates,
)
from app.error_records.adapters.file_store import FileErrorRecords
from app.error_records.domain.record import ErrorRecord
from app.money_format.application.apply_money_format import ApplyMoneyFormat
from app.money_format.domain.rescale import RescaleCheckFailed
from app.settings import Settings
from app.shared.money import MoneyNotRepresentable
from app.stock.application import manage_entries, manage_reasons
from tests.conftest import FRONT_HEADERS, NOW, SETTINGS, MovableClock


def boom(*args: object, **kwargs: object) -> NoReturn:
    raise ValueError("boom")


@pytest.fixture
def records_dir(tmp_path: Path) -> Path:
    return tmp_path / "records"


@pytest.fixture
def settings(records_dir: Path) -> Settings:
    return replace(SETTINGS, error_records_dir=records_dir)


@pytest.fixture
def money_scale() -> int:
    """What a failure leaves does not depend on the scale amounts are stored at."""
    return 2


@pytest.fixture
def failing(app: FastAPI, client: TestClient) -> Iterator[TestClient]:
    """The signed-in client, answering a server error instead of raising it."""
    with TestClient(app, raise_server_exceptions=False, headers=client.headers) as test_client:
        yield test_client


def records(directory: Path) -> list[dict[str, Any]]:
    return [
        json.loads(line)
        for file in sorted(directory.glob("errors-*.jsonl"))
        for line in file.read_text(encoding="ascii").splitlines()
    ]


def kinds_places_routes(directory: Path) -> list[tuple[str, str, str]]:
    return [(r["kind"], r["place"], r["route"]) for r in records(directory)]


def assert_marked_500(answer: Any) -> None:
    assert (answer.status_code, answer.text) == (500, "Internal Server Error")
    assert answer.headers["content-type"] == "text/plain; charset=utf-8"
    assert MARKER_HEADER in answer.headers


def test_a_failure_with_a_session_leaves_one_record_with_the_full_template(
    failing: TestClient, records_dir: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(manage_entries, "get_entry", boom)

    assert_marked_500(failing.get("/stock/entries/7"))

    assert kinds_places_routes(records_dir) == [
        ("ValueError", "app.stock.adapters.router.get_entry", "/stock/entries/{stock_entry_id}")
    ]


def test_a_failure_without_a_session_leaves_one_record(
    app: FastAPI, records_dir: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(invitations, "look_up_invitation", boom)

    with TestClient(app, raise_server_exceptions=False, headers=FRONT_HEADERS) as anonymous:
        assert_marked_500(anonymous.get("/invitations/a-token"))

    assert kinds_places_routes(records_dir) == [
        ("ValueError", "app.accounts.adapters.router.look_up_invitation", "/invitations/{token}")
    ]


def not_whole(*args: object, **kwargs: object) -> NoReturn:
    raise MoneyNotRepresentable("the amount is not a whole number of units")


def test_the_money_500_leaves_one_record_and_sends_the_marker(
    failing: TestClient, records_dir: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(manage_entries, "get_entry", not_whole)

    answer = failing.get("/stock/entries/7")

    assert answer.status_code == 500
    assert answer.json() == {
        "detail": "the amount is not a whole number of units",
        "code": "money.not_representable",
    }
    assert MARKER_HEADER in answer.headers
    assert kinds_places_routes(records_dir) == [
        (
            "MoneyNotRepresentable",
            "app.stock.adapters.router.get_entry",
            "/stock/entries/{stock_entry_id}",
        )
    ]


def test_the_money_422_neither_records_nor_marks(
    failing: TestClient, records_dir: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(manage_reasons, "add_reason", not_whole)

    answer = failing.post("/api/withdrawal-reasons", json={"name": "Gift"})

    assert answer.status_code == 422, answer.text
    assert MARKER_HEADER not in answer.headers
    assert records(records_dir) == []


def test_a_store_that_fails_leaves_the_answer_the_same(
    failing: TestClient, records_dir: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(manage_entries, "get_entry", boom)
    monkeypatch.setattr(FileErrorRecords, "append", boom)

    assert_marked_500(failing.get("/stock/entries/7"))

    assert records(records_dir) == []


def rescale_fails(*args: object, **kwargs: object) -> NoReturn:
    raise RescaleCheckFailed


def test_refusals_and_expired_sessions_and_unknown_pages_leave_nothing(
    failing: TestClient,
    records_dir: Path,
    clock: MovableClock,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(ApplyMoneyFormat, "execute", rescale_fails)

    rescale = failing.put("/api/money-format", json={"symbol": "$", "decimals": 2})
    answers = [
        rescale,
        failing.get("/stock/entries/999999"),
        failing.post("/api/withdrawal-reasons", json={}),
        failing.get("/no-such-page"),
    ]
    clock.set(clock() + SESSION_LIFETIME + timedelta(seconds=1))
    answers.append(failing.get("/stock/entries/7"))

    assert [answer.status_code for answer in answers] == [500, 404, 422, 404, 401]
    assert [MARKER_HEADER in answer.headers for answer in answers] == [False] * 5
    assert records(records_dir) == []


def test_every_template_of_the_app_has_the_shape_an_error_record_accepts(app: FastAPI) -> None:
    templates = set(app.state.route_templates.values())

    assert {"/health", "/stock/entries/{stock_entry_id}", "/invitations/{token}"} <= templates
    for template in templates:
        ErrorRecord(NOW, "unknown", "ValueError", "app.main.run", template)


def not_reached() -> None:
    pass


def test_one_route_under_two_prefixes_fails_while_the_map_is_built() -> None:
    shared = APIRouter()
    shared.add_api_route("/things", not_reached)
    app = FastAPI()
    app.include_router(shared, prefix="/one")
    app.include_router(shared, prefix="/two")

    with pytest.raises(RouteUnderTwoPrefixes, match="one route is served under two prefixes"):
        route_templates(app.routes)

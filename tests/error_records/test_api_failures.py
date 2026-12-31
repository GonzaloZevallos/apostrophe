"""An unexpected API failure leaves one Error record and sends the marker: through
`TestClient`, and through `record_failure` and `route_templates` themselves."""

import asyncio
import json
import logging
from base64 import b64encode
from collections.abc import Iterator
from dataclasses import replace
from datetime import timedelta
from pathlib import Path
from types import SimpleNamespace
from typing import Any, NoReturn, cast

import pytest
from fastapi import APIRouter, FastAPI
from fastapi.testclient import TestClient
from httpx2 import Response
from sqlalchemy.engine import Engine
from starlette.types import Receive, Send

from app.accounts.application import invitations
from app.accounts.domain.session_token import SESSION_LIFETIME
from app.error_records.adapters.api_failures import (
    MARKER_HEADER,
    PASS_THROUGH,
    RouteUnderTwoPrefixes,
    record_failure,
    route_templates,
)
from app.error_records.adapters.file_store import FileErrorRecords
from app.error_records.domain.record import ErrorRecord, InvalidErrorRecord
from app.http_errors import Refused
from app.main import create_app
from app.money_format.application.apply_money_format import ApplyMoneyFormat
from app.money_format.domain.rescale import RescaleCheckFailed
from app.money_route import MoneyJsonRoute
from app.pinned_catalog.adapters import upkeep_trigger
from app.product_photo.adapters import router as photo_router
from app.product_photo.adapters.limited_body_route import LimitedBodyRoute
from app.products.adapters.schemas import ProductOut
from app.settings import Settings
from app.shared.money import MoneyNotRepresentable
from app.shared.unit import Unit
from app.static_spa import FrontNavigation, SpaStatic
from app.stock.adapters.schemas import ReasonOut
from app.stock.application import manage_entries, manage_reasons
from tests.conftest import (
    CLIENT_EMAIL,
    FRONT_HEADERS,
    NOW,
    SETTINGS,
    TEST_HASHER,
    MovableClock,
    add_product,
    open_business,
    signed_in,
)
from tests.fakes.telegram import FakeTelegram
from tests.product_photo.conftest import picture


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
    with TestClient(
        app, raise_server_exceptions=False, headers=dict(client.headers)
    ) as test_client:
        yield test_client


def records(directory: Path) -> list[dict[str, Any]]:
    return [
        json.loads(line)
        for file in sorted(directory.glob("errors-*.jsonl"))
        for line in file.read_text(encoding="ascii").splitlines()
    ]


def kinds_places_routes(directory: Path) -> list[tuple[str, str, str]]:
    return [(r["kind"], r["place"], r["route"]) for r in records(directory)]


def assert_marked_500(answer: Response) -> None:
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
    monkeypatch.setattr(manage_reasons, "add_reason", not_whole)  # a write: the money 422

    rescale = failing.put("/api/money-format", json={"symbol": "$", "decimals": 2})
    answers = [
        rescale,
        failing.get("/stock/entries/999999"),
        failing.post("/api/withdrawal-reasons", json={}),
        failing.get("/no-such-page"),
        failing.post("/api/withdrawal-reasons", json={"name": "Gift"}),
    ]
    clock.set(clock() + SESSION_LIFETIME + timedelta(seconds=1))
    answers.append(failing.get("/stock/entries/7"))

    assert [answer.status_code for answer in answers] == [500, 404, 422, 404, 422, 401]
    assert [MARKER_HEADER in answer.headers for answer in answers] == [False] * 6
    assert records(records_dir) == []


def test_every_template_of_the_app_has_the_shape_an_error_record_accepts(app: FastAPI) -> None:
    templates = set(app.state.route_templates.values())

    assert {"/health", "/stock/entries/{stock_entry_id}", "/invitations/{token}"} <= templates
    assert_templates_fit(templates)


def assert_templates_fit(templates: set[str]) -> None:
    for template in templates:
        ErrorRecord(NOW, "unknown", "ValueError", "app.main.run", template)


def test_a_template_an_error_record_refuses_is_refused() -> None:
    with pytest.raises(InvalidErrorRecord, match="does not have the accepted shape"):
        assert_templates_fit({"/things/123"})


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


def assert_functions_exist(names: frozenset[str]) -> None:
    real = {
        f"{function.__module__}.{function.__qualname__}"
        for function in (
            FrontNavigation.__call__,
            MoneyJsonRoute("/x", not_reached).get_route_handler(),
            LimitedBodyRoute("/x", not_reached).get_route_handler(),
        )
    }
    assert names <= real, f"not a function any request passes through: {sorted(names - real)}"


def test_every_pass_through_name_is_a_real_function() -> None:
    assert_functions_exist(PASS_THROUGH)


def test_a_pass_through_name_that_no_longer_exists_is_refused() -> None:
    gone = "app.static_spa.FrontNavigation.gone"

    with pytest.raises(AssertionError, match="not a function any request passes through"):
        assert_functions_exist(PASS_THROUGH | {gone})


def recorded(exc: BaseException, **scope: object) -> list[tuple[str, str, str]]:
    """What `record_failure` hands the recorder for `exc` in a scope of no matched route."""
    seen: list[tuple[str, str, str]] = []
    recorder = SimpleNamespace(record=lambda *fields: seen.append(fields))
    state = SimpleNamespace(error_recorder=recorder, route_templates={})
    record_failure({"app": SimpleNamespace(state=state), **scope}, exc)
    return seen


def raised_through_the_front(scope: dict[str, str]) -> Exception:
    """What `FrontNavigation` lets through: from its own line without a `type`, and from
    the app it wraps with one."""

    async def inner(*args: object) -> None:
        raise ValueError("inner")

    front = FrontNavigation(inner, cast(SpaStatic, None))
    try:
        asyncio.run(front(scope, cast(Receive, None), cast(Send, None)))
    except Exception as exc:
        return exc
    raise AssertionError("nothing was raised")


def test_a_listed_function_is_the_place_when_the_failure_is_its_own() -> None:
    failure = raised_through_the_front({})

    assert recorded(failure, endpoint=not_reached) == [
        ("KeyError", "app.static_spa.FrontNavigation.__call__", "")
    ]


def test_with_only_listed_frames_the_place_is_the_endpoint() -> None:
    failure = raised_through_the_front({"type": "lifespan"})

    assert recorded(failure, endpoint=not_reached) == [
        ("ValueError", f"{__name__}.not_reached", "")
    ]
    assert recorded(failure, endpoint=object()) == [
        ("ValueError", "app.static_spa.FrontNavigation.__call__", "")
    ]


def test_with_no_frame_and_no_endpoint_the_place_is_fixed() -> None:
    assert recorded(ValueError()) == [("ValueError", "unknown", "")]


@pytest.mark.parametrize(
    ("raised", "kind"),
    [
        (ValueError("in the background"), "ValueError"),
        # A handled exception after the response started: Starlette wraps it.
        (Refused(409, "in the background", "some.code"), "Refused"),
    ],
    ids=["direct", "wrapped by starlette"],
)
def test_a_background_failure_stores_no_route(
    raised: Exception,
    kind: str,
    failing: TestClient,
    records_dir: Path,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    def fail(*args: object) -> NoReturn:
        raise raised

    monkeypatch.setattr(upkeep_trigger, "run_upkeep_safely", fail)

    answer = failing.post("/api/products", json={"name": "Cafe", "unit": next(iter(Unit))})

    assert answer.status_code == 201, answer.text
    assert kinds_places_routes(records_dir) == [
        (kind, "app.pinned_catalog.adapters.upkeep_trigger._release_then_upkeep", "")
    ]


def test_a_failure_while_reading_the_failure_still_sends_body_and_marker(
    app: FastAPI,
    failing: TestClient,
    records_dir: Path,
    monkeypatch: pytest.MonkeyPatch,
    caplog: pytest.LogCaptureFixture,
) -> None:
    monkeypatch.setattr(manage_entries, "get_entry", boom)
    app.state.route_templates = None

    assert_marked_500(failing.get("/stock/entries/7"))

    assert records(records_dir) == []
    assert [
        (entry.levelno, entry.getMessage(), entry.exc_info)
        for entry in caplog.records
        if entry.name == "apostrophe.error_records"
    ] == [(logging.WARNING, "an API failure was not recorded", None)]


def test_response_validation_failures_on_two_routes_give_two_places(
    tmp_path: Path,
    records_dir: Path,
    engine: Engine,
    clock: MovableClock,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    dist = tmp_path / "dist"
    dist.mkdir()
    (dist / "index.html").write_text('<html lang="en"></html>')
    app = create_app(
        replace(SETTINGS, error_records_dir=records_dir, web_dist=dist),
        engine=engine,
        clock=clock,
        hasher=TEST_HASHER,
        telegram=FakeTelegram(),
        upkeep_ticker=False,
    )
    monkeypatch.setattr(ProductOut, "of", lambda *args, **kwargs: "not a product")
    monkeypatch.setattr(ReasonOut, "of", lambda *args: "not a reason")

    with TestClient(app, raise_server_exceptions=False, headers=FRONT_HEADERS) as client:
        signed_in(client, open_business(client, engine, clock, "Negocio", CLIENT_EMAIL))
        add_product(engine, CLIENT_EMAIL, "Cafe", next(iter(Unit)))
        assert_marked_500(client.get("/api/products"))
        assert_marked_500(client.get("/api/withdrawal-reasons"))

    assert kinds_places_routes(records_dir) == [
        (
            "ResponseValidationError",
            "app.products.adapters.router.list_all_products",
            "/api/products",
        ),
        (
            "ResponseValidationError",
            "app.stock.adapters.router.list_reasons",
            "/api/withdrawal-reasons",
        ),
    ]


def test_a_failure_after_the_photo_save_returns_names_its_endpoint(
    failing: TestClient, engine: Engine, records_dir: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(photo_router, "SavedPhoto", lambda **fields: "not a saved photo")
    created = failing.post("/api/products", json={"name": "Cafe"})
    assert created.status_code == 201, created.text
    image = picture("record")

    assert_marked_500(
        failing.put(
            f"/api/products/{created.json()['id']}/photo",
            json={
                "photo": b64encode(image.photo).decode("ascii"),
                "thumbnail": b64encode(image.thumbnail).decode("ascii"),
            },
        )
    )

    assert kinds_places_routes(records_dir) == [
        (
            "ResponseValidationError",
            "app.product_photo.adapters.router.save_photo",
            "/api/products/{product_id}/photo",
        )
    ]


def test_nothing_personal_reaches_a_record_or_the_log(
    app: FastAPI,
    records_dir: Path,
    monkeypatch: pytest.MonkeyPatch,
    caplog: pytest.LogCaptureFixture,
) -> None:
    marks = [
        *("Marked-Name", "+5491155550000", "987654.25", "marked-body"),
        *("marked-query", "marked-token", "marked-password"),
    ]

    def fail(*args: object, **kwargs: object) -> NoReturn:
        raise ValueError(" ".join(marks))

    monkeypatch.setattr(invitations, "accept_invitation", fail)
    caplog.set_level(logging.DEBUG)

    with TestClient(app, raise_server_exceptions=False, headers=FRONT_HEADERS) as anonymous:
        assert_marked_500(
            anonymous.post(
                "/invitations/marked-token/accept?q=marked-query",
                json={
                    "business_name": "Marked-Name marked-body",
                    "email": "a@example.com",
                    "password": "marked-password",
                },
            )
        )

    assert [r["route"] for r in records(records_dir)] == ["/invitations/{token}/accept"]
    stored = "".join(path.read_text() for path in records_dir.iterdir())
    # `httpx` is the test's own client, which logs the address it asks for.
    logged = [
        f"{r.getMessage()} {r.exc_text}" for r in caplog.records if not r.name.startswith("httpx")
    ]
    for mark in marks:
        assert mark not in stored
        assert mark not in "".join(logged)

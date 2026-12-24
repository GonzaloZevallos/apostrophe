"""Every answer of the app carries the browser protections, and every answer the static
handler did not write is `private, no-store` (the ADR 20261224 on the browser protection
headers). `protection_problems` is the one judge of a set of headers."""

import re
from collections.abc import Iterator, Mapping
from pathlib import Path

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from httpx2 import Response
from sqlalchemy.engine import Engine

from app.main import create_app
from app.settings import Settings
from tests.conftest import SETTINGS, TEST_HASHER, MovableClock
from tests.fakes.telegram import FakeTelegram

PROTECTIONS: Mapping[str, str] = {
    "x-content-type-options": "nosniff",
    "referrer-policy": "no-referrer",
    "permissions-policy": "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
}
HSTS = "max-age=31536000"
PRIVATE = "private, no-store"
NO_CACHE = "no-cache"


def protection_problems(
    response: Response, *, cache_control: str | None = PRIVATE, hsts: bool = False
) -> list[str]:
    """What is wrong with an answer's headers. Each one is there exactly once with its
    value, or, where `None` is expected, is not there at all."""
    expected: dict[str, str | None] = dict(PROTECTIONS)
    expected["strict-transport-security"] = HSTS if hsts else None
    expected["cache-control"] = cache_control
    problems: list[str] = []
    for name, value in expected.items():
        found = response.headers.get_list(name)
        wanted = [] if value is None else [value]
        if found != wanted:
            problems.append(f"{name}: {found}, expected {wanted}")
    return problems


def _api_routes(app: FastAPI) -> list[tuple[str, str]]:
    # From the OpenAPI document, as `tests/test_gated_routes.py` does.
    paths = app.openapi()["paths"]
    return sorted((method.upper(), path) for path, item in paths.items() for method in item)


def test_every_api_route_answers_with_every_protection(
    app: FastAPI, anonymous_client: TestClient
) -> None:
    routes = _api_routes(app)
    assert ("GET", "/health") in routes

    for method, path in routes:
        response = anonymous_client.request(method, re.sub(r"\{[^}]+\}", "1", path))

        assert protection_problems(response) == [], (method, path, response.status_code)


def test_a_signed_in_answer_with_business_data_is_not_stored(client: TestClient) -> None:
    response = client.get("/api/withdrawal-reasons")

    assert response.status_code == 200
    assert response.json() != []
    assert protection_problems(response) == []


@pytest.fixture
def dist(tmp_path: Path) -> Path:
    dist_dir = tmp_path / "dist"
    (dist_dir / "assets").mkdir(parents=True)
    (dist_dir / "index.html").write_text('<html lang="en">the app shell</html>')
    (dist_dir / "manifest.webmanifest").write_text("{}")
    (dist_dir / "sw.js").write_text("")
    (dist_dir / "assets" / "app.js").write_text("console.log('ok')")
    return dist_dir


def _build(settings: Settings, engine: Engine, clock: MovableClock) -> FastAPI:
    return create_app(
        settings,
        engine=engine,
        clock=clock,
        hasher=TEST_HASHER,
        telegram=FakeTelegram(),
        upkeep_ticker=False,
    )


def _served_settings(dist: Path) -> Settings:
    return Settings(
        secret_key=SETTINGS.secret_key, database_url=SETTINGS.database_url, web_dist=dist
    )


@pytest.fixture
def served_app(dist: Path, engine: Engine, clock: MovableClock) -> FastAPI:
    return _build(_served_settings(dist), engine, clock)


@pytest.fixture
def served_client(served_app: FastAPI) -> Iterator[TestClient]:
    with TestClient(served_app, follow_redirects=False) as test_client:
        yield test_client


def test_a_file_the_static_handler_wrote_keeps_its_own_caching(
    served_client: TestClient,
) -> None:
    html = {"Accept": "text/html"}
    for path, cache_control in (
        ("/", NO_CACHE),
        ("/index.html", NO_CACHE),
        # The shell by the fallback of an unknown front path, and by `FrontNavigation`.
        ("/login", NO_CACHE),
        ("/expenses", NO_CACHE),
        ("/manifest.webmanifest", NO_CACHE),
        ("/sw.js", NO_CACHE),
        ("/assets/app.js", None),
    ):
        response = served_client.get(path, headers=html)

        assert response.status_code == 200, path
        assert protection_problems(response, cache_control=cache_control) == [], path


def test_a_static_304_gets_no_cache_control(served_client: TestClient) -> None:
    etag = served_client.get("/assets/app.js").headers["etag"]

    response = served_client.get("/assets/app.js", headers={"If-None-Match": etag})

    assert response.status_code == 304
    assert protection_problems(response, cache_control=None) == []


def test_what_the_static_handler_did_not_write_is_not_stored(
    served_client: TestClient,
) -> None:
    for method, path, status in (
        # The redirect of `FrontNavigation`, and the errors raised under the mount.
        ("GET", "/expenses/", 308),
        ("GET", "/assets/missing.js", 404),
        ("POST", "/assets/app.js", 405),
    ):
        response = served_client.request(method, path, headers={"Accept": "text/html"})

        assert response.status_code == status, path
        assert protection_problems(response) == [], path


def test_the_checker_fails_on_an_app_without_the_layer() -> None:
    bare = FastAPI()

    @bare.get("/health")
    def health() -> dict[str, str]:
        return {"status": "ok"}

    with TestClient(bare) as bare_client:
        response = bare_client.get("/health")

    assert protection_problems(response) == [
        "x-content-type-options: [], expected ['nosniff']",
        "referrer-policy: [], expected ['no-referrer']",
        "permissions-policy: [], expected "
        "['camera=(), microphone=(), geolocation=(), payment=(), usb=()']",
        "cache-control: [], expected ['private, no-store']",
    ]

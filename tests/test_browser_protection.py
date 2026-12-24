"""Every answer of the app carries the browser protections, and every answer the static
handler did not write is `private, no-store` (the ADR 20261224 on the browser protection
headers). `protection_problems` is the one judge of a set of headers."""

import re
from collections.abc import Callable, Iterator, Mapping
from pathlib import Path

import pytest
from fastapi import APIRouter, FastAPI
from fastapi import Response as ServerResponse
from fastapi.routing import APIRoute, iter_route_contexts
from fastapi.testclient import TestClient
from httpx2 import Response
from sqlalchemy.engine import Engine
from starlette.requests import Request
from starlette.responses import PlainTextResponse
from starlette.routing import Mount, Route

from app.main import create_app
from app.settings import Settings
from app.static_spa import SpaStatic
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


def test_the_errors_the_app_writes_itself_are_protected(
    engine: Engine, clock: MovableClock
) -> None:
    # No `web_dist`: with the front mounted neither the slash redirect nor a route added
    # later is reached.
    app = _build(SETTINGS, engine, clock)

    @app.get("/boom")
    def boom() -> None:
        raise RuntimeError("boom")

    with TestClient(app, follow_redirects=False, raise_server_exceptions=False) as bare:
        for method, path, status in (
            ("GET", "/health/", 307),
            ("POST", "/auth/login", 422),
            ("GET", "/nowhere", 404),
            ("DELETE", "/health", 405),
            ("GET", "/boom", 500),
        ):
            response = bare.request(method, path)

            assert response.status_code == status, path
            assert protection_problems(response) == [], path


def test_what_an_answer_already_carries_is_replaced_never_added_to(
    engine: Engine, clock: MovableClock
) -> None:
    app = _build(SETTINGS, engine, clock)

    @app.get("/loose")
    def loose() -> ServerResponse:
        return ServerResponse(
            headers={
                "X-Content-Type-Options": "sniff",
                "Referrer-Policy": "unsafe-url",
                "Permissions-Policy": "camera=*",
                "Cache-Control": "public, max-age=60",
            }
        )

    with TestClient(app) as loose_client:
        response = loose_client.get("/loose")

    assert protection_problems(response) == []


def test_every_documentation_page_is_protected(engine: Engine, clock: MovableClock) -> None:
    app = _build(SETTINGS, engine, clock)
    addresses = [
        app.docs_url,
        app.redoc_url,
        app.openapi_url,
        app.swagger_ui_oauth2_redirect_url,
    ]
    assert None not in addresses

    with TestClient(app) as docs_client:
        for address in addresses:
            response = docs_client.get(str(address))

            assert response.status_code == 200, address
            assert protection_problems(response) == [], address


def _https_settings() -> Settings:
    return Settings(
        secret_key=SETTINGS.secret_key,
        database_url=SETTINGS.database_url,
        public_url="https://apostrophe.example",
        trusted_proxies=("10.0.0.0/8",),
    )


def test_an_https_public_address_sends_hsts(engine: Engine, clock: MovableClock) -> None:
    app = _build(_https_settings(), engine, clock)

    # The request itself is plain http: only the configuration decides.
    with TestClient(app) as https_client:
        for path in ("/health", "/nowhere"):
            response = https_client.get(path)

            assert protection_problems(response, hsts=True) == [], path


def test_an_http_public_address_sends_no_hsts_even_to_a_request_that_claims_https(
    engine: Engine, clock: MovableClock
) -> None:
    app = _build(SETTINGS, engine, clock)
    claims = {"X-Forwarded-Proto": "https", "Forwarded": "proto=https"}

    with TestClient(app, base_url="https://testserver") as claiming_client:
        response = claiming_client.get("/health", headers=claims)

    assert response.url.scheme == "https"
    assert protection_problems(response, hsts=False) == []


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


def unexpected_routes(app: FastAPI) -> list[str]:
    """The routes of `app` whose answers the tests above do not look at: an `APIRoute` the
    OpenAPI document does not list, and anything else that is not itself, the same object
    registered on the app, a documentation page or the one mount of the built front. A route
    of another kind is never judged by its path: an included router reports `""`."""
    document = app.openapi()["paths"]
    documentation = (
        app.docs_url,
        app.redoc_url,
        app.openapi_url,
        app.swagger_ui_oauth2_redirect_url,
    )
    unexpected: list[str] = []
    spa_mounts = 0
    for context in iter_route_contexts(app.routes):
        route = context.original_route
        registered = any(route is direct for direct in app.routes)
        if isinstance(route, APIRoute):
            listed = document.get(context.path_format, {})
            methods = {method.lower() for method in context.methods or ()}
            if context.include_in_schema and methods <= set(listed):
                continue
        elif registered and isinstance(route, Mount) and isinstance(route.app, SpaStatic):
            spa_mounts += 1
            continue
        elif registered and isinstance(route, Route) and route.path in documentation:
            continue
        unexpected.append(f"{type(route).__name__} {getattr(route, 'path', None)!r}")
    if spa_mounts != 1:
        unexpected.append(f"{spa_mounts} mounts of the built front, expected 1")
    return unexpected


def test_the_app_has_no_route_the_tests_do_not_know(served_app: FastAPI) -> None:
    assert unexpected_routes(served_app) == []


def _front(app: FastAPI) -> SpaStatic:
    return next(
        route.app
        for route in app.routes
        if isinstance(route, Mount) and isinstance(route.app, SpaStatic)
    )


def _plain_endpoint(request: Request) -> PlainTextResponse:
    return PlainTextResponse("plain")


def _a_plain_route_on_an_included_router(app: FastAPI) -> None:
    router = APIRouter()
    router.add_route("/plain", _plain_endpoint)
    app.include_router(router)


def _the_front_mounted_again_by_an_included_router(app: FastAPI) -> None:
    router = APIRouter()
    router.mount("/", _front(app))
    app.include_router(router, prefix="/again")


def _an_unlisted_api_route_on_an_included_router(app: FastAPI) -> None:
    router = APIRouter()
    router.add_api_route("/hidden", lambda: None, include_in_schema=False)
    app.include_router(router)


def _a_mount_of_something_else(app: FastAPI) -> None:
    app.mount("/other", PlainTextResponse("other"))


def _the_front_mounted_twice_on_the_app(app: FastAPI) -> None:
    app.mount("/twice", _front(app))


@pytest.mark.parametrize(
    ("add", "reported"),
    [
        (_a_plain_route_on_an_included_router, "Route '/plain'"),
        (_the_front_mounted_again_by_an_included_router, "Mount ''"),
        (_an_unlisted_api_route_on_an_included_router, "APIRoute '/hidden'"),
        (_a_mount_of_something_else, "Mount '/other'"),
        (_the_front_mounted_twice_on_the_app, "2 mounts of the built front, expected 1"),
    ],
)
def test_the_route_guard_reports_a_route_it_does_not_know(
    served_app: FastAPI, add: Callable[[FastAPI], None], reported: str
) -> None:
    add(served_app)

    assert unexpected_routes(served_app) == [reported]

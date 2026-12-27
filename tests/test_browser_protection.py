"""Every answer of the app carries the browser protections, every answer the static handler
did not write is `private, no-store`, and a write is accepted only from the app's own pages
or with a bearer token (the ADR 20261224 on both). `protection_problems` is the one judge of
a set of headers, `unchecked_writes` of the writes of an app."""

import asyncio
import base64
import hashlib
import re
from collections.abc import Callable, Iterator, Mapping
from dataclasses import replace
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
from starlette.types import Message, Receive, Scope

from app.accounts.adapters.deps import SESSION_COOKIE, bearer_scheme
from app.browser_protection import ProtectedFastAPI
from app.front_header import FRONT_HEADER_NAME, FRONT_HEADER_VALUE
from app.main import create_app
from app.settings import Settings
from app.static_spa import SpaStatic
from tests.conftest import (
    CLIENT_EMAIL,
    FRONT_HEADERS,
    NOW,
    SETTINGS,
    TEST_HASHER,
    MovableClock,
    open_business,
)
from tests.fakes.telegram import FakeTelegram

PROTECTIONS: Mapping[str, str] = {
    "x-content-type-options": "nosniff",
    "referrer-policy": "no-referrer",
    "permissions-policy": "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
}
HSTS = "max-age=31536000"
POLICY = (
    "default-src 'self'; script-src 'self'; style-src 'self'; object-src 'none'; "
    "base-uri 'none'; form-action 'self'; frame-ancestors 'none'"
)
PRIVATE = "private, no-store"
NO_CACHE = "no-cache"


def protection_problems(
    response: Response,
    *,
    cache_control: str | None = PRIVATE,
    hsts: bool = False,
    policy: str = POLICY,
) -> list[str]:
    """What is wrong with an answer's headers. Each one is there exactly once with its
    value, or, where `None` is expected, is not there at all."""
    expected: dict[str, str | None] = dict(PROTECTIONS)
    expected["strict-transport-security"] = HSTS if hsts else None
    expected["cache-control"] = cache_control
    expected["content-security-policy"] = policy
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


def _build(settings: Settings, engine: Engine) -> FastAPI:
    return create_app(
        settings,
        engine=engine,
        clock=MovableClock(NOW),
        hasher=TEST_HASHER,
        telegram=FakeTelegram(),
        upkeep_ticker=False,
    )


def _served_settings(dist: Path) -> Settings:
    return Settings(
        secret_key=SETTINGS.secret_key, database_url=SETTINGS.database_url, web_dist=dist
    )


@pytest.fixture
def served_app(dist: Path, engine: Engine) -> FastAPI:
    return _build(_served_settings(dist), engine)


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
        response = served_client.request(
            method, path, headers={"Accept": "text/html", **FRONT_HEADERS}
        )

        assert response.status_code == status, path
        assert protection_problems(response) == [], path


def test_the_errors_the_app_writes_itself_are_protected(engine: Engine) -> None:
    # No `web_dist`: with the front mounted neither the slash redirect nor a route added
    # later is reached.
    app = _build(SETTINGS, engine)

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
            response = bare.request(method, path, headers=FRONT_HEADERS)

            assert response.status_code == status, path
            assert protection_problems(response) == [], path


def test_what_an_answer_already_carries_is_replaced_never_added_to(engine: Engine) -> None:
    app = _build(SETTINGS, engine)

    @app.get("/loose")
    def loose() -> ServerResponse:
        return ServerResponse(
            headers={
                "X-Content-Type-Options": "sniff",
                "Referrer-Policy": "unsafe-url",
                "Permissions-Policy": "camera=*",
                "Cache-Control": "public, max-age=60",
                "Content-Security-Policy": "default-src *",
            }
        )

    with TestClient(app) as loose_client:
        response = loose_client.get("/loose")

    assert protection_problems(response) == []


def _sources(policy: str) -> dict[str, list[str]]:
    directives = (directive.split() for directive in policy.split(";"))
    return {words[0]: words[1:] for words in directives if words}


def documentation_problems(policy: str, html: str) -> list[str]:
    """What a documentation page's policy lacks to show the page `html` as served, or lets
    through that no such page needs."""
    sources = _sources(policy)
    names = [directive.split()[0] for directive in policy.split(";") if directive.strip()]
    problems = [f"the policy repeats {name}" for name in sources if names.count(name) > 1]
    for script in re.findall(r"<script>(.*?)</script>", html, re.DOTALL):
        digest = base64.b64encode(hashlib.sha256(script.encode()).digest()).decode()
        if f"'sha256-{digest}'" not in sources.get("script-src", []):
            problems.append(f"script-src: no hash of an inline script ('sha256-{digest}')")
    allowed = {source for listed in sources.values() for source in listed}
    for origin in sorted(set(re.findall(r"https://[^/\"'\s]+", html))):
        if origin not in allowed:
            problems.append(f"no directive allows {origin}")
    for name in ("frame-ancestors", "object-src", "base-uri"):
        if sources.get(name) != ["'none'"]:
            problems.append(f"{name} is not 'none'")
    if "'unsafe-inline'" in sources.get("script-src", []):
        problems.append("script-src allows 'unsafe-inline'")
    return problems


def _documentation_pages(app: FastAPI) -> list[str]:
    addresses = [app.docs_url, app.swagger_ui_oauth2_redirect_url, app.redoc_url]
    return [address for address in addresses if address is not None]


def test_each_documentation_page_has_a_policy_that_covers_what_it_serves(
    engine: Engine,
) -> None:
    app = _build(replace(SETTINGS, api_docs=True), engine)
    pages = _documentation_pages(app)
    assert pages == ["/docs", "/docs/oauth2-redirect", "/redoc"]

    with TestClient(app) as docs_client:
        for address in pages:
            response = docs_client.get(address)
            policy = response.headers["content-security-policy"]

            assert documentation_problems(policy, response.text) == [], address


def test_a_documentation_page_loads_nothing_it_does_not_need(engine: Engine) -> None:
    app = _build(replace(SETTINGS, api_docs=True), engine)

    with TestClient(app) as docs_client:
        swagger, redirect, redoc = (
            _sources(docs_client.get(address).headers["content-security-policy"])
            for address in _documentation_pages(app)
        )

    # Each page's whole policy, hashes apart: an extra host or directive turns this red.
    # No validator.swagger.io: its badge would send the schema's address to a third party.
    for policy in (swagger, redirect):
        assert sum(source.startswith("'sha256-") for source in policy["script-src"]) == 1
        policy["script-src"] = [s for s in policy["script-src"] if not s.startswith("'sha256-")]
    locked = {
        "default-src": ["'none'"],
        "object-src": ["'none'"],
        "base-uri": ["'none'"],
        "form-action": ["'self'"],
        "frame-ancestors": ["'none'"],
    }
    library, favicon = "https://cdn.jsdelivr.net", "https://fastapi.tiangolo.com"
    assert redirect == {**locked, "script-src": []}
    assert swagger == {
        **locked,
        "script-src": [library],
        "style-src": [library, "'unsafe-inline'"],
        "img-src": ["'self'", "data:", favicon],
        "connect-src": ["'self'"],
    }
    assert redoc == {
        **locked,
        "script-src": [library],
        "style-src": [library, "https://fonts.googleapis.com", "'unsafe-inline'"],
        "font-src": ["https://fonts.gstatic.com"],
        "img-src": ["'self'", "data:", favicon, "https://cdn.redoc.ly"],
        "connect-src": ["'self'"],
        "worker-src": ["blob:"],
    }


@pytest.mark.parametrize(
    ("policy", "problem"),
    [
        ("script-src {hash}; {nones}", "no directive allows https://cdn.example"),
        ("script-src https://cdn.example; {nones}", "script-src: no hash of an inline script"),
        (
            "script-src {hash} https://cdn.example 'unsafe-inline'; {nones}",
            "script-src allows 'unsafe-inline'",
        ),
        ("script-src {hash} https://cdn.example", "frame-ancestors is not 'none'"),
        # A browser enforces the first of the two, `_sources` reads the last.
        (
            "script-src 'none'; script-src {hash} https://cdn.example; {nones}",
            "the policy repeats script-src",
        ),
    ],
)
def test_the_documentation_checker_refuses_a_policy_that_does_not_fit(
    policy: str, problem: str
) -> None:
    html = '<script src="https://cdn.example/a.js"></script><script>run()</script>'
    digest = base64.b64encode(hashlib.sha256(b"run()").digest()).decode()
    nones = "object-src 'none'; base-uri 'none'; frame-ancestors 'none'"

    found = documentation_problems(policy.format(hash=f"'sha256-{digest}'", nones=nones), html)

    assert any(line.startswith(problem) for line in found), found


@pytest.mark.parametrize(
    "path", ["/docs/", "/docsx", "/Docs", "/docs/oauth2-redirect/", "/redoc/", "/api/docs"]
)
def test_a_path_that_only_resembles_a_documentation_page_has_the_apps_policy(
    engine: Engine, path: str
) -> None:
    app = _build(replace(SETTINGS, api_docs=True), engine)

    with TestClient(app, follow_redirects=False) as docs_client:
        response = docs_client.get(path)

    assert response.headers.get_list("content-security-policy") == [POLICY]


def test_an_app_without_documentation_pages_has_the_apps_policy_on_their_paths() -> None:
    app = ProtectedFastAPI(send_hsts=False, docs_url=None, redoc_url=None)

    with TestClient(app) as docs_client:
        for path in ("/docs", "/docs/oauth2-redirect", "/redoc"):
            response = docs_client.get(path)

            assert response.status_code == 404, path
            assert response.headers.get_list("content-security-policy") == [POLICY], path


def test_every_documentation_page_is_protected(engine: Engine) -> None:
    app = _build(replace(SETTINGS, api_docs=True), engine)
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
            # Each page has a policy of its own, judged by the tests above; the schema is
            # no page.
            policy = (
                POLICY
                if address == app.openapi_url
                else response.headers["content-security-policy"]
            )
            assert protection_problems(response, policy=policy) == [], address


def _https_settings() -> Settings:
    return Settings(
        secret_key=SETTINGS.secret_key,
        database_url=SETTINGS.database_url,
        public_url="https://apostrophe.example",
        trusted_proxies=("10.0.0.0/8",),
    )


def test_an_https_public_address_sends_hsts(engine: Engine) -> None:
    app = _build(_https_settings(), engine)

    # The request itself is plain http: only the configuration decides.
    with TestClient(app) as https_client:
        for path in ("/health", "/nowhere"):
            response = https_client.get(path)

            assert protection_problems(response, hsts=True) == [], path


def test_an_http_public_address_sends_no_hsts_even_to_a_request_that_claims_https(
    engine: Engine,
) -> None:
    app = _build(SETTINGS, engine)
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
        f"content-security-policy: [], expected {[POLICY]}",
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


WRITE_METHODS = frozenset({"POST", "PUT", "PATCH", "DELETE"})
CROSS_SITE = "request.cross_site"
REFUSAL = {"detail": "This write did not come from the app's own pages", "code": CROSS_SITE}


def _writes(app: FastAPI) -> list[tuple[str, str]]:
    return [(method, path) for method, path in _api_routes(app) if method in WRITE_METHODS]


def _send(
    client: TestClient, method: str, path: str, headers: Mapping[str, str] | None = None
) -> Response:
    return client.request(method, re.sub(r"\{[^}]+\}", "1", path), headers=headers)


def _refused_as_cross_site(response: Response) -> bool:
    if response.status_code != 403:
        return False
    try:
        answer = response.json()
    except ValueError:
        return False
    return isinstance(answer, dict) and answer.get("code") == CROSS_SITE


def unchecked_writes(
    app: FastAPI, signal: Mapping[str, str] | None = None
) -> list[tuple[str, str]]:
    """The writes of the OpenAPI document of `app` that, sent with `signal` and nothing else
    of where they come from, are not refused as cross-site."""
    with TestClient(app) as unsigned:
        return [
            (method, path)
            for method, path in _writes(app)
            if not _refused_as_cross_site(_send(unsigned, method, path, signal))
        ]


def test_every_write_with_no_signal_is_refused(app: FastAPI) -> None:
    assert ("POST", "/auth/login") in _writes(app)

    assert unchecked_writes(app) == []


def test_every_write_from_another_site_is_refused(app: FastAPI) -> None:
    assert ("POST", "/auth/login") in _writes(app)

    assert unchecked_writes(app, {"Sec-Fetch-Site": "cross-site"}) == []


@pytest.mark.parametrize(
    "answer",
    [
        ServerResponse(status_code=200),
        ServerResponse(status_code=403),
        PlainTextResponse("no", status_code=403),
    ],
    ids=["accepted", "empty-403", "not-json-403"],
)
def test_the_write_checker_fails_on_an_app_with_a_write_outside_the_check(
    answer: ServerResponse,
) -> None:
    bare = FastAPI()

    @bare.post("/things")
    def things() -> ServerResponse:
        return answer

    assert unchecked_writes(bare) == [("POST", "/things")]


@pytest.fixture
def unsigned_client(app: FastAPI) -> Iterator[TestClient]:
    """No default headers: a write carries exactly the signals its case names."""
    with TestClient(app) as test_client:
        yield test_client


@pytest.mark.parametrize(
    "signal",
    [
        {"Sec-Fetch-Site": "same-origin"},
        {FRONT_HEADER_NAME: FRONT_HEADER_VALUE},
        {"Authorization": "Bearer any-token"},
    ],
    ids=["same-origin", "front-header", "bearer"],
)
def test_every_write_with_one_good_signal_is_let_through(
    app: FastAPI, unsigned_client: TestClient, signal: dict[str, str]
) -> None:
    for method, path in _writes(app):
        response = _send(unsigned_client, method, path, signal)

        assert not _refused_as_cross_site(response), (method, path)


@pytest.mark.parametrize(
    "fetch_site",
    [
        ["same-site"],
        ["cross-site"],
        ["none"],
        ["Same-Origin"],
        ["something-else"],
        [""],
        ["same-origin", "cross-site"],
        ["same-origin", "same-origin"],
    ],
)
def test_a_fetch_site_other_than_same_origin_is_refused_even_with_the_front_header(
    unsigned_client: TestClient, fetch_site: list[str]
) -> None:
    headers = [("Sec-Fetch-Site", value) for value in fetch_site]
    headers.append((FRONT_HEADER_NAME, FRONT_HEADER_VALUE))

    response = unsigned_client.post("/auth/login", headers=headers)

    assert response.status_code == 403
    assert response.json() == REFUSAL


@pytest.mark.parametrize("value", ["", "0", "true"])
def test_a_front_header_with_another_value_is_refused(
    unsigned_client: TestClient, value: str
) -> None:
    response = unsigned_client.post("/auth/login", headers={FRONT_HEADER_NAME: value})

    assert response.status_code == 403
    assert response.json() == REFUSAL


def test_a_get_is_never_refused(unsigned_client: TestClient) -> None:
    response = unsigned_client.get("/health", headers={"Sec-Fetch-Site": "cross-site"})

    assert response.status_code == 200


def test_a_refused_write_carries_every_protection(unsigned_client: TestClient) -> None:
    response = unsigned_client.post("/auth/login", headers={"Sec-Fetch-Site": "cross-site"})

    assert response.status_code == 403
    assert response.json() == REFUSAL
    assert protection_problems(response) == []


def _write_scope(headers: list[tuple[bytes, bytes]]) -> Scope:
    """A `POST` to a path no route has, with these header bytes and no others."""
    return {
        "type": "http",
        "asgi": {"version": "3.0"},
        "http_version": "1.1",
        "method": "POST",
        "scheme": "http",
        "path": "/nowhere",
        "raw_path": b"/nowhere",
        "query_string": b"",
        "root_path": "",
        "headers": headers,
        "client": ("127.0.0.1", 50000),
        "server": ("testserver", 80),
    }


def _raw_answer(app: FastAPI, scope: Scope, receive: Receive) -> Response:
    """The answer of `app` called as a raw ASGI callable: nothing trims or re-encodes a
    header, and `receive` is the test's own."""
    sent: list[Message] = []

    async def send(message: Message) -> None:
        sent.append(message)

    async def call() -> None:
        await app(scope, receive, send)

    asyncio.run(call())
    start, *body = sent
    return Response(
        start["status"],
        headers=start["headers"],
        content=b"".join(message.get("body", b"") for message in body),
    )


async def _empty_body() -> Message:
    return {"type": "http.request", "body": b"", "more_body": False}


async def _unreadable_body() -> Message:
    raise AssertionError("the body of a refused write was read")


def test_a_write_is_refused_without_reading_its_body(app: FastAPI) -> None:
    scope = _write_scope([(b"content-type", b"application/json"), (b"content-length", b"2")])
    scope.update(path="/auth/login", raw_path=b"/auth/login")

    response = _raw_answer(app, scope, _unreadable_body)

    assert response.status_code == 403
    assert response.json() == REFUSAL
    assert protection_problems(response) == []


@pytest.mark.parametrize(
    "authorization",
    [
        None,
        b"",
        b"Bearer",
        b"Bearer   ",
        b"Bearer \xa0",
        b"Bearer\tx",
        b"Bearer  x",
        b"bearer x",
        b"BEARER x",
        b"Basic x",
    ],
)
def test_a_write_is_exempt_by_bearer_exactly_when_the_session_gate_reads_one(
    app: FastAPI, authorization: bytes | None
) -> None:
    headers = [] if authorization is None else [(b"authorization", authorization)]
    credentials = asyncio.run(bearer_scheme(Request(_write_scope(headers))))

    response = _raw_answer(app, _write_scope(headers), _empty_body)

    assert _refused_as_cross_site(response) == (credentials is None)


def test_a_cross_site_write_with_a_sellers_cookie_changes_nothing(
    unsigned_client: TestClient, engine: Engine, clock: MovableClock
) -> None:
    token = open_business(unsigned_client, engine, clock, "Primer Negocio", CLIENT_EMAIL)
    unsigned_client.cookies.clear()
    unsigned_client.cookies.set(SESSION_COOKIE, token)

    def forge(fetch_site: str) -> Response:
        return unsigned_client.post(
            "/api/withdrawal-reasons",
            json={"name": "Forged"},
            headers={"Sec-Fetch-Site": fetch_site},
        )

    def names() -> list[str]:
        return [reason["name"] for reason in unsigned_client.get("/api/withdrawal-reasons").json()]

    refused = forge("cross-site")

    assert refused.status_code == 403
    assert refused.json() == REFUSAL
    assert "Forged" not in names()

    # The control: the same request from the app's own page creates it.
    assert forge("same-origin").status_code == 201
    assert "Forged" in names()

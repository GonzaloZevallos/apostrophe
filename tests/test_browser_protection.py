"""Every answer of the app carries the browser protections, and every answer the static
handler did not write is `private, no-store` (the ADR 20261224 on the browser protection
headers). `protection_problems` is the one judge of a set of headers."""

import re
from collections.abc import Mapping

from fastapi import FastAPI
from fastapi.testclient import TestClient
from httpx2 import Response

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

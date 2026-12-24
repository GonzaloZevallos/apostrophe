"""What `/docs`, `/redoc` and `/openapi.json` answer (docs/product/api-documentation.md):
off by default and then indistinguishable from an unknown address, on only when the
Operator sets `APOSTROPHE_API_DOCS=1`. Every case runs with and without a built front.
"""

from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.engine import Engine

from app.main import create_app
from app.settings import Settings
from tests.conftest import SETTINGS, TEST_HASHER, MovableClock
from tests.fakes.telegram import FakeTelegram

SHELL_MARKER = "the app shell"
# Each documentation address next to an unknown address of the same kind: with a built
# front, one without an extension answers the shell and one with it a plain 404.
UNKNOWN_TWINS = (
    ("/docs", "/asdf"),
    ("/redoc", "/asdf"),
    ("/openapi.json", "/asdf.json"),
    ("/docs/oauth2-redirect", "/asdf/oauth2-redirect"),
)


@pytest.fixture(params=[True, False], ids=["with web_dist", "without web_dist"])
def web_dist(request: pytest.FixtureRequest, tmp_path: Path) -> Path | None:
    if not request.param:
        return None
    dist = tmp_path / "dist"
    dist.mkdir()
    (dist / "index.html").write_text(f'<html lang="en">{SHELL_MARKER}</html>')
    return dist


def _settings(web_dist: Path | None, *, api_docs: bool) -> Settings:
    return Settings(
        secret_key=SETTINGS.secret_key,
        database_url=SETTINGS.database_url,
        web_dist=web_dist,
        api_docs=api_docs,
    )


def test_off_each_documentation_address_answers_exactly_like_an_unknown_one(
    engine: Engine, clock: MovableClock, web_dist: Path | None
) -> None:
    app = create_app(
        _settings(web_dist, api_docs=False),
        engine=engine,
        clock=clock,
        hasher=TEST_HASHER,
        telegram=FakeTelegram(),
        upkeep_ticker=False,
    )

    with TestClient(app, follow_redirects=False) as client:
        page = client.get("/asdf", headers={"Accept": "text/html"})
        assert (SHELL_MARKER in page.text) is (web_dist is not None)
        assert page.status_code == (200 if web_dist is not None else 404)
        assert client.get("/asdf.json").status_code == 404
        # One app, every cell: building an app per case made the suite crawl.
        for method in ("GET", "HEAD", "POST"):
            for accept in ("text/html", "application/json", "*/*"):
                for slash in ("", "/"):
                    for documentation, unknown in UNKNOWN_TWINS:
                        answer, expected = (
                            client.request(method, path + slash, headers={"Accept": accept})
                            for path in (documentation, unknown)
                        )
                        cell = f"{method} {documentation}{slash} {accept}"
                        assert answer.status_code == expected.status_code, cell
                        assert answer.content == expected.content, cell
                        assert answer.headers.multi_items() == expected.headers.multi_items(), cell


def test_on_the_three_addresses_answer_the_documentation(
    engine: Engine, clock: MovableClock, web_dist: Path | None
) -> None:
    app = create_app(
        _settings(web_dist, api_docs=True),
        engine=engine,
        clock=clock,
        hasher=TEST_HASHER,
        telegram=FakeTelegram(),
        upkeep_ticker=False,
    )

    with TestClient(app, follow_redirects=False) as client:
        document = client.get("/openapi.json")
        assert document.status_code == 200
        assert document.json() == app.openapi()
        for path in ("/docs", "/redoc"):
            page = client.get(path, headers={"Accept": "text/html"})
            assert page.status_code == 200, path
            assert page.headers["content-type"].startswith("text/html"), path
            assert "/openapi.json" in page.text, path
            assert SHELL_MARKER not in page.text, path
        # Reserved while served: a typo under one of them never becomes the shell.
        typo = client.get("/docs/typo", headers={"Accept": "text/html"})
        assert typo.status_code == 404
        assert SHELL_MARKER not in typo.text


def test_the_api_description_is_the_same_with_the_documentation_on_or_off(
    engine: Engine, clock: MovableClock, web_dist: Path | None
) -> None:
    on = create_app(
        _settings(web_dist, api_docs=True),
        engine=engine,
        clock=clock,
        hasher=TEST_HASHER,
        telegram=FakeTelegram(),
        upkeep_ticker=False,
    )
    off = create_app(
        _settings(web_dist, api_docs=False),
        engine=engine,
        clock=clock,
        hasher=TEST_HASHER,
        telegram=FakeTelegram(),
        upkeep_ticker=False,
    )

    assert off.openapi() == on.openapi()

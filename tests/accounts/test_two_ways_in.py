"""The home network over plain http and the Tunnel over https, at once, on one app and over
the HTTP API: every way of getting a Session, signing out, the Login brake and the links.

A Session is proven with its cookie alone, never a bearer header, and the `Secure`
attribute is asserted on the `Set-Cookie` that issued it and on logout's own: a 401 after
logout only shows that the test's cookie jar dropped the cookie.
"""

from collections.abc import Iterator
from contextlib import contextmanager
from http.cookies import SimpleCookie
from pathlib import Path

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from httpx2 import Response
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session

from app.accounts.adapters.cli import main
from app.accounts.adapters.deps import SESSION_COOKIE
from app.accounts.adapters.sql_accounts import SqlAccounts
from app.accounts.application.reset_password import issue_reset_link
from app.db import make_engine
from app.main import create_app
from app.settings import Settings
from tests.conftest import FRONT_HEADERS, NOW, PASSWORD, TEST_HASHER, MovableClock, invite
from tests.deploy.test_tunnel_trusted_proxies import readme_tunnel_value
from tests.fakes.telegram import FakeTelegram

TUNNEL_URL = "https://current.trycloudflare.com"
HOME_URL = "http://192.168.1.10:8000"
NEW_PASSWORD = "a brand new password"
# The one clock: the app reads it, and every credential here is issued on it.
CLOCK = MovableClock(NOW)


def _settings(
    public_url: str, trusted_proxies: tuple[str, ...] = readme_tunnel_value()
) -> Settings:
    return Settings(
        secret_key="k",
        database_url="sqlite://",
        public_url=public_url,
        trusted_proxies=trusted_proxies,
    )


TUNNEL = _settings(TUNNEL_URL)
PUBLIC_URLS = {
    "current": TUNNEL_URL,
    "stale": "https://before-the-restart.trycloudflare.com",
    "http": HOME_URL,
}


def _app(settings: Settings, engine: Engine) -> FastAPI:
    return create_app(
        settings,
        engine=engine,
        clock=CLOCK,
        hasher=TEST_HASHER,
        telegram=FakeTelegram(),
        upkeep_ticker=False,
    )


@contextmanager
def _through_tunnel(app: FastAPI, real_address: str = "203.0.113.9") -> Iterator[TestClient]:
    """A visitor of the Tunnel: `cloudflared` connects from loopback and says who it is."""
    forwarded = {"X-Forwarded-Proto": "https", "X-Forwarded-For": real_address}
    with TestClient(
        app, base_url=TUNNEL_URL, client=("127.0.0.1", 50001), headers=FRONT_HEADERS | forwarded
    ) as client:
        yield client


@contextmanager
def _from_home(app: FastAPI, peer: str = "192.168.1.20") -> Iterator[TestClient]:
    with TestClient(app, base_url=HOME_URL, client=(peer, 50002), headers=FRONT_HEADERS) as client:
        yield client


def _is_secure(response: Response) -> bool:
    jar = SimpleCookie()
    jar.load(response.headers["set-cookie"])
    secure: str = jar[SESSION_COOKIE]["secure"]
    return secure != ""


def _accept(client: TestClient, engine: Engine, email: str) -> Response:
    response = client.post(
        f"/invitations/{invite(engine, CLOCK())}/accept",
        json={"email": email, "password": PASSWORD, "business_name": "La Huerta"},
    )
    assert response.status_code == 201, response.text
    return response


def _login(client: TestClient, email: str, password: str = PASSWORD) -> Response:
    return client.post("/auth/login", json={"email": email, "password": password})


def _by_login(client: TestClient, engine: Engine, email: str) -> Response:
    _accept(client, engine, email)
    client.cookies.clear()
    return _login(client, email)


def _by_reset_link(client: TestClient, engine: Engine, email: str) -> Response:
    _accept(client, engine, email)
    client.cookies.clear()
    with Session(engine) as session:
        issued = issue_reset_link(SqlAccounts(session), session, email, CLOCK())
    assert issued is not None
    return client.post(f"/reset-links/{issued.token}", json={"new_password": NEW_PASSWORD})


def _by_password_change(client: TestClient, engine: Engine, email: str) -> Response:
    _accept(client, engine, email)
    return client.post(
        "/auth/password", json={"current_password": PASSWORD, "new_password": NEW_PASSWORD}
    )


WAYS = {
    "login": _by_login,
    "invitation": _accept,
    "reset-link": _by_reset_link,
    "password-change": _by_password_change,
}


def _assert_the_session_works_and_signs_out(
    client: TestClient, issued: Response, secure: bool
) -> None:
    assert issued.is_success, issued.text
    assert _is_secure(issued) is secure
    me = client.get("/auth/me")
    assert "authorization" not in me.request.headers
    assert me.status_code == 200, me.text
    logout = client.post("/auth/logout")
    assert logout.status_code == 204, logout.text
    assert _is_secure(logout) is secure
    assert client.get("/auth/me").status_code == 401


@pytest.mark.parametrize("public_url", PUBLIC_URLS.values(), ids=PUBLIC_URLS.keys())
@pytest.mark.parametrize("way", WAYS)
def test_every_way_of_getting_a_session_works_from_both_sides(
    way: str, public_url: str, engine: Engine
) -> None:
    app = _app(_settings(public_url), engine)

    with _through_tunnel(app) as client:
        issued = WAYS[way](client, engine, "tunel@example.com")
        _assert_the_session_works_and_signs_out(client, issued, secure=True)
    with _from_home(app) as client:
        issued = WAYS[way](client, engine, "casa@example.com")
        _assert_the_session_works_and_signs_out(client, issued, secure=False)


def test_a_home_session_opened_before_the_tunnel_keeps_working(engine: Engine) -> None:
    before = _app(_settings(HOME_URL, trusted_proxies=()), engine)
    with _from_home(before) as client:
        issued = _accept(client, engine, "casa@example.com")
        assert _is_secure(issued) is False
        cookies = client.cookies

    with _from_home(_app(TUNNEL, engine)) as client:
        client.cookies = cookies
        me = client.get("/auth/me")

    assert "authorization" not in me.request.headers
    assert me.status_code == 200, me.text


def _failed_login(client: TestClient, n: int, forwarded_for: str | None = None) -> int:
    # A different email every time, so the per-email lock is never what answers.
    headers = {} if forwarded_for is None else {"X-Forwarded-For": forwarded_for}
    body = {"email": f"nadie{n}@example.com", "password": PASSWORD}
    return client.post("/auth/login", json=body, headers=headers).status_code


def test_twenty_failures_through_the_tunnel_lock_that_real_address_and_no_other(
    engine: Engine,
) -> None:
    app = _app(TUNNEL, engine)

    with _through_tunnel(app) as client:
        # A forged leading entry differs every time; the one `cloudflared` adds does not.
        statuses = [_failed_login(client, n, f"198.51.100.{n}, 203.0.113.9") for n in range(20)]
        assert statuses == [401] * 20
        assert _failed_login(client, 20, "198.51.100.99, 203.0.113.9") == 429
    with _through_tunnel(app, real_address="203.0.113.10") as client:
        assert _failed_login(client, 21) == 401
    with _from_home(app) as client:
        assert _failed_login(client, 22) == 401


def test_forged_headers_of_an_untrusted_peer_do_not_change_the_count(engine: Engine) -> None:
    app = _app(TUNNEL, engine)

    with _from_home(app) as client:
        statuses = [_failed_login(client, n, f"198.51.100.{n}") for n in range(20)]
        assert statuses == [401] * 20
        assert _failed_login(client, 20, "198.51.100.99") == 429
    with _from_home(app, peer="192.168.1.21") as client:
        assert _failed_login(client, 21, "192.168.1.20") == 401


@pytest.mark.parametrize(
    ("peer", "forged_scheme", "secure"),
    [("192.168.1.20", "https", False), ("203.0.113.9", "http", True)],
)
def test_forged_headers_of_an_untrusted_peer_do_not_change_secure(
    peer: str, forged_scheme: str, secure: bool, engine: Engine
) -> None:
    forged = {"X-Forwarded-Proto": forged_scheme, "X-Forwarded-For": "127.0.0.1"}

    with _from_home(_app(TUNNEL, engine), peer=peer) as client:
        _accept(client, engine, "casa@example.com")
        client.headers.update(forged)
        issued = _login(client, "casa@example.com")
        logout = client.post("/auth/logout")

    assert _is_secure(issued) is secure
    assert _is_secure(logout) is secure


def test_new_links_start_with_the_public_address(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    # A file database: the operator's commands open their own engine, from the environment.
    database_url = f"sqlite:///{tmp_path / 'cli.db'}"
    monkeypatch.setenv("APOSTROPHE_SECRET_KEY", "k")
    monkeypatch.setenv("APOSTROPHE_DATABASE_URL", database_url)
    monkeypatch.setenv("APOSTROPHE_PUBLIC_URL", TUNNEL_URL)
    monkeypatch.setenv("APOSTROPHE_TRUSTED_PROXIES", ",".join(readme_tunnel_value()))
    engine = make_engine(database_url)

    with _from_home(_app(Settings.from_env(), engine)) as client:
        _accept(client, engine, "casa@example.com")
        invitation = client.post("/invitations")
    assert main(["invite-business"], clock=CLOCK) == 0
    invite_output = capsys.readouterr().out
    assert main(["reset-password", "casa@example.com"], clock=CLOCK) == 0
    reset_output = capsys.readouterr().out
    engine.dispose()

    assert invitation.json()["url"].startswith(f"{TUNNEL_URL}/invitation/")
    assert invite_output.startswith(f"{TUNNEL_URL}/invitation/")
    assert reset_output.startswith(f"{TUNNEL_URL}/reset/")

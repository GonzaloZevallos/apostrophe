"""`secure_cookie` (app/accounts/adapters/deps.py): the one decision of `Secure` on the
session cookie, over a matrix of peers and headers through a throwaway route. The base URL
is http unless a case says otherwise, so a rule that read the request's scheme would fail.
"""

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.accounts.adapters.deps import SecureCookieDep
from app.settings import Settings

HTTP = "http://app.example"
HTTPS = "https://app.example"
LOOPBACK_PROXY = ("127.0.0.1/32",)
RENDER = ("10.0.0.0/8", "172.16.0.0/12", "192.168.0.0/16")

# The tunnel's values: `cloudflared` on the same computer, an https public address.
TUNNEL = Settings(secret_key="k", public_url=HTTPS, trusted_proxies=LOOPBACK_PROXY)
# The public address is still http, or was never changed from the home one.
TUNNEL_HTTP = Settings(secret_key="k", public_url=HTTP, trusted_proxies=LOOPBACK_PROXY)
NO_PROXY_HTTP = Settings(secret_key="k", public_url=HTTP)
RENDER_HTTPS = Settings(secret_key="k", public_url=HTTPS, trusted_proxies=RENDER)

HOME_PEERS = ["10.0.0.7", "10.255.255.255", "172.16.0.1", "172.31.255.255", "192.168.1.20"]
NOT_HOME_PEERS = [
    "172.32.0.1",
    "172.15.255.255",
    "100.64.0.1",
    "169.254.10.10",
    "203.0.113.9",
    "127.0.0.2",
    "::1",
    "fd00::7",
    "fe80::7",
]
FORGED = {
    "X-Forwarded-For": "127.0.0.1",
    "X-Forwarded-Proto": "https",
    "X-Forwarded-Ssl": "on",
    "Forwarded": "for=127.0.0.1;proto=https",
}
FORGED_HTTP = {"X-Forwarded-For": "192.168.1.20", "X-Forwarded-Proto": "http"}
Headers = dict[str, str] | list[tuple[str, str]]


def _secure(
    settings: Settings, peer: str, headers: Headers | None = None, base_url: str = HTTP
) -> bool:
    app = FastAPI()
    app.state.settings = settings

    @app.get("/secure")
    def secure(answer: SecureCookieDep) -> dict[str, bool]:
        return {"secure": answer}

    with TestClient(app, base_url=base_url, client=(peer, 12345)) as client:
        response = client.get("/secure", headers=headers or {})
    result: bool = response.json()["secure"]
    return result


@pytest.mark.parametrize("peer", HOME_PEERS)
def test_a_home_peer_gets_no_secure_under_the_tunnel_values(peer: str) -> None:
    assert _secure(TUNNEL, peer) is False


@pytest.mark.parametrize("peer", NOT_HOME_PEERS)
def test_a_peer_outside_the_home_ranges_keeps_secure(peer: str) -> None:
    assert _secure(TUNNEL, peer) is True


@pytest.mark.parametrize("proxies", [("::1/128",), ("127.0.0.2/32",)])
@pytest.mark.parametrize("headers", [None, FORGED, FORGED_HTTP])
def test_an_untrusted_loopback_peer_never_loses_secure(
    proxies: tuple[str, ...], headers: dict[str, str] | None
) -> None:
    settings = Settings(secret_key="k", public_url=HTTPS, trusted_proxies=proxies)

    assert _secure(settings, "127.0.0.1", headers) is True
    assert _secure(settings, "192.168.1.20", headers) is False


@pytest.mark.parametrize(
    "proxies", [("127.0.0.1/32", "192.168.0.0/16"), ("127.0.0.1/32", "203.0.113.0/24")]
)
def test_a_trusted_range_beyond_loopback_takes_the_home_exception_away(
    proxies: tuple[str, ...],
) -> None:
    settings = Settings(secret_key="k", public_url=HTTPS, trusted_proxies=proxies)

    assert _secure(settings, "10.0.0.7") is True


@pytest.mark.parametrize("peer", ["127.0.0.1", "192.168.1.20", "203.0.113.9"])
def test_without_proxies_an_http_install_is_never_secure(peer: str) -> None:
    assert _secure(NO_PROXY_HTTP, peer, FORGED) is False


@pytest.mark.parametrize("peer", ["10.1.2.3", "192.168.1.20", "203.0.113.9", "127.0.0.1"])
def test_render_ranges_with_an_https_address_stay_secure(peer: str) -> None:
    assert _secure(RENDER_HTTPS, peer) is True
    assert _secure(RENDER_HTTPS, peer, FORGED_HTTP) is True


@pytest.mark.parametrize(
    ("headers", "expected"),
    [
        ({}, False),
        ({"X-Forwarded-Proto": "https"}, True),
        ({"X-Forwarded-Proto": "HTTPS"}, True),
        ({"X-Forwarded-Proto": "http"}, False),
        ({"X-Forwarded-Proto": "http, https"}, True),
        ({"X-Forwarded-Proto": "https, http"}, False),
        ({"X-Forwarded-Proto": "https,"}, False),
        ({"X-Forwarded-Proto": ""}, False),
        ([("X-Forwarded-Proto", "http"), ("X-Forwarded-Proto", "https")], True),
        ([("X-Forwarded-Proto", "https"), ("X-Forwarded-Proto", "http")], False),
        ([("X-Forwarded-Proto", "https"), ("X-Forwarded-Proto", "")], False),
    ],
)
def test_a_trusted_peer_is_secure_by_the_last_forwarded_scheme(
    headers: Headers, expected: bool
) -> None:
    assert _secure(TUNNEL_HTTP, "127.0.0.1", headers) is expected


@pytest.mark.parametrize("headers", [None, FORGED_HTTP])
def test_a_trusted_peer_stays_secure_under_an_https_address(
    headers: dict[str, str] | None,
) -> None:
    assert _secure(TUNNEL, "127.0.0.1", headers) is True


@pytest.mark.parametrize("settings", [TUNNEL, TUNNEL_HTTP], ids=["https", "http"])
@pytest.mark.parametrize("peer", ["192.168.1.20", "203.0.113.9"])
@pytest.mark.parametrize("headers", [FORGED, FORGED_HTTP])
def test_no_header_of_an_untrusted_peer_changes_the_answer(
    settings: Settings, peer: str, headers: dict[str, str]
) -> None:
    assert _secure(settings, peer, headers) is _secure(settings, peer)


@pytest.mark.parametrize("base_url", [HTTP, HTTPS])
def test_the_scheme_of_the_request_itself_is_not_read(base_url: str) -> None:
    assert _secure(TUNNEL_HTTP, "203.0.113.9", base_url=base_url) is False
    assert _secure(TUNNEL, "192.168.1.20", base_url=base_url) is False
    assert _secure(TUNNEL, "203.0.113.9", base_url=base_url) is True


@pytest.mark.parametrize("settings", [TUNNEL, TUNNEL_HTTP], ids=["https", "http"])
def test_an_unreadable_peer_follows_the_public_address(settings: Settings) -> None:
    assert _secure(settings, "not-an-address", FORGED) is settings.public_url_is_https

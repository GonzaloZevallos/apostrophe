"""The tunnel values an Operator pastes, read from the documents themselves: the value in
`README.md`'s tunnel section gives a `Secure` cookie through the Tunnel and one without it
at home, and no value labelled for the Tunnel (there or in `scripts/serve.sh`) trusts
anything wider than loopback.
"""

from __future__ import annotations

import re
from pathlib import Path

from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.accounts.adapters.deps import SecureCookieDep
from app.settings import Settings

REPO_ROOT = Path(__file__).resolve().parents[2]
# An address or range has a "." or a ":", so a word after a comma is not taken for one.
_RANGE = r"[0-9a-fA-F]*[.:][0-9a-fA-F.:/]*[0-9a-fA-F]"
# Spaces after a comma belong to the value: `Settings.from_env` strips them.
VALUE = re.compile(rf"APOSTROPHE_TRUSTED_PROXIES=({_RANGE}(?:,[ \t]*{_RANGE})*)")


def _tunnel_section() -> str:
    text = (REPO_ROOT / "README.md").read_text(encoding="utf-8")
    match = re.search(r"^## [^\n]*Tunnel[^\n]*\n(.*?)(?=^## )", text, re.MULTILINE | re.DOTALL)
    assert match is not None, "README.md must have a tunnel section"
    return match.group(1)


def _documented_values(text: str) -> list[tuple[str, ...]]:
    return [tuple(cidr.strip() for cidr in value.split(",")) for value in VALUE.findall(text)]


def readme_tunnel_value() -> tuple[str, ...]:
    """The proxy value an Operator pastes from `README.md`'s tunnel section."""
    return _documented_values(_tunnel_section())[0]


def _wider_than_loopback(name: str, text: str) -> list[str]:
    values = _documented_values(text)
    if not values:
        return [f"{name}: documents no tunnel value"]
    return [
        f"{name}: {','.join(value)} trusts more than loopback"
        for value in values
        if not Settings(secret_key="k", trusted_proxies=value).trusts_only_loopback()
    ]


def _secure(settings: Settings, peer: str, headers: dict[str, str] | None = None) -> bool:
    app = FastAPI()
    app.state.settings = settings

    @app.get("/secure")
    def secure(answer: SecureCookieDep) -> dict[str, bool]:
        return {"secure": answer}

    with TestClient(app, client=(peer, 12345)) as client:
        response = client.get("/secure", headers=headers or {})
    result: bool = response.json()["secure"]
    return result


def test_the_readme_value_gives_secure_through_the_tunnel_and_not_at_home() -> None:
    settings = Settings(
        secret_key="k", public_url="https://shop.example", trusted_proxies=readme_tunnel_value()
    )

    assert _secure(settings, "127.0.0.1", {"X-Forwarded-Proto": "https"}) is True
    assert _secure(settings, "192.168.1.20") is False


def test_the_check_rejects_a_value_that_trusts_the_home_network() -> None:
    bad = "# APOSTROPHE_TRUSTED_PROXIES=127.0.0.1/32,192.168.0.0/16\n"

    assert _wider_than_loopback("bad.sh", bad) == [
        "bad.sh: 127.0.0.1/32,192.168.0.0/16 trusts more than loopback"
    ]


def test_the_check_reads_past_the_space_after_a_comma() -> None:
    bad = "APOSTROPHE_TRUSTED_PROXIES=127.0.0.1/32, 192.168.0.0/16\n"

    assert _wider_than_loopback("bad.sh", bad) == [
        "bad.sh: 127.0.0.1/32,192.168.0.0/16 trusts more than loopback"
    ]


def test_the_check_rejects_a_document_with_no_value() -> None:
    assert _wider_than_loopback("bad.sh", "#!/bin/sh\n") == ["bad.sh: documents no tunnel value"]


def test_every_documented_tunnel_value_trusts_only_loopback() -> None:
    serve = (REPO_ROOT / "scripts" / "serve.sh").read_text(encoding="utf-8")

    violations = _wider_than_loopback("README.md", _tunnel_section())
    violations += _wider_than_loopback("scripts/serve.sh", serve)

    assert violations == []


def test_the_documented_render_value_still_gives_secure_under_https() -> None:
    text = (REPO_ROOT / "deploy" / "README.md").read_text(encoding="utf-8")
    value = _documented_values(text)[0]
    settings = Settings(secret_key="k", public_url="https://shop.example", trusted_proxies=value)

    assert _secure(settings, "10.1.2.3", {"X-Forwarded-Proto": "https"}) is True
    assert _secure(settings, "10.1.2.3") is True
    assert _secure(settings, "192.168.1.20") is True

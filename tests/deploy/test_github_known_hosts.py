"""`deploy/github_known_hosts` pins GitHub's published ed25519 SSH host key, the one SSH
to the private backups repository is to be checked against.
"""

from __future__ import annotations

import base64
import binascii
import hashlib
from pathlib import Path

import pytest

REPO_ROOT = Path(__file__).resolve().parents[2]
KNOWN_HOSTS = REPO_ROOT / "deploy" / "github_known_hosts"

GITHUB_ED25519_FINGERPRINT = "+DiY3wvvV6TuJJhbpZisF/zLDA0zPMSvHdkr4UvCOqU"


def check_known_hosts(text: str) -> list[str]:
    """One line: `github.com ssh-ed25519 <key>`, no RSA or ECDSA key, a key that decodes
    as an ed25519 public-key blob and whose SHA256 fingerprint is the one GitHub publishes."""
    lines = [line for line in text.splitlines() if line.strip()]
    if len(lines) != 1 or not text.endswith("\n"):
        return [f"expected exactly one newline-terminated line, found {len(lines)}"]
    violations = [f"{bad} is forbidden" for bad in ("ssh-rsa", "ecdsa-") if bad in text]
    fields = lines[0].split(" ")
    if len(fields) != 3:
        return violations + ["the line is not '<host> <type> <key>'"]
    host, key_type, encoded = fields
    if host != "github.com":
        violations.append(f"host must be github.com, got {host!r}")
    if key_type != "ssh-ed25519":
        violations.append(f"type must be ssh-ed25519, got {key_type!r}")
    try:
        blob = base64.b64decode(encoded, validate=True)
    except binascii.Error:
        return violations + ["the key does not base64-decode"]
    if not blob.startswith(b"\x00\x00\x00\x0bssh-ed25519"):
        violations.append("the decoded key is not an ssh-ed25519 blob")
    fingerprint = base64.b64encode(hashlib.sha256(blob).digest()).rstrip(b"=").decode()
    if fingerprint != GITHUB_ED25519_FINGERPRINT:
        violations.append(f"fingerprint {fingerprint} is not GitHub's published one")
    return violations


_PINNED_LINE = (
    "github.com ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIOMqqnkVzrm0SdG6UOoqKLsabgH5C9okWi0dh2l9GKJl\n"
)


def test_the_known_hosts_checker_flags_a_changed_key_that_still_decodes() -> None:
    changed = _PINNED_LINE.replace("9GKJl", "9GKJm")

    assert base64.b64decode(changed.split()[2], validate=True)
    violations = check_known_hosts(changed)
    assert len(violations) == 1
    assert "fingerprint" in violations[0]


@pytest.mark.parametrize(
    "text",
    [
        _PINNED_LINE + _PINNED_LINE,
        "",
        _PINNED_LINE.rstrip("\n"),
        _PINNED_LINE.replace("github.com", "gitlab.com"),
        _PINNED_LINE.replace("ssh-ed25519", "ssh-rsa"),
        _PINNED_LINE + "github.com ecdsa-sha2-nistp256 AAAA\n",
        "github.com ssh-ed25519 not*base64\n",
        "github.com ssh-ed25519\n",
    ],
)
def test_the_known_hosts_checker_flags_each_malformed_file(text: str) -> None:
    assert check_known_hosts(text) != []


def test_deploy_github_known_hosts_is_githubs_pinned_ed25519_key() -> None:
    assert check_known_hosts(KNOWN_HOSTS.read_text()) == []

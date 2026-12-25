"""Throwaway `age` identities for the Sealed copy tests, and `pyrage` as they use it.

Every identity is generated at run time. `pyrage` is loaded with no skip: without it the
tests that import this fail.
"""

from __future__ import annotations

import importlib
from dataclasses import dataclass
from pathlib import Path
from typing import Protocol, cast


class _Recipient(Protocol):
    def __str__(self) -> str: ...


class _RecipientType(Protocol):
    def from_str(self, text: str, /) -> _Recipient: ...


class _Identity(Protocol):
    def to_public(self) -> _Recipient: ...

    def __str__(self) -> str: ...


class _IdentityType(Protocol):
    def generate(self) -> _Identity: ...

    def from_str(self, text: str, /) -> _Identity: ...


class _X25519(Protocol):
    Identity: _IdentityType
    Recipient: _RecipientType


class _Pyrage(Protocol):
    x25519: _X25519
    DecryptError: type[Exception]

    def decrypt(self, ciphertext: bytes, identities: list[_Identity]) -> bytes: ...

    def encrypt(self, plaintext: bytes, recipients: list[_Recipient]) -> bytes: ...


PYRAGE = cast(_Pyrage, importlib.import_module("pyrage"))


@dataclass(frozen=True)
class Key:
    identity_file: Path
    recipient: str


def _key(directory: Path, name: str = "identity") -> Key:
    """A new identity, in the file `age-keygen` would write."""
    identity = PYRAGE.x25519.Identity.generate()
    recipient = str(identity.to_public())
    identity_file = directory / f"{name}.txt"
    identity_file.write_text(
        f"# created: 2026-12-24T00:00:00Z\n# public key: {recipient}\n{identity}\n"
    )
    return Key(identity_file, recipient)


def _sealed(directory: Path, key: Key, plaintext: bytes) -> Path:
    path = directory / "built.age"
    recipient = PYRAGE.x25519.Recipient.from_str(key.recipient)
    path.write_bytes(PYRAGE.encrypt(plaintext, [recipient]))
    return path

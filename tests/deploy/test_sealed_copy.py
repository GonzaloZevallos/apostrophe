"""`scripts.backup_copy.seal`, opened again with `pyrage` and `tarfile`.

Every identity is a throwaway made here. `pyrage` is loaded with no skip: without it these
tests fail.
"""

from __future__ import annotations

import importlib
import io
import json
import os
import resource
import stat
import subprocess
import sys
import tarfile
from collections.abc import Buffer, Mapping
from dataclasses import dataclass
from pathlib import Path
from types import MappingProxyType
from typing import Protocol, cast

import pytest

from scripts.backup_copy import SealingFailed, seal

ROOT = Path(__file__).resolve().parents[2]
COUNTS = {"alembic_version": 1, "customer": 3, "sale": 0}
DATABASE = b"SQLite format 3\x00" + bytes(range(256)) * 8


class _Recipient(Protocol):
    def __str__(self) -> str: ...


class _Identity(Protocol):
    def to_public(self) -> _Recipient: ...

    def __str__(self) -> str: ...


class _IdentityType(Protocol):
    def generate(self) -> _Identity: ...

    def from_str(self, text: str, /) -> _Identity: ...


class _X25519(Protocol):
    Identity: _IdentityType


class _Pyrage(Protocol):
    x25519: _X25519
    DecryptError: type[Exception]

    def decrypt(self, ciphertext: bytes, identities: list[_Identity]) -> bytes: ...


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


def _identity(key: Key) -> _Identity:
    lines = key.identity_file.read_text().splitlines()
    (secret,) = [line for line in lines if not line.startswith("#")]
    return PYRAGE.x25519.Identity.from_str(secret)


def _recipient_file(directory: Path, text: str) -> Path:
    path = directory / "recipient.txt"
    path.write_text(text)
    return path


def _database(directory: Path, content: bytes = DATABASE) -> Path:
    path = directory / "copy.db"
    path.write_bytes(content)
    return path


def _open(sealed: Path, key: Key) -> dict[str, tuple[tarfile.TarInfo, bytes]]:
    plaintext = PYRAGE.decrypt(sealed.read_bytes(), [_identity(key)])
    members: dict[str, tuple[tarfile.TarInfo, bytes]] = {}
    with tarfile.open(fileobj=io.BytesIO(plaintext), mode="r:") as archive:
        for member in archive.getmembers():
            content = archive.extractfile(member)
            assert content is not None
            assert member.name not in members
            members[member.name] = (member, content.read())
    return members


def test_the_sealed_copy_holds_the_database_and_the_counts(tmp_path: Path) -> None:
    key = _key(tmp_path)
    sealed = tmp_path / "copy.age"

    seal(_database(tmp_path), COUNTS, sealed, _recipient_file(tmp_path, f"{key.recipient}\n"))

    members = _open(sealed, key)
    assert sorted(members) == ["apostrophe.db", "counts.json"]
    for member, _ in members.values():
        assert member.isreg()
        assert member.mode == 0o600
    assert members["apostrophe.db"][1] == DATABASE
    assert json.loads(members["counts.json"][1]) == {"tables": COUNTS}
    assert stat.S_IMODE(sealed.stat().st_mode) == 0o600


def _refused(
    database: Path, counts: Mapping[str, int], destination: Path, recipient_file: Path
) -> SealingFailed:
    with pytest.raises(SealingFailed) as raised:
        seal(database, counts, destination, recipient_file)
    error = raised.value
    assert str(error) == "the sealed copy could not be written"
    assert error.__cause__ is None
    assert error.__context__ is None
    return error


def test_a_symlink_to_the_database_is_sealed_as_the_database(tmp_path: Path) -> None:
    key = _key(tmp_path)
    link = tmp_path / "link.db"
    link.symlink_to(_database(tmp_path))
    sealed = tmp_path / "copy.age"

    seal(link, COUNTS, sealed, _recipient_file(tmp_path, key.recipient))

    member, content = _open(sealed, key)["apostrophe.db"]
    assert member.isreg()
    assert content == DATABASE


def test_counts_may_be_any_mapping(tmp_path: Path) -> None:
    key = _key(tmp_path)
    sealed = tmp_path / "copy.age"

    seal(
        _database(tmp_path),
        MappingProxyType(COUNTS),
        sealed,
        _recipient_file(tmp_path, f"# the Operator\n\n  {key.recipient}  \n\n"),
    )

    assert json.loads(_open(sealed, key)["counts.json"][1]) == {"tables": COUNTS}


def test_an_existing_destination_is_refused_and_kept(tmp_path: Path) -> None:
    key = _key(tmp_path)
    sealed = tmp_path / "copy.age"
    sealed.write_bytes(b"an earlier copy")

    _refused(_database(tmp_path), COUNTS, sealed, _recipient_file(tmp_path, key.recipient))

    assert sealed.read_bytes() == b"an earlier copy"


@pytest.mark.parametrize(
    "lines",
    [
        pytest.param([], id="none"),
        pytest.param(["# only a comment", ""], id="only-comments"),
        pytest.param(["{first}", "{second}"], id="several"),
        pytest.param(["age1-not-a-recipient"], id="unparseable"),
    ],
)
def test_a_recipient_file_without_exactly_one_recipient_is_refused(
    tmp_path: Path, lines: list[str]
) -> None:
    first, second = _key(tmp_path, "first"), _key(tmp_path, "second")
    text = "\n".join(lines).format(first=first.recipient, second=second.recipient)
    sealed = tmp_path / "copy.age"

    _refused(_database(tmp_path), COUNTS, sealed, _recipient_file(tmp_path, text))

    assert not sealed.exists()


@pytest.mark.parametrize("name", ["missing.txt", "."], ids=["missing", "a-directory"])
def test_an_unreadable_recipient_file_is_refused(tmp_path: Path, name: str) -> None:
    sealed = tmp_path / "copy.age"

    _refused(_database(tmp_path), COUNTS, sealed, tmp_path / name)

    assert not sealed.exists()


@pytest.mark.parametrize(
    "counts",
    [
        pytest.param({}, id="empty"),
        pytest.param(cast(Mapping[str, int], {"sale": 1, 7: 1}), id="non-string-name"),
        pytest.param({"sale": 1, "customer": True}, id="bool"),
        pytest.param(cast(Mapping[str, int], {"sale": 1, "customer": 1.0}), id="float"),
        pytest.param({"sale": 1, "customer": -1}, id="negative"),
        pytest.param(cast(Mapping[str, int], [("sale", 1)]), id="not-a-mapping"),
    ],
)
def test_bad_counts_write_nothing(tmp_path: Path, counts: Mapping[str, int]) -> None:
    key = _key(tmp_path)
    database = _database(tmp_path)
    recipient_file = _recipient_file(tmp_path, key.recipient)
    new, existing = tmp_path / "new.age", tmp_path / "existing.age"
    existing.write_bytes(b"an earlier copy")

    _refused(database, counts, new, recipient_file)
    _refused(database, counts, existing, recipient_file)

    assert not new.exists()
    assert existing.read_bytes() == b"an earlier copy"


def test_without_the_encryption_library_nothing_is_written(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    key = _key(tmp_path)
    sealed = tmp_path / "copy.age"
    monkeypatch.setitem(sys.modules, "pyrage", None)

    _refused(_database(tmp_path), COUNTS, sealed, _recipient_file(tmp_path, key.recipient))

    assert not sealed.exists()


def test_the_default_recipient_is_not_taken_from_the_working_directory(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    deploy = tmp_path / "deploy"
    deploy.mkdir()
    decoy = _key(tmp_path)
    (deploy / "age-recipient.txt").write_text(f"{decoy.recipient}\n")
    sealed = tmp_path / "copy.age"
    monkeypatch.chdir(tmp_path)

    seal(_database(tmp_path), COUNTS, sealed)

    with pytest.raises(PYRAGE.DecryptError):
        _open(sealed, decoy)


def test_a_write_that_fails_part_way_leaves_no_file(tmp_path: Path) -> None:
    key = _key(tmp_path)
    database = _database(tmp_path, bytes(64 * 1024))
    recipient_file = _recipient_file(tmp_path, key.recipient)
    sealed = tmp_path / "copy.age"
    # Only the soft limit, which this process may raise again. Python already ignores
    # SIGXFSZ, so going over it is an `OSError`.
    soft, hard = resource.getrlimit(resource.RLIMIT_FSIZE)
    resource.setrlimit(resource.RLIMIT_FSIZE, (4096, hard))
    try:
        _refused(database, COUNTS, sealed, recipient_file)
    finally:
        resource.setrlimit(resource.RLIMIT_FSIZE, (soft, hard))

    assert not sealed.exists()


class _InterruptedWriter(io.BufferedWriter):
    """Puts a few bytes on disk and is then interrupted."""

    def __init__(self, descriptor: int, interrupt: KeyboardInterrupt) -> None:
        super().__init__(io.FileIO(descriptor, "wb"))
        self._interrupt = interrupt

    def write(self, buffer: Buffer, /) -> int:
        super().write(memoryview(buffer)[:8])
        self.flush()
        raise self._interrupt


@pytest.mark.parametrize("cleanup_fails", [False, True], ids=["removed", "unlink-fails"])
def test_an_interrupted_write_raises_the_interrupt_itself(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, cleanup_fails: bool
) -> None:
    key = _key(tmp_path)
    database = _database(tmp_path)
    recipient_file = _recipient_file(tmp_path, key.recipient)
    output = tmp_path / "output"
    output.mkdir()
    interrupt = KeyboardInterrupt()

    def interrupted(descriptor: int, mode: str) -> io.BufferedWriter:
        return _InterruptedWriter(descriptor, interrupt)

    def refuse_to_unlink(path: Path, missing_ok: bool = False) -> None:
        raise OSError("cannot unlink")

    with monkeypatch.context() as patched:
        patched.setattr(os, "fdopen", interrupted)
        if cleanup_fails:
            patched.setattr(Path, "unlink", refuse_to_unlink)
        with pytest.raises(KeyboardInterrupt) as raised:
            seal(database, COUNTS, output / "copy.age", recipient_file)

    assert raised.value is interrupt
    if not cleanup_fails:
        assert list(output.iterdir()) == []


def test_the_modules_import_without_the_encryption_library() -> None:
    script = "import sys; sys.modules['pyrage'] = None; import scripts.backup_copy, scripts.drill"

    imported = subprocess.run(
        [sys.executable, "-c", script], cwd=ROOT, capture_output=True, text=True, check=False
    )

    assert imported.returncode == 0, imported.stderr

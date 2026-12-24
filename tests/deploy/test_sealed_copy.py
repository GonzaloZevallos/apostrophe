"""`scripts.backup_copy`'s Sealed copy: `seal`, checked with `pyrage` and `tarfile`, and
`open_sealed`, fed copies that `seal` or this file built.

Every identity is a throwaway made here. `pyrage` is loaded with no skip: without it these
tests fail.
"""

from __future__ import annotations

import errno
import importlib
import io
import json
import os
import resource
import stat
import subprocess
import sys
import tarfile
from collections.abc import Buffer, Callable, Mapping
from dataclasses import dataclass
from pathlib import Path
from types import MappingProxyType
from typing import Literal, Protocol, cast

import pytest

from scripts.backup_copy import (
    EncryptionLibraryMissing,
    RowCountsInvalid,
    SealedCopyUnreadable,
    SealingFailed,
    open_sealed,
    seal,
)

ROOT = Path(__file__).resolve().parents[2]
COUNTS = {"alembic_version": 1, "customer": 3, "sale": 0}
DATABASE = b"SQLite format 3\x00" + bytes(range(256)) * 8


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


def _output(directory: Path) -> Path:
    """An empty directory for one `open_sealed` call."""
    path = directory / "opened"
    path.mkdir()
    return path


def test_opening_gives_back_the_database_and_the_counts(tmp_path: Path) -> None:
    key = _key(tmp_path)
    sealed = tmp_path / "copy.age"
    seal(_database(tmp_path), COUNTS, sealed, _recipient_file(tmp_path, key.recipient))
    output = _output(tmp_path)

    database, counts = open_sealed(sealed, key.identity_file, output)

    assert database == output / "apostrophe.db"
    assert database.read_bytes() == DATABASE
    assert stat.S_IMODE(database.stat().st_mode) == 0o600
    assert counts == COUNTS


# Larger than the 64 KiB chunk `age` authenticates at a time, so damage can come after it.
LARGE_DATABASE = DATABASE * 64
COUNTS_JSON = json.dumps({"tables": COUNTS}).encode()
GOOD_MEMBERS = (("apostrophe.db", DATABASE), ("counts.json", COUNTS_JSON))


def _link(name: str, target: str, kind: bytes = tarfile.SYMTYPE) -> tarfile.TarInfo:
    member = tarfile.TarInfo(name)
    member.type = kind
    member.linkname = target
    return member


def _tar(
    *members: tuple[str, bytes] | tarfile.TarInfo, mode: Literal["w:", "w:gz"] = "w:"
) -> bytes:
    buffer = io.BytesIO()
    with tarfile.open(fileobj=buffer, mode=mode) as archive:
        for entry in members:
            if isinstance(entry, tarfile.TarInfo):
                archive.addfile(entry)
                continue
            member = tarfile.TarInfo(entry[0])
            member.size = len(entry[1])
            archive.addfile(member, io.BytesIO(entry[1]))
    return buffer.getvalue()


def _sealed(directory: Path, key: Key, plaintext: bytes) -> Path:
    path = directory / "built.age"
    recipient = PYRAGE.x25519.Recipient.from_str(key.recipient)
    path.write_bytes(PYRAGE.encrypt(plaintext, [recipient]))
    return path


def _open_refused(
    error_type: type[Exception], message: str, sealed: Path, identity_file: Path, directory: Path
) -> None:
    output = _output(directory)
    with pytest.raises(error_type) as raised:
        open_sealed(sealed, identity_file, output)
    assert type(raised.value) is error_type
    assert str(raised.value) == message
    assert raised.value.__cause__ is None
    assert raised.value.__context__ is None
    assert list(output.iterdir()) == []


# Builds the sealed file and the identity file of one refused call.
Refused = Callable[[Path, Key], tuple[Path, Path]]


def _holding(plaintext: bytes) -> Refused:
    return lambda directory, key: (_sealed(directory, key, plaintext), key.identity_file)


def _identity_holding(content: bytes) -> Refused:
    def build(directory: Path, key: Key) -> tuple[Path, Path]:
        identity_file = directory / "other-identity.txt"
        identity_file.write_bytes(content)
        return _sealed(directory, key, _tar(*GOOD_MEMBERS)), identity_file

    return build


def _wrong_identity(directory: Path, key: Key) -> tuple[Path, Path]:
    return _sealed(directory, key, _tar(*GOOD_MEMBERS)), _key(directory, "wrong").identity_file


def _one_invalid_key_line(directory: Path, key: Key) -> tuple[Path, Path]:
    build = _identity_holding(key.identity_file.read_bytes() + b"not-a-key\n")
    return build(directory, key)


def _no_sealed_file(directory: Path, key: Key) -> tuple[Path, Path]:
    return directory / "missing.age", key.identity_file


def _sealed_is_a_directory(directory: Path, key: Key) -> tuple[Path, Path]:
    return directory, key.identity_file


def _no_identity_file(directory: Path, key: Key) -> tuple[Path, Path]:
    return _sealed(directory, key, _tar(*GOOD_MEMBERS)), directory / "missing.txt"


def _identity_is_a_directory(directory: Path, key: Key) -> tuple[Path, Path]:
    return _sealed(directory, key, _tar(*GOOD_MEMBERS)), directory


def _not_age(directory: Path, key: Key) -> tuple[Path, Path]:
    sealed = directory / "plain.age"
    sealed.write_bytes(_tar(*GOOD_MEMBERS))
    return sealed, key.identity_file


def _damaged(damage: Callable[[bytes], bytes]) -> Refused:
    def build(directory: Path, key: Key) -> tuple[Path, Path]:
        tar = _tar(("apostrophe.db", LARGE_DATABASE), ("counts.json", COUNTS_JSON))
        sealed = _sealed(directory, key, tar)
        sealed.write_bytes(damage(sealed.read_bytes()))
        return sealed, key.identity_file

    return build


def _flipped_near_the_end(content: bytes) -> bytes:
    return content[:-100] + bytes([content[-100] ^ 1]) + content[-99:]


@pytest.mark.parametrize(
    "build",
    [
        pytest.param(_wrong_identity, id="wrong-identity"),
        pytest.param(_identity_holding(b"\x80\x81\x82"), id="binary-identity"),
        pytest.param(_identity_holding(b"# created\n\n# public key\n"), id="no-key"),
        pytest.param(_one_invalid_key_line, id="one-invalid-key-line"),
        pytest.param(_no_sealed_file, id="no-sealed-file"),
        pytest.param(_sealed_is_a_directory, id="sealed-unreadable"),
        pytest.param(_no_identity_file, id="no-identity-file"),
        pytest.param(_identity_is_a_directory, id="identity-unreadable"),
        pytest.param(_not_age, id="not-age"),
        pytest.param(_damaged(lambda content: content[:-100]), id="truncated"),
        pytest.param(_damaged(_flipped_near_the_end), id="altered"),
        pytest.param(_holding(b"not a tar" * 100), id="not-a-tar"),
        pytest.param(_holding(_tar(*GOOD_MEMBERS, mode="w:gz")), id="compressed-tar"),
        pytest.param(_holding(_tar(("counts.json", COUNTS_JSON))), id="no-database"),
        pytest.param(
            _holding(
                _tar(
                    ("real.db", DATABASE),
                    _link("apostrophe.db", "real.db"),
                    ("counts.json", COUNTS_JSON),
                )
            ),
            id="database-is-a-symlink",
        ),
        pytest.param(
            _holding(
                _tar(
                    ("apostrophe.db", DATABASE),
                    ("real.json", COUNTS_JSON),
                    _link("counts.json", "real.json", tarfile.LNKTYPE),
                )
            ),
            id="counts-are-a-hard-link",
        ),
        # A 512-byte header, then 100 of the database's bytes: the cut is inside its data.
        pytest.param(_holding(_tar(*GOOD_MEMBERS)[: 512 + 100]), id="truncated-database"),
        # The database's header and 5 blocks of data, the counts' header, 4 bytes of them.
        pytest.param(
            _holding(_tar(*GOOD_MEMBERS)[: 512 + 5 * 512 + 512 + 4]),
            id="truncated-counts",
        ),
    ],
)
def test_a_copy_that_cannot_be_opened_is_refused(tmp_path: Path, build: Refused) -> None:
    sealed, identity_file = build(tmp_path, _key(tmp_path))

    _open_refused(
        SealedCopyUnreadable, "the sealed copy cannot be opened", sealed, identity_file, tmp_path
    )


@pytest.mark.parametrize(
    "counts",
    [
        pytest.param(None, id="absent"),
        pytest.param(b"not json", id="not-json"),
        pytest.param(b"\x80\x81", id="not-text"),
        pytest.param(b"[" * 100_000, id="deeply-nested"),
        pytest.param(b'[{"tables": {"sale": 1}}]', id="top-level-not-an-object"),
        pytest.param(b'{"sale": 1}', id="no-tables"),
        pytest.param(b'{"tables": {}}', id="empty-tables"),
        pytest.param(b'{"tables": [["sale", 1]]}', id="tables-not-an-object"),
        pytest.param(b'{"tables": {"sale": true}}', id="bool"),
        pytest.param(b'{"tables": {"sale": 1.0}}', id="float"),
        pytest.param(b'{"tables": {"sale": -1}}', id="negative"),
        pytest.param(b'{"tables": {"sale": "1"}}', id="string"),
        pytest.param(b'{"tables": {"customer": 3, "sale": null}}', id="null"),
    ],
)
def test_a_copy_without_valid_counts_writes_no_database(
    tmp_path: Path, counts: bytes | None
) -> None:
    key = _key(tmp_path)
    members = [("apostrophe.db", DATABASE)]
    if counts is not None:
        members.append(("counts.json", counts))
    sealed = _sealed(tmp_path, key, _tar(*members))

    _open_refused(
        RowCountsInvalid,
        "the row counts are absent or invalid",
        sealed,
        key.identity_file,
        tmp_path,
    )


def test_unknown_keys_and_members_are_ignored(tmp_path: Path) -> None:
    key = _key(tmp_path)
    counts = json.dumps({"tables": COUNTS, "made_by": "a later format"}).encode()
    plaintext = _tar(
        ("notes.txt", b"a later format"),
        ("../escaped.txt", b"never extracted"),
        ("apostrophe.db", DATABASE),
        ("counts.json", counts),
    )
    output = _output(tmp_path)

    database, opened = open_sealed(_sealed(tmp_path, key, plaintext), key.identity_file, output)

    assert opened == COUNTS
    assert list(output.iterdir()) == [database]
    assert not (tmp_path / "escaped.txt").exists()


@pytest.mark.parametrize("matching", [0, 1], ids=["first", "last"])
def test_any_key_of_the_identity_file_opens_the_copy(tmp_path: Path, matching: int) -> None:
    keys = [_key(tmp_path, "first"), _key(tmp_path, "second")]
    identity_file = tmp_path / "both.txt"
    identity_file.write_text("\n".join(key.identity_file.read_text() for key in keys))
    sealed = _sealed(tmp_path, keys[matching], _tar(*GOOD_MEMBERS))

    _, counts = open_sealed(sealed, identity_file, _output(tmp_path))

    assert counts == COUNTS


def test_without_the_encryption_library_nothing_is_opened(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    key = _key(tmp_path)
    sealed = _sealed(tmp_path, key, _tar(*GOOD_MEMBERS))
    monkeypatch.setitem(sys.modules, "pyrage", None)
    message = "the encryption library is not installed"
    absent = tmp_path / "absent"
    absent.mkdir()

    _open_refused(EncryptionLibraryMissing, message, sealed, key.identity_file, tmp_path)
    # Loaded before any file is touched: missing inputs do not change the answer.
    _open_refused(EncryptionLibraryMissing, message, absent / "a", absent / "b", absent)


def test_a_database_written_part_way_is_removed(tmp_path: Path) -> None:
    key = _key(tmp_path)
    tar = _tar(("apostrophe.db", bytes(64 * 1024)), ("counts.json", COUNTS_JSON))
    sealed = _sealed(tmp_path, key, tar)
    output = _output(tmp_path)
    soft, hard = resource.getrlimit(resource.RLIMIT_FSIZE)
    resource.setrlimit(resource.RLIMIT_FSIZE, (4096, hard))
    try:
        with pytest.raises(OSError) as raised:
            open_sealed(sealed, key.identity_file, output)
    finally:
        resource.setrlimit(resource.RLIMIT_FSIZE, (soft, hard))

    assert type(raised.value) is OSError
    assert raised.value.errno == errno.EFBIG
    assert list(output.iterdir()) == []


def test_an_existing_database_is_kept(tmp_path: Path) -> None:
    key = _key(tmp_path)
    sealed = _sealed(tmp_path, key, _tar(*GOOD_MEMBERS))
    output = _output(tmp_path)
    existing = output / "apostrophe.db"
    existing.write_bytes(b"an earlier database")

    with pytest.raises(FileExistsError) as raised:
        open_sealed(sealed, key.identity_file, output)

    assert type(raised.value) is FileExistsError
    assert list(output.iterdir()) == [existing]
    assert existing.read_bytes() == b"an earlier database"


def test_a_missing_directory_is_not_reported_as_a_bad_copy(tmp_path: Path) -> None:
    key = _key(tmp_path)
    sealed = _sealed(tmp_path, key, _tar(*GOOD_MEMBERS))
    missing = tmp_path / "missing"

    with pytest.raises(FileNotFoundError) as raised:
        open_sealed(sealed, key.identity_file, missing)

    assert type(raised.value) is FileNotFoundError
    assert not missing.exists()

"""Takes a copy of the live SQLite database without ever changing it.

Standalone: it imports neither `app` nor `scripts/drill.py`.
"""

from __future__ import annotations

import importlib
import io
import json
import os
import sqlite3
import tarfile
import time
from collections.abc import Mapping
from contextlib import closing, suppress
from pathlib import Path
from typing import IO, Protocol, cast

LOCK_RETRY_SECONDS = 0.02
# Matched on the primary code: every extended code of a lock is a lock.
LOCK_CODES = (sqlite3.SQLITE_BUSY, sqlite3.SQLITE_LOCKED)
# Matched on the full code: what a `mode=ro` connection meets while the database needs
# a writer to recover it. The app's own next connection does that, so a retry can work.
AWAITING_WRITER_CODES = (
    sqlite3.SQLITE_READONLY_ROLLBACK,
    sqlite3.SQLITE_READONLY_RECOVERY,
    sqlite3.SQLITE_READONLY_CANTINIT,
)
HAS_TABLES = "SELECT 1 FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'"
# A Sealed copy's two tar members; readers already sealed files depend on these names.
DATABASE_MEMBER = "apostrophe.db"
COUNTS_MEMBER = "counts.json"
# Found from this file, so the directory a caller runs in cannot swap the recipient.
RECIPIENT_FILE = Path(__file__).resolve().parents[1] / "deploy" / "age-recipient.txt"


class SourceBusy(RuntimeError):
    """The source could not be read just now; a caller may retry."""

    def __init__(self) -> None:
        super().__init__("the source database is busy")


class SourceUnusable(RuntimeError):
    """The source cannot be copied, and trying again will not help."""

    def __init__(self) -> None:
        super().__init__("the source database cannot be used")


class EncryptionLibraryMissing(RuntimeError):
    """`pyrage` cannot be imported where this runs."""

    def __init__(self) -> None:
        super().__init__("the encryption library is not installed")


class SealingFailed(RuntimeError):
    """No Sealed copy was written; a file that was already there is as it was."""

    def __init__(self) -> None:
        super().__init__("the sealed copy could not be written")


class SealedCopyUnreadable(RuntimeError):
    """The Sealed copy cannot be opened; no database was written."""

    def __init__(self) -> None:
        super().__init__("the sealed copy cannot be opened")


class RowCountsInvalid(RuntimeError):
    """The Sealed copy's row counts are absent or malformed; no database was written."""

    def __init__(self) -> None:
        super().__init__("the row counts are absent or invalid")


class _CountsRefused(RuntimeError):
    def __init__(self) -> None:
        super().__init__("the row counts are not acceptable")


class _RecipientType(Protocol):
    def from_str(self, text: str, /) -> object: ...


class _IdentityType(Protocol):
    def from_str(self, text: str, /) -> object: ...


class _X25519(Protocol):
    Identity: _IdentityType
    Recipient: _RecipientType


class _Pyrage(Protocol):
    """What this module uses of `pyrage`."""

    x25519: _X25519
    DecryptError: type[Exception]
    IdentityError: type[Exception]

    def encrypt(self, plaintext: bytes, recipients: list[object], /) -> bytes: ...

    def decrypt(self, ciphertext: bytes, identities: list[object], /) -> bytes: ...


def _pyrage() -> _Pyrage:
    """Loads `pyrage` on use, so this module and `scripts.drill` import without it."""
    missing = False
    try:
        module = importlib.import_module("pyrage")
    except ImportError:
        missing = True
    if missing:
        raise EncryptionLibraryMissing
    return cast(_Pyrage, module)


def _is_lock(code: int) -> bool:
    return code & 0xFF in LOCK_CODES


def _classified(error: sqlite3.Error) -> SourceBusy | SourceUnusable:
    code: int | None = getattr(error, "sqlite_errorcode", None)
    if code is not None and (_is_lock(code) or code in AWAITING_WRITER_CODES):
        return SourceBusy()
    return SourceUnusable()


def _read_only(source: Path) -> sqlite3.Connection:
    """The one way a source is opened: `mode=ro`, so it is neither changed nor created."""
    try:
        uri = source.resolve().as_uri() + "?mode=ro"
        # `timeout=0`: the default 5 second busy timeout would delay a caller's deadline.
        return sqlite3.connect(uri, uri=True, timeout=0)
    except sqlite3.Error as error:
        raise _classified(error) from None


def check_source(source: Path) -> None:
    """Raises `SourceUnusable` for a `source` with no tables or that is no database, and
    `SourceBusy` (a caller may retry) for a lock or a hot journal. It reads nothing but
    `sqlite_master`, and never changes or creates the source.
    """
    with closing(_read_only(source)) as reader:
        try:
            table = reader.execute(HAS_TABLES).fetchone()
        except sqlite3.Error as error:
            raise _classified(error) from None
    if table is None:
        raise SourceUnusable


def snapshot(source: Path, destination: Path, deadline: float) -> None:
    """Writes a consistent copy of `source`, in the same journal mode, into the new file
    `destination`, created with mode 0600.

    `deadline` is a `time.monotonic()` instant that bounds the wait for a lock, not the
    copying. Raises `SourceBusy` (a caller may retry), `SourceUnusable`, or the `OSError`
    of creating `destination`, `FileExistsError` for one that exists and stays as it was.
    Any failure after that creation removes it.

    The source's main file never changes. A WAL source with no app running may gain
    `-wal` and `-shm` files beside it, so run this as the app's own user. A full disk
    while copying is reported as `SourceUnusable`.
    """

    def give_up_on_a_late_lock(status: int, remaining: int, total: int) -> None:
        if _is_lock(status) and time.monotonic() >= deadline:
            raise SourceBusy

    with closing(_read_only(source)) as reader:
        descriptor = os.open(destination, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600)
        try:
            os.close(descriptor)
            with closing(sqlite3.connect(destination)) as writer:
                reader.backup(
                    writer, pages=-1, progress=give_up_on_a_late_lock, sleep=LOCK_RETRY_SECONDS
                )
                if writer.execute(HAS_TABLES).fetchone() is None:
                    raise SourceUnusable
        except BaseException as error:
            reader.close()
            destination.unlink(missing_ok=True)
            if isinstance(error, sqlite3.Error):
                raise _classified(error) from None
            raise


def _checked_counts(counts: object) -> dict[str, int]:
    """The rows of each table as a new `dict`; one bad entry refuses them all."""
    if not isinstance(counts, Mapping):
        raise _CountsRefused
    checked: dict[str, int] = {}
    for table, rows in counts.items():
        # `type`, not `isinstance`: `True` is an `int` and is not a row count.
        if not isinstance(table, str) or type(rows) is not int or rows < 0:
            raise _CountsRefused
        checked[table] = rows
    if not checked:
        raise _CountsRefused
    return checked


def _only_recipient(recipient_file: Path) -> str:
    lines = (line.strip() for line in recipient_file.read_text(encoding="utf-8").splitlines())
    (recipient,) = [line for line in lines if line and not line.startswith("#")]
    return recipient


def _tar_of(members: Mapping[str, bytes]) -> bytes:
    """An uncompressed tar, built in memory from headers that carry no owner, time or link."""
    buffer = io.BytesIO()
    with tarfile.open(fileobj=buffer, mode="w:") as archive:
        for name, content in members.items():
            member = tarfile.TarInfo(name)
            member.size = len(content)
            member.mode = 0o600
            archive.addfile(member, io.BytesIO(content))
    return buffer.getvalue()


def _write_new_file(destination: Path, content: bytes) -> None:
    """Writes `content` into the new file `destination`, created with mode 0600, and
    removes that file if anything stops the write. A file already there stays as it was.
    """
    # Outside the `try`: a refused creation means the file is not ours to remove.
    descriptor = os.open(destination, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    try:
        with os.fdopen(descriptor, "wb") as output:
            output.write(content)
    except BaseException:
        # A failed removal must not replace the error that stopped the write.
        with suppress(OSError):
            destination.unlink()
        raise


def seal(
    copy: Path,
    counts: Mapping[str, int],
    destination: Path,
    recipient_file: Path = RECIPIENT_FILE,
) -> None:
    """Writes the Sealed copy of the database at `copy`, with `counts` as its row counts,
    into the new file `destination`, created with mode 0600.

    `recipient_file` holds exactly one `age` recipient; blank lines and `#` comments are
    ignored. Raises `SealingFailed` on any failure, a missing `pyrage` or a `destination`
    that exists included; only a file this call created is removed.

    It neither checks the database nor compares `counts` with it: both are the caller's
    duty. The database, its tar and the ciphertext are all held in memory, which grows
    linearly with the database; accepted under the README's 90 MB limit.
    """
    failed = False
    try:
        tables = _checked_counts(counts)
        pyrage = _pyrage()
        recipient = pyrage.x25519.Recipient.from_str(_only_recipient(recipient_file))
        archive = _tar_of(
            {
                DATABASE_MEMBER: copy.read_bytes(),
                COUNTS_MEMBER: json.dumps({"tables": tables}).encode(),
            }
        )
        _write_new_file(destination, pyrage.encrypt(archive, [recipient]))
    except Exception:
        failed = True
    if failed:
        raise SealingFailed


def _plaintext(pyrage: _Pyrage, sealed: Path, identity_file: Path) -> bytes:
    """`sealed`, decrypted in memory with every key that `identity_file` holds."""
    unreadable = False
    try:
        identity_text = identity_file.read_text(encoding="utf-8")
        ciphertext = sealed.read_bytes()
    except (OSError, UnicodeDecodeError):
        unreadable = True
    if unreadable:
        raise SealedCopyUnreadable
    lines = (line.strip() for line in identity_text.splitlines())
    keys = [line for line in lines if line and not line.startswith("#")]
    if not keys:
        raise SealedCopyUnreadable
    try:
        identities = [pyrage.x25519.Identity.from_str(key) for key in keys]
        plaintext = pyrage.decrypt(ciphertext, identities)
    except (pyrage.IdentityError, pyrage.DecryptError):
        unreadable = True
    if unreadable:
        raise SealedCopyUnreadable
    return plaintext


def _content(archive: tarfile.TarFile, member: tarfile.TarInfo | None) -> bytes:
    """What a regular file in the tar holds; `extractfile` alone would follow a link."""
    if member is None or not member.isfile():
        raise SealedCopyUnreadable
    return cast(IO[bytes], archive.extractfile(member)).read()


def _members_in(plaintext: bytes) -> tuple[bytes, bytes | None]:
    """The database and the counts, `None` when absent, read from the tar in memory."""
    unreadable = False
    try:
        with tarfile.open(fileobj=io.BytesIO(plaintext), mode="r:") as archive:
            # By exact name; of a repeated one, the last wins.
            members = {member.name: member for member in archive.getmembers()}
            database = _content(archive, members.get(DATABASE_MEMBER))
            counts_member = members.get(COUNTS_MEMBER)
            counts = None if counts_member is None else _content(archive, counts_member)
    except (tarfile.TarError, ValueError, OverflowError, RecursionError):
        unreadable = True
    if unreadable:
        raise SealedCopyUnreadable
    return database, counts


def _counts_in(content: bytes | None) -> dict[str, int]:
    if content is not None:
        with suppress(ValueError, RecursionError, _CountsRefused):
            document = json.loads(content)
            if isinstance(document, dict):
                return _checked_counts(document.get("tables"))
    raise RowCountsInvalid


def open_sealed(sealed: Path, identity_file: Path, directory: Path) -> tuple[Path, dict[str, int]]:
    """Writes the database of the Sealed copy `sealed` into `directory`, as a new file with
    mode 0600, and returns that file and the row counts the copy carries. It does not
    compare the counts with the database.

    `identity_file` is the file `age-keygen` writes, with X25519 keys; every key is tried.
    Raises `SealedCopyUnreadable`, `RowCountsInvalid` or `EncryptionLibraryMissing`, and
    none of them leaves a database behind. A failure to write it is not translated:
    `FileExistsError` for a file that was there and stays as it was, or another `OSError`
    after removing what this call created.

    The ciphertext, its tar and the database are all held in memory, a few copies at once,
    which grows linearly with the database.
    """
    pyrage = _pyrage()
    database, counts_member = _members_in(_plaintext(pyrage, sealed, identity_file))
    counts = _counts_in(counts_member)
    destination = directory / DATABASE_MEMBER
    _write_new_file(destination, database)
    return destination, counts

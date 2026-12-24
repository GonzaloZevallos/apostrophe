"""Takes a copy of the live SQLite database without ever changing it.

Standalone: it imports neither `app` nor `scripts/drill.py`.
"""

from __future__ import annotations

import os
import sqlite3
import time
from contextlib import closing
from pathlib import Path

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


class SourceBusy(RuntimeError):
    """The source could not be read just now; a caller may retry."""

    def __init__(self) -> None:
        super().__init__("the source database is busy")


class SourceUnusable(RuntimeError):
    """The source cannot be copied, and trying again will not help."""

    def __init__(self) -> None:
        super().__init__("the source database cannot be used")


def _is_lock(code: int) -> bool:
    return code & 0xFF in LOCK_CODES


def _classified(error: sqlite3.Error) -> SourceBusy | SourceUnusable:
    code: int | None = getattr(error, "sqlite_errorcode", None)
    if code is not None and (_is_lock(code) or code in AWAITING_WRITER_CODES):
        return SourceBusy()
    return SourceUnusable()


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

    try:
        # `timeout=0`: the default 5 second busy timeout would delay the deadline.
        uri = source.resolve().as_uri() + "?mode=ro"
        reader = sqlite3.connect(uri, uri=True, timeout=0)
    except sqlite3.Error as error:
        raise _classified(error) from None
    with closing(reader):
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

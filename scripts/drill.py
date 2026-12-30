"""Proves a Sealed copy can be recovered — integrity, recorded row counts, recency and
Product photo checksums — with no effect on the running app (PRD criterion 3).

The readings are functions over plain SQLite file paths, imported straight into
`tests/deploy/test_drill.py`; the CLI (`main`) opens the copy in a temporary directory of
its own, checks it, removes it, then prints the report on stdout and says a failure in one
fixed line on stderr, telling a bad copy from a machine that could not run the drill. An
interruption (SIGINT, SIGHUP or SIGTERM) removes the directory too, and ends the run with
no verdict and an exit status of 128 plus the signal.
"""

from __future__ import annotations

import argparse
import hashlib
import os
import shutil
import signal
import sqlite3
import sys
import tempfile
from collections.abc import Callable, Mapping
from dataclasses import dataclass
from datetime import UTC, datetime
from pathlib import Path
from types import FrameType
from typing import NoReturn, TextIO

from scripts.backup_copy import (
    EncryptionLibraryMissing,
    RowCountsInvalid,
    SealedCopyUnreadable,
    open_sealed,
)

# `app/settings.py`'s own `DEFAULT_DATABASE_URL`, duplicated rather than imported:
# this script stays standalone from `app` (the same choice `scripts/backup_copy.py`
# makes).
DEFAULT_DATABASE_URL = "sqlite:///./apostrophe.db"
DATABASE_URL_KEY = "APOSTROPHE_DATABASE_URL"

# Exactly the tables whose loss the restore drill exists to bound (PRD criterion 3):
# `recorded_at` elsewhere (a catalog edit, say) says nothing about lost work.
RECENCY_TABLES = ("sale", "payment", "stock_entry", "expense")
COPY_AGE_WARNING_DAYS = 2
COPY_AGE_WARNING = (
    "warning: the latest recorded change is more than 2 days old. "
    "This measures the last recorded change, not the age of the copy."
)
# Primary SQLite result codes that speak of this machine, not of the file being read.
MACHINE_CODES = frozenset(
    {sqlite3.SQLITE_FULL, sqlite3.SQLITE_CANTOPEN, sqlite3.SQLITE_READONLY, sqlite3.SQLITE_IOERR}
)
# The failure lines of `main`: the only words it says about a failure.
CANNOT_OPEN_LINE = "drill failed: the copy cannot be opened."
BAD_COUNTS_LINE = "drill failed: the row counts in the copy are absent or malformed."
NO_LIBRARY_LINE = "drill could not run: the encryption library is not installed."
CHECK_FAILED_LINE = (
    "check failed: the copy is damaged, cannot be read or does not match its recorded counts."
)
COULD_NOT_RUN_LINE = "drill could not run on this machine: this says nothing about the copy."
TEMPORARY_PREFIX = "apostrophe-drill-"
MAY_REMAIN_LINE = (
    "decrypted data may remain: the temporary directory could not be removed. "
    f"Delete the {TEMPORARY_PREFIX}* directory by hand."
)
INTERRUPTED_LINE = "drill interrupted: this run gives no verdict on the copy."
# The interruptions the drill cleans up after: a closed terminal, Ctrl+C and a plain `kill`.
SIGNALS = (signal.SIGHUP, signal.SIGINT, signal.SIGTERM)


@dataclass(frozen=True)
class Unread:
    """A reading the copy did not allow — never the same as a reading that found nothing."""


@dataclass(frozen=True)
class DrillReport:
    integrity: str | Unread
    row_counts: dict[str, int] | Unread
    latest_change: datetime | None | Unread


@dataclass(frozen=True)
class _Outcome:
    """What the work leaves to be printed once its directory has been removed."""

    report: str | None
    failure_line: str | None


class _Interrupted(BaseException):
    """What a caught signal raises. It is no `Exception`, so nothing that answers an
    ordinary failure can take it for one."""


def _ignore_signals() -> None:
    for signum in SIGNALS:
        signal.signal(signum, signal.SIG_IGN)


@dataclass
class _Run:
    """What one `main` call must still know when an interruption leaves nothing returned."""

    signal_number: int | None = None
    directory: str | None = None
    report_unflushed: bool = False

    def interrupt(self, signum: int, frame: FrameType | None) -> None:
        # The record comes first: raised inside a finalizer, the exception goes nowhere.
        if self.signal_number is None:
            self.signal_number = signum
        _ignore_signals()
        raise _Interrupted


def _say_nothing(unraisable: object) -> None:
    """In place of `sys.unraisablehook`: of two signals at almost the same moment, CPython
    reports the second through it, as exception text."""


def is_machine_problem(code: int | None) -> bool:
    """Whether a SQLite error code blames this machine rather than the copy. A short
    read is a truncated copy, though its primary code is an I/O error; an error with no
    code (text that is not UTF-8, say) is damage too."""
    if code is None or code == sqlite3.SQLITE_IOERR_SHORT_READ:
        return False
    return code & 0xFF in MACHINE_CODES


def printable_name(name: str) -> str:
    """A table name as it is safe to print: a hostile one cannot forge or break a line."""
    return name if name.isascii() and name.isprintable() else ascii(name)


def utc_time(value: str) -> datetime:
    """A stored time in UTC: one with no offset already is UTC, one with an offset is
    converted. Anything that is no such time is a `ValueError` (or `TypeError`)."""
    try:
        parsed = datetime.fromisoformat(value)
        if parsed.tzinfo is None:
            parsed = parsed.replace(tzinfo=UTC)
        return parsed.astimezone(UTC)
    except OverflowError as error:
        raise ValueError("stored time out of range") from error


def integrity(db_path: Path) -> str:
    """`"ok"` when the file is sound, `"not sound"` otherwise — never SQLite's own text.

    A database is a whole number of pages. A copy cut inside its last page is not, and
    `integrity_check` alone can miss it, reading the lost bytes as zeros."""
    size = db_path.stat().st_size  # as restored, before SQLite opens it
    connection = sqlite3.connect(db_path)
    try:
        row = connection.execute("PRAGMA integrity_check").fetchone()
        page_size = connection.execute("PRAGMA page_size").fetchone()[0]
    finally:
        connection.close()
    sound = size % page_size == 0 and row is not None and row[0] == "ok"
    return "ok" if sound else "not sound"


def row_counts(db_path: Path) -> dict[str, int]:
    """Every table's row count, `alembic_version` included."""
    connection = sqlite3.connect(db_path)
    try:
        tables = [
            name
            for (name,) in connection.execute(
                "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'"
            ).fetchall()
        ]
        counts: dict[str, int] = {}
        for table in sorted(tables):
            quoted = table.replace('"', '""')
            counts[table] = connection.execute(f'SELECT COUNT(*) FROM "{quoted}"').fetchone()[0]
        return counts
    finally:
        connection.close()


def latest_change(db_path: Path) -> datetime | None:
    """The newest `recorded_at` over exactly `sale`, `payment`, `stock_entry` and
    `expense` — the loss the drill's recency field bounds."""
    connection = sqlite3.connect(db_path)
    try:
        placeholders = ", ".join("?" for _ in RECENCY_TABLES)
        existing = {
            name
            for (name,) in connection.execute(
                f"SELECT name FROM sqlite_master WHERE type = 'table' AND name IN ({placeholders})",
                RECENCY_TABLES,
            ).fetchall()
        }
        latest: datetime | None = None
        for table in RECENCY_TABLES:
            if table not in existing:
                continue
            value = connection.execute(f'SELECT MAX(recorded_at) FROM "{table}"').fetchone()[0]
            if value is None:
                continue
            parsed = utc_time(value)
            if latest is None or parsed > latest:
                latest = parsed
        return latest
    finally:
        connection.close()


def photos_match(db_path: Path) -> bool:
    """Whether every Product photo's `checksum` is the lowercase hex SHA-256 of its stored
    thumbnail bytes followed by its stored photo bytes. A value that is empty or of another
    type does not match. A copy made before the table existed has no photo to check.

    One row is held at a time, never all the photos."""
    connection = sqlite3.connect(db_path)
    try:
        # TEXT comes back as its bytes: one that is not UTF-8 is a mismatch, not an error.
        connection.text_factory = bytes
        table = "SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'product_photo'"
        if connection.execute(table).fetchone() is None:
            return True
        # No name is quoted: SQLite reads a quoted column it lacks as a string.
        rows = connection.execute(
            "SELECT thumbnail, typeof(thumbnail), photo, typeof(photo), checksum,"
            " typeof(checksum) FROM product_photo"
        )
        for thumbnail, thumbnail_type, photo, photo_type, checksum, checksum_type in rows:
            if (thumbnail_type, photo_type, checksum_type) != (b"blob", b"blob", b"text"):
                return False
            if not (thumbnail and photo and checksum):
                return False
            digest = hashlib.sha256(thumbnail)
            digest.update(photo)
            if digest.hexdigest().encode() != checksum:
                return False
        return True
    finally:
        connection.close()


def compare_counts(a: dict[str, int], b: dict[str, int]) -> list[str]:
    """The tables whose recorded and counted row counts differ, named only — never a
    count or a row (CODING_STANDARDS section 9's principle, applied to backups too)."""
    tables = sorted(set(a) | set(b))
    return [table for table in tables if a.get(table) != b.get(table)]


def check_failed_line(differing: list[str]) -> str:
    """The line of a copy that does not pass: table names alone, never a count."""
    if not differing:
        return CHECK_FAILED_LINE
    names = ", ".join(printable_name(table) for table in differing)
    return f"{CHECK_FAILED_LINE} Tables that differ: {names}."


def copy_age_warning(latest_change: datetime, now: datetime) -> str | None:
    """Warns when the latest recorded change is more than 2 days old. It measures that
    change, not the age of the copy, which the drill does not know."""
    age_days = (now - latest_change).total_seconds() / 86400
    return COPY_AGE_WARNING if age_days > COPY_AGE_WARNING_DAYS else None


def sqlite_path(database_url: str, base_dir: Path) -> Path | None:
    """The file a `sqlite:///` URL names, relative paths resolved against `base_dir` —
    the same directory `scripts/serve.sh` `cd`s to before the app ever reads
    `APOSTROPHE_DATABASE_URL`, so a relative URL here names the same file it would
    there."""
    prefix = "sqlite:///"
    if database_url.startswith(prefix):
        path = Path(database_url[len(prefix) :])
        if not path.is_absolute():
            path = base_dir / path
        return path.resolve()
    return None


def _load_dotenv(path: Path) -> dict[str, str]:
    """A minimal `.env` reader, the same shape `scripts/serve.sh` sources (`set -a; .
    ./.env; set +a`): `KEY=VALUE` lines, an optional leading `export `, blank lines
    and `#` comments skipped. A value wrapped in matching single or double quotes has
    them stripped, the same as the shell would; an unwrapped value is taken as-is.

    It keeps `APOSTROPHE_DATABASE_URL` alone: every other line, the secrets among them,
    is skipped before its value is processed or stored."""
    if not path.is_file():
        return {}
    values: dict[str, str] = {}
    for line in path.read_text().splitlines():
        stripped = line.strip()
        if not stripped or stripped.startswith("#") or "=" not in stripped:
            continue
        if stripped.startswith("export "):
            stripped = stripped[len("export ") :]
        key, _, value = stripped.partition("=")
        if key.strip() != DATABASE_URL_KEY:
            continue
        value = value.strip()
        if len(value) >= 2 and value[0] == value[-1] and value[0] in ("'", '"'):
            value = value[1:-1]
        values[DATABASE_URL_KEY] = value
    return values


def resolve_live_database_url(env: Mapping[str, str], dotenv_path: Path) -> str:
    """The database URL the running app would actually use, in the same order
    `scripts/serve.sh` gives it precedence: `.env` first — sourcing it with `set -a;
    . ./.env; set +a` makes any assignment there overwrite a pre-existing export of
    the same name — then the real environment (whatever `.env` left untouched), then
    `Settings`' own default (`app/settings.py`'s `DEFAULT_DATABASE_URL`). Unset or
    empty counts the same as absent — the app falls back to the default either way."""
    from_dotenv = _load_dotenv(dotenv_path).get(DATABASE_URL_KEY, "")
    if from_dotenv:
        return from_dotenv
    from_env = env.get(DATABASE_URL_KEY, "")
    if from_env:
        return from_env
    return DEFAULT_DATABASE_URL


def _reading[T](read: Callable[[Path], T], db_path: Path) -> T | Unread:
    """One reading, caught on its own: damage leaves it `Unread`, while a machine
    problem is raised, so no reading already obtained reaches the report."""
    try:
        return read(db_path)
    except (sqlite3.Error, ValueError, TypeError) as error:
        if is_machine_problem(getattr(error, "sqlite_errorcode", None)):
            raise
        return Unread()


def _report_text(report: DrillReport, now: datetime) -> str:
    """The whole report, in ASCII. A reading that is `Unread` leaves out its block."""
    lines: list[str] = []
    if not isinstance(report.integrity, Unread):
        lines.append(f"integrity: {report.integrity}")
    if not isinstance(report.row_counts, Unread):
        lines.append("row counts:")
        lines.extend(
            f"  {printable_name(table)}: {count}" for table, count in report.row_counts.items()
        )
    latest = report.latest_change
    if latest is None:
        lines.append("latest change: none recorded")
    elif not isinstance(latest, Unread):
        lines.append(f"latest change: {latest.isoformat(sep=' ', timespec='seconds')}")
        warning = copy_age_warning(latest, now)
        if warning is not None:
            lines.append(warning)
    return "".join(f"{line}\n" for line in lines)


def _discard(stream: TextIO) -> None:
    """Points the stream's descriptor at `os.devnull`, so that what could not be written
    is not flushed again at shutdown, with a message and an exit status of CPython's own."""
    try:
        descriptor = stream.fileno()
        devnull = os.open(os.devnull, os.O_WRONLY)
        os.dup2(devnull, descriptor)
    except (AttributeError, OSError, ValueError):
        # No stream (closed at startup), or one with no descriptor: nothing to flush.
        pass


def _write_report(text: str, run: _Run) -> None:
    run.report_unflushed = True
    sys.stdout.write(text)
    sys.stdout.flush()
    run.report_unflushed = False


def _write_failure(text: str) -> None:
    """The one way to stderr. With that stream closed, `print` and `argparse` write on
    stdout instead; here what cannot be said is lost and the exit status stands."""
    try:
        sys.stderr.write(f"{text}\n")
        sys.stderr.flush()
    except Exception:
        _discard(sys.stderr)


class _Parser(argparse.ArgumentParser):
    def error(self, message: str) -> NoReturn:
        # `message` repeats what was typed, a path perhaps: it is never written.
        _write_failure(f"{self.format_usage()}error: wrong arguments; nothing was opened.")
        self.exit(2)


def _machine_clock() -> datetime:
    return datetime.now(UTC)


def _check(
    sealed: Path, identity_file: Path, directory: Path, clock: Callable[[], datetime]
) -> _Outcome:
    """Opens `sealed` into `directory` and reports on its database. Prints nothing."""
    try:
        copy, recorded = open_sealed(sealed, identity_file, directory)
        # `integrity` goes first: it takes the file's size before SQLite has opened it.
        soundness = _reading(integrity, copy)
        counts = _reading(row_counts, copy)
        photos = _reading(photos_match, copy)
        report = DrillReport(soundness, counts, latest_change=_reading(latest_change, copy))
        text = _report_text(report, clock())
    except SealedCopyUnreadable:
        return _Outcome(None, CANNOT_OPEN_LINE)
    except RowCountsInvalid:
        return _Outcome(None, BAD_COUNTS_LINE)
    except EncryptionLibraryMissing:
        return _Outcome(None, NO_LIBRARY_LINE)
    except Exception:
        return _Outcome(None, COULD_NOT_RUN_LINE)
    counted = report.row_counts
    differing = [] if isinstance(counted, Unread) else compare_counts(recorded, counted)
    if photos is False and not isinstance(counted, Unread):
        differing = sorted({*differing, "product_photo"})
    unread = isinstance(counted, Unread) or isinstance(report.latest_change, Unread)
    passed = report.integrity == "ok" and photos is True and not unread and not differing
    return _Outcome(text, None if passed else check_failed_line(differing))


def _is_gone(directory: str) -> bool:
    """Only `FileNotFoundError` proves it: any other answer leaves the doubt."""
    try:
        os.lstat(directory)
    except FileNotFoundError:
        return True
    except OSError:
        pass
    return False


def _remove(directory: str | None) -> None:
    if directory is not None:
        shutil.rmtree(directory, ignore_errors=True)


def _check_in_own_directory(
    sealed: Path, identity_file: Path, clock: Callable[[], datetime], run: _Run
) -> _Outcome:
    """Checks `sealed` in a directory of its own, removed before this returns or raises.
    An interruption can cut one removal short, so there are two."""
    try:
        try:
            # Read first, changing nothing: the call that blocks runs pending handlers, and
            # one that raises there takes the previous mask with it.
            unblocked = signal.pthread_sigmask(signal.SIG_BLOCK, ())
            try:
                # No signal may fall between a directory that exists and its recorded name.
                signal.pthread_sigmask(signal.SIG_BLOCK, SIGNALS)
                # `dir` is named: a bare call silently falls back to another directory when
                # `TMPDIR` is unusable, and decrypted data would land where nobody looks.
                directory = tempfile.mkdtemp(
                    prefix=TEMPORARY_PREFIX, dir=os.environ.get("TMPDIR") or None
                )
                run.directory = directory
            finally:
                signal.pthread_sigmask(signal.SIG_SETMASK, unblocked)
            return _check(sealed, identity_file, Path(directory), clock)
        finally:
            _remove(run.directory)
    finally:
        _remove(run.directory)


def main(argv: list[str], *, clock: Callable[[], datetime] = _machine_clock) -> int:
    parser = _Parser(
        prog="python -m scripts.drill",
        allow_abbrev=False,
        description="Check that a Sealed copy can be recovered.",
    )
    parser.add_argument("sealed", type=Path, metavar="<copy.age>", help="the Sealed copy to check")
    parser.add_argument(
        "--identity",
        type=Path,
        required=True,
        metavar="<file>",
        help="the age identity file that opens it",
    )
    args = parser.parse_args(argv)

    run = _Run()
    previous = {signum: signal.getsignal(signum) for signum in SIGNALS}
    previous_hook = sys.unraisablehook
    # The line of a path that assigns no other: none can pass by saying nothing.
    line: str | None = COULD_NOT_RUN_LINE
    try:
        try:
            sys.unraisablehook = _say_nothing
            for signum in SIGNALS:
                signal.signal(signum, run.interrupt)
            outcome = _check_in_own_directory(args.sealed, args.identity, clock, run)
            line = outcome.failure_line
            # The record is asked: an interruption a finalizer swallowed reaches only it.
            if run.signal_number is None and outcome.report is not None:
                _write_report(outcome.report, run)
        except Exception:
            line = COULD_NOT_RUN_LINE
        _ignore_signals()
    except _Interrupted:
        pass

    try:
        if run.report_unflushed:
            _discard(sys.stdout)
        if run.directory is not None and not _is_gone(run.directory):
            line = MAY_REMAIN_LINE
        elif run.signal_number is not None:
            line = INTERRUPTED_LINE
        if line is not None:
            _write_failure(line)
    finally:
        for signum, handler in previous.items():
            # `None` is a handler that was not installed from Python: it cannot be put back.
            signal.signal(signum, signal.SIG_DFL if handler is None else handler)
        sys.unraisablehook = previous_hook
    if run.signal_number is not None:
        return 128 + run.signal_number
    return 0 if line is None else 1


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))

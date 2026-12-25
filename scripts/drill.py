"""Restores a database copy into a scratch path and proves it intact — integrity, row
counts and recency — with no effect on the running app (PRD criterion 3).

Functions over plain SQLite file paths, imported straight into
`tests/deploy/test_drill.py`; the CLI (`main`) refuses a scratch target equal to the
app's own configured database, prints the report on stdout and says a failure in one
fixed line on stderr, telling a damaged copy from a machine that could not run the drill.
"""

from __future__ import annotations

import argparse
import os
import shutil
import sqlite3
import sys
from collections.abc import Callable, Mapping
from dataclasses import dataclass
from datetime import UTC, datetime
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[1]
DEFAULT_DOTENV_PATH = REPO_ROOT / ".env"
# `app/settings.py`'s own `DEFAULT_DATABASE_URL`, duplicated rather than imported:
# this script stays standalone from `app` (the same choice `scripts/backup_copy.py`
# makes), since it must also run from a plain CLI invocation with no package on
# `sys.path` beyond its own directory.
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
# The two failure lines of `main`: the only words it says about a failure.
CHECK_FAILED_LINE = "check failed: the copy is damaged or cannot be read."
COULD_NOT_RUN_LINE = "drill could not run on this machine: this says nothing about the copy."


class RestoreTargetIsTheLiveDatabase(RuntimeError):
    pass


@dataclass(frozen=True)
class Unread:
    """A reading the copy did not allow — never the same as a reading that found nothing."""


@dataclass(frozen=True)
class DrillReport:
    integrity: str | Unread
    row_counts: dict[str, int] | Unread
    latest_change: datetime | None | Unread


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


def compare_counts(a: dict[str, int], b: dict[str, int]) -> list[str]:
    """The tables whose row count differs between two copies, named only — never a
    count or a row (CODING_STANDARDS section 9's principle, applied to backups too)."""
    tables = sorted(set(a) | set(b))
    return [table for table in tables if a.get(table) != b.get(table)]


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
    empty counts the same as absent — the app falls back to the default either way,
    and so must the drill's refusal, or it fails open exactly there (the case this
    function closes)."""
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


def restore_and_check(
    source: Path,
    target: Path,
    configured_database_url: str,
    *,
    app_root: Path = REPO_ROOT,
) -> DrillReport:
    """Copies `source` into the scratch `target` and reports on it — never on the
    running app's own database (PRD criterion 3: no effect on it). `app_root` is where
    a relative `configured_database_url` is resolved from; it defaults to this
    repository's root, the directory `scripts/serve.sh` runs the app from."""
    configured_path = sqlite_path(configured_database_url, app_root)
    if configured_path is not None and target.resolve() == configured_path:
        raise RestoreTargetIsTheLiveDatabase(str(target))
    shutil.copyfile(source, target)
    return DrillReport(
        integrity=_reading(integrity, target),
        row_counts=_reading(row_counts, target),
        latest_change=_reading(latest_change, target),
    )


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


def _discard_stdout() -> None:
    """Points stdout's descriptor at `os.devnull`, so that what could not be written is
    not flushed again at shutdown, with a message and an exit status of CPython's own."""
    try:
        descriptor = sys.stdout.fileno()
        devnull = os.open(os.devnull, os.O_WRONLY)
        os.dup2(devnull, descriptor)
    except (AttributeError, OSError, ValueError):
        # No stream (closed at startup), or one with no descriptor: nothing to flush.
        pass


def _write_report(text: str) -> None:
    try:
        sys.stdout.write(text)
        sys.stdout.flush()
    except Exception:
        _discard_stdout()
        raise


def _machine_clock() -> datetime:
    return datetime.now(UTC)


def main(argv: list[str], *, clock: Callable[[], datetime] = _machine_clock) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path, help="the backup copy to restore")
    parser.add_argument("target", type=Path, help="the scratch path to restore it into")
    args = parser.parse_args(argv)

    try:
        configured_url = resolve_live_database_url(os.environ, DEFAULT_DOTENV_PATH)
        report = restore_and_check(args.source, args.target, configured_url)
        _write_report(_report_text(report, clock()))
    except RestoreTargetIsTheLiveDatabase:
        raise
    except Exception:
        print(COULD_NOT_RUN_LINE, file=sys.stderr)
        return 1
    unread = isinstance(report.row_counts, Unread) or isinstance(report.latest_change, Unread)
    if report.integrity == "ok" and not unread:
        return 0
    print(CHECK_FAILED_LINE, file=sys.stderr)
    return 1


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))

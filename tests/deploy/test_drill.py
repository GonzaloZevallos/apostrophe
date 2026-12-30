"""The restore drill, at `main`, the command and its pure functions, over real SQLite files
and real Sealed copies (PRD criterion 3): the readings, the report and its warning, a
damaged copy told apart from a machine problem, the count comparison, and the drill's own
temporary directory. Every identity is a throwaway made here.
"""

from __future__ import annotations

import io
import json
import os
import shutil
import signal
import sqlite3
import stat
import subprocess
import sys
import tarfile
import tempfile
import time
from collections.abc import Callable, Iterator, Mapping
from contextlib import closing
from datetime import UTC, datetime, timedelta
from hashlib import sha256
from pathlib import Path
from types import FrameType

import pytest
from sqlalchemy.orm import Session

from app.accounts.adapters.tables import BusinessRow
from app.db import make_engine
from app.expenses.adapters.tables import ExpenseCategoryRow, ExpenseRow
from app.migrations.runner import upgrade_to_head
from app.payment_methods.adapters.tables import PaymentMethodRow
from app.payments.adapters.tables import PaymentRow
from app.product_photo.domain.photo import ProductPhoto
from app.settings import DEFAULT_DATABASE_URL as APP_DEFAULT_DATABASE_URL
from scripts import drill
from scripts.backup_copy import seal, snapshot
from scripts.drill import (
    DEFAULT_DATABASE_URL,
    _load_dotenv,
    check_failed_line,
    compare_counts,
    copy_age_warning,
    integrity,
    is_machine_problem,
    latest_change,
    main,
    photos_match,
    printable_name,
    resolve_live_database_url,
    row_counts,
    sqlite_path,
    utc_time,
)
from tests.conftest import MovableClock
from tests.deploy.age_keys import Key, _key, _sealed
from tests.product_photo.conftest import add_product, picture, store
from tests.product_photo.test_photo import PHOTO, THUMBNAIL

NOW = datetime(2026, 10, 4, 12, 0, tzinfo=UTC)
REPO_ROOT = Path(__file__).resolve().parents[2]


@pytest.fixture(autouse=True)
def temporary_root(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Iterator[Path]:
    """The drill's temporary root, which every case must leave empty."""
    root = tmp_path / "temporary"
    root.mkdir()
    monkeypatch.setattr(tempfile, "tempdir", str(root))
    monkeypatch.delenv("TMPDIR", raising=False)  # a developer's own would win
    yield root
    assert list(root.iterdir()) == []


def _migrated_file(path: Path) -> None:
    engine = make_engine(f"sqlite:///{path}")
    upgrade_to_head(engine)
    engine.dispose()


def _seed(path: Path, *, payment_at: datetime, expense_at: datetime) -> None:
    engine = make_engine(f"sqlite:///{path}")
    with Session(engine) as session:
        business = BusinessRow(name="Vivero Sur", language="en")
        session.add(business)
        session.flush()
        category = ExpenseCategoryRow(business_id=business.id, name="Flete", name_key="flete")
        session.add(category)
        session.flush()
        cash = PaymentMethodRow(
            business_id=business.id, name="Cash", name_key="cash", icon="banknote", position=1
        )
        session.add(cash)
        session.flush()
        session.add(
            PaymentRow(
                business_id=business.id,
                paid_on=payment_at.date(),
                amount=1000,
                payment_method_id=cash.id,
                recorded_at=payment_at,
            )
        )
        session.add(
            ExpenseRow(
                business_id=business.id,
                expense_category_id=category.id,
                spent_on=expense_at.date(),
                amount=500,
                detail="Flete semanal",
                recorded_at=expense_at,
            )
        )
        session.commit()
    engine.dispose()


@pytest.fixture
def source(tmp_path: Path) -> Path:
    path = tmp_path / "source.db"
    _migrated_file(path)
    _seed(path, payment_at=NOW, expense_at=datetime(2026, 10, 3, 9, 0, tzinfo=UTC))
    return path


def _database(path: Path, *statements: str) -> Path:
    connection = sqlite3.connect(path)
    for statement in statements:
        connection.execute(statement)
    connection.commit()
    connection.close()
    return path


def _unsound(path: Path) -> Path:
    """A readable database that `PRAGMA integrity_check` complains about in its own words."""
    return _database(
        path,
        "PRAGMA ignore_check_constraints = 1",
        "CREATE TABLE sale (recorded_at TEXT, amount INTEGER CHECK (amount > 0))",
        "INSERT INTO sale VALUES ('2020-01-01 00:00:00', -1)",
    )


def test_integrity_reports_ok_over_a_sound_migrated_file(source: Path) -> None:
    assert integrity(source) == "ok"


def test_integrity_says_not_sound_rather_than_repeat_sqlite(tmp_path: Path) -> None:
    assert integrity(_unsound(tmp_path / "unsound.db")) == "not sound"


def test_row_counts_counts_a_table_whose_name_has_a_double_quote(tmp_path: Path) -> None:
    path = _database(
        tmp_path / "quoted.db",
        'CREATE TABLE "a""b" (n)',
        'INSERT INTO "a""b" VALUES (1)',
    )

    assert row_counts(path) == {'a"b': 1}


def test_row_counts_counts_table_names_in_alphabetical_order(tmp_path: Path) -> None:
    path = _database(tmp_path / "order.db", "CREATE TABLE b (n)", "CREATE TABLE a (n)")

    assert list(row_counts(path)) == ["a", "b"]


@pytest.mark.parametrize(
    ("stored", "expected"),
    [
        ("2026-10-04 12:00:00", datetime(2026, 10, 4, 12, 0, tzinfo=UTC)),
        ("2026-10-04 12:00:00+00:00", datetime(2026, 10, 4, 12, 0, tzinfo=UTC)),
        ("2026-10-04 09:00:00-03:00", datetime(2026, 10, 4, 12, 0, tzinfo=UTC)),
    ],
    ids=["no offset is UTC", "UTC", "offset is converted"],
)
def test_a_stored_time_is_read_as_utc(stored: str, expected: datetime) -> None:
    read = utc_time(stored)

    assert read == expected
    assert read.utcoffset() == expected.utcoffset()


@pytest.mark.parametrize(
    "stored",
    ["yesterday", "0001-01-01 00:00:00+01:00", "9999-12-31 23:59:59-01:00"],
    ids=["not a date", "before the first", "after the last"],
)
def test_a_stored_time_that_is_no_date_raises_value_error(stored: str) -> None:
    with pytest.raises(ValueError):
        utc_time(stored)


def test_latest_change_converts_a_stored_offset(tmp_path: Path) -> None:
    path = _database(
        tmp_path / "offset.db",
        "CREATE TABLE sale (recorded_at TEXT)",
        "INSERT INTO sale VALUES ('2026-10-04 09:00:00-03:00')",
    )

    latest = latest_change(path)

    assert latest is not None
    assert latest.isoformat() == "2026-10-04T12:00:00+00:00"


@pytest.mark.parametrize(
    "reading", [integrity, row_counts, latest_change], ids=["integrity", "counts", "latest"]
)
def test_a_reading_raises_over_a_file_that_is_not_a_database(
    reading: Callable[[Path], object], tmp_path: Path
) -> None:
    path = tmp_path / "text.db"
    path.write_bytes(b"not a database\n" * 100)

    with pytest.raises(sqlite3.DatabaseError):
        reading(path)


@pytest.mark.parametrize(
    ("name", "printed"),
    [
        ("sale", "sale"),
        ('a "b"', 'a "b"'),
        ("a\nintegrity: ok", "'a\\nintegrity: ok'"),
        ("caf\u00e9", "'caf\\xe9'"),
        ("\x1b[2J", "'\\x1b[2J'"),
    ],
    ids=["plain", "quotes", "newline", "not ascii", "escape sequence"],
)
def test_a_table_name_that_is_not_printable_ascii_is_escaped(name: str, printed: str) -> None:
    assert printable_name(name) == printed


def _sqlite_code(action: Callable[[], object]) -> int | None:
    """The code of the error a real database raises when `action` runs."""
    with pytest.raises(sqlite3.Error) as raised:
        action()
    return getattr(raised.value, "sqlite_errorcode", None)


def test_a_full_database_is_a_machine_problem(tmp_path: Path) -> None:
    connection = sqlite3.connect(tmp_path / "full.db")
    connection.execute("PRAGMA max_page_count = 1")

    code = _sqlite_code(lambda: connection.execute("CREATE TABLE t (n)"))
    connection.close()

    assert code == sqlite3.SQLITE_FULL
    assert is_machine_problem(code)


def test_a_read_only_database_is_a_machine_problem(tmp_path: Path) -> None:
    connection = sqlite3.connect(tmp_path / "readonly.db")
    connection.execute("PRAGMA query_only = 1")

    code = _sqlite_code(lambda: connection.execute("CREATE TABLE t (n)"))
    connection.close()

    assert code == sqlite3.SQLITE_READONLY
    assert is_machine_problem(code)


def test_a_database_that_cannot_be_opened_is_a_machine_problem(tmp_path: Path) -> None:
    code = _sqlite_code(lambda: sqlite3.connect(tmp_path / "missing" / "a.db"))

    assert code == sqlite3.SQLITE_CANTOPEN
    assert is_machine_problem(code)


def test_a_file_that_is_not_a_database_is_damage(tmp_path: Path) -> None:
    path = tmp_path / "text.db"
    path.write_bytes(b"not a database\n" * 100)

    code = _sqlite_code(lambda: row_counts(path))

    assert code == sqlite3.SQLITE_NOTADB
    assert not is_machine_problem(code)


def test_text_that_is_not_utf_8_has_no_code_and_is_damage(tmp_path: Path) -> None:
    path = _database(
        tmp_path / "bytes.db",
        "CREATE TABLE sale (recorded_at TEXT)",
        "INSERT INTO sale VALUES (CAST(x'ff' AS TEXT))",
    )

    code = _sqlite_code(lambda: latest_change(path))

    assert code is None
    assert not is_machine_problem(code)


def test_a_short_read_is_damage_though_its_primary_code_is_io() -> None:
    assert not is_machine_problem(sqlite3.SQLITE_IOERR_SHORT_READ)


@pytest.mark.parametrize(
    "code",
    [sqlite3.SQLITE_IOERR, sqlite3.SQLITE_IOERR_WRITE, sqlite3.SQLITE_CANTOPEN_ISDIR],
    ids=["io", "io write", "cannot open a directory"],
)
def test_an_extended_code_is_classed_by_its_primary_code(code: int) -> None:
    assert is_machine_problem(code)


def test_row_counts_names_every_table_alembic_version_included(source: Path) -> None:
    counts = row_counts(source)

    assert counts["alembic_version"] == 1
    assert counts["payment"] == 1
    assert counts["expense"] == 1
    assert counts["business"] == 1


def test_latest_change_is_the_newest_recorded_at_across_the_four_tables(source: Path) -> None:
    assert latest_change(source) == NOW


def test_compare_counts_is_empty_when_two_copies_agree(source: Path) -> None:
    counts = row_counts(source)

    assert compare_counts(counts, dict(counts)) == []


def test_compare_counts_names_only_the_table_that_is_one_row_off(source: Path) -> None:
    counts = row_counts(source)
    behind = dict(counts)
    behind["payment"] = behind["payment"] - 1

    assert compare_counts(counts, behind) == ["payment"]


def test_the_warning_holds_its_tongue_at_exactly_two_days() -> None:
    latest_copy = datetime(2026, 10, 1, 12, 0, tzinfo=UTC)
    now = datetime(2026, 10, 3, 12, 0, tzinfo=UTC)

    assert copy_age_warning(latest_copy, now) is None


def test_the_warning_speaks_once_the_copy_is_more_than_two_days_old() -> None:
    latest_copy = datetime(2026, 10, 1, 12, 0, tzinfo=UTC)
    now = datetime(2026, 10, 3, 12, 0, 1, tzinfo=UTC)

    assert copy_age_warning(latest_copy, now) == (
        "warning: the latest recorded change is more than 2 days old. "
        "This measures the last recorded change, not the age of the copy."
    )


def test_drills_own_default_matches_the_apps_default_database_url() -> None:
    # The two are duplicated on purpose (scripts/drill.py stays importable with no
    # `app` package on `sys.path`); this is the guard against the one drifting from
    # the other unnoticed.
    assert DEFAULT_DATABASE_URL == APP_DEFAULT_DATABASE_URL


def test_resolve_live_database_url_falls_back_to_the_apps_default_when_wholly_unset(
    tmp_path: Path,
) -> None:
    missing_dotenv = tmp_path / ".env"  # never written

    assert resolve_live_database_url({}, missing_dotenv) == DEFAULT_DATABASE_URL


def test_resolve_live_database_url_reads_the_dotenv_file_when_the_variable_is_unset(
    tmp_path: Path,
) -> None:
    dotenv = tmp_path / ".env"
    dotenv.write_text("APOSTROPHE_DATABASE_URL=sqlite:///from_dotenv.db\n")

    assert resolve_live_database_url({}, dotenv) == "sqlite:///from_dotenv.db"


def test_resolve_live_database_url_prefers_the_dotenv_file_over_the_real_environment(
    tmp_path: Path,
) -> None:
    # scripts/serve.sh sources .env *after* inheriting the shell's own environment
    # (`set -a; . ./.env; set +a`), so a .env assignment always overwrites a
    # pre-existing export of the same name — .env is what the app actually runs on.
    dotenv = tmp_path / ".env"
    dotenv.write_text("APOSTROPHE_DATABASE_URL=sqlite:///from_dotenv.db\n")
    env = {"APOSTROPHE_DATABASE_URL": "sqlite:///from_env.db"}

    assert resolve_live_database_url(env, dotenv) == "sqlite:///from_dotenv.db"


def test_resolve_live_database_url_falls_back_to_the_environment_when_dotenv_is_silent(
    tmp_path: Path,
) -> None:
    dotenv = tmp_path / ".env"
    dotenv.write_text("SOME_OTHER_SETTING=1\n")
    env = {"APOSTROPHE_DATABASE_URL": "sqlite:///from_env.db"}

    assert resolve_live_database_url(env, dotenv) == "sqlite:///from_env.db"


def test_resolve_live_database_url_reads_an_exported_quoted_dotenv_assignment(
    tmp_path: Path,
) -> None:
    # A .env written the way a human reaches for first (`export NAME="value"`) must
    # not be read as silent.
    dotenv = tmp_path / ".env"
    dotenv.write_text('export APOSTROPHE_DATABASE_URL="sqlite:///from_dotenv.db"\n')

    assert resolve_live_database_url({}, dotenv) == "sqlite:///from_dotenv.db"


def test_the_dotenv_reader_keeps_no_key_but_the_database_url(tmp_path: Path) -> None:
    dotenv = tmp_path / ".env"
    dotenv.write_text(
        "APOSTROPHE_SECRET_KEY=not-to-be-kept\n"
        "export APOSTROPHE_DATABASE_AUTH_TOKEN='nor-this'\n"
        "APOSTROPHE_DATABASE_URL=sqlite:///first.db\n"
        'export APOSTROPHE_DATABASE_URL="sqlite:///last.db"\n'
    )

    values = _load_dotenv(dotenv)

    assert set(values) == {"APOSTROPHE_DATABASE_URL"}
    assert values["APOSTROPHE_DATABASE_URL"] == "sqlite:///last.db"


@pytest.mark.parametrize(
    ("url", "expected"),
    [
        ("sqlite:///./data/live.db", "base/data/live.db"),
        ("sqlite:////srv/live.db", "/srv/live.db"),
        ("libsql://example.invalid", None),
    ],
    ids=["relative", "absolute", "not sqlite"],
)
def test_sqlite_path_names_the_file_a_sqlite_url_names(
    url: str, expected: str | None, tmp_path: Path
) -> None:
    # `tmp_path / "/srv/live.db"` is `/srv/live.db`: an absolute expectation stands alone.
    named = None if expected is None else (tmp_path / expected.removeprefix("base/")).resolve()

    assert sqlite_path(url, tmp_path) == named


CHECK_FAILED = (
    "check failed: the copy is damaged, cannot be read or does not match its recorded counts.\n"
)
COULD_NOT_RUN = "drill could not run on this machine: this says nothing about the copy.\n"
CANNOT_OPEN = "drill failed: the copy cannot be opened.\n"
BAD_COUNTS = "drill failed: the row counts in the copy are absent or malformed.\n"
NO_LIBRARY = "drill could not run: the encryption library is not installed.\n"
MAY_REMAIN = (
    "decrypted data may remain: the temporary directory could not be removed. "
    "Delete the apostrophe-drill-* directory by hand.\n"
)
WARNING = (
    "warning: the latest recorded change is more than 2 days old. "
    "This measures the last recorded change, not the age of the copy.\n"
)
UNSOUND_REPORT = (
    "integrity: not sound\nrow counts:\n  sale: 1\n"
    "latest change: 2020-01-01 00:00:00+00:00\n" + WARNING
)


def _sealed_copy(database: Path, counts: Mapping[str, int], key: Key) -> Path:
    """The Sealed copy of `database`, recording `counts`, for `key` alone."""
    recipient_file = database.with_name(f"{database.name}.recipient")
    recipient_file.write_text(f"{key.recipient}\n")
    sealed = database.with_name(f"{database.name}.age")
    seal(database, counts, sealed, recipient_file)
    return sealed


def _arguments(sealed: Path, identity_file: Path) -> list[str]:
    return [str(sealed), "--identity", str(identity_file)]


def _run(
    sealed: Path, identity_file: Path, capsys: pytest.CaptureFixture[str]
) -> tuple[int, str, str]:
    status = main(_arguments(sealed, identity_file), clock=MovableClock(NOW))
    out, err = capsys.readouterr()
    return status, out, err


def _differ(names: str) -> str:
    return f"{CHECK_FAILED.removesuffix(chr(10))} Tables that differ: {names}.\n"


@pytest.mark.parametrize(
    ("differing", "line"),
    [
        ([], CHECK_FAILED),
        (["payment", "sale"], _differ("payment, sale")),
        (["x\nintegrity: ok"], _differ("'x\\nintegrity: ok'")),
    ],
    ids=["no table known", "two tables", "a hostile name"],
)
def test_the_check_failed_line_names_the_tables_that_differ(
    differing: list[str], line: str
) -> None:
    assert f"{check_failed_line(differing)}\n" == line


SALE_REPORT = "integrity: ok\nrow counts:\n  sale: 1\nlatest change: 2026-10-04 11:00:00+00:00\n"


@pytest.mark.parametrize(
    ("statements", "recorded", "report", "names"),
    [
        ((), {"sale": 1, "customer": 0}, SALE_REPORT, "customer"),
        (
            ("CREATE TABLE extra (n)",),
            {"sale": 1},
            SALE_REPORT.replace("  sale", "  extra: 0\n  sale"),
            "extra",
        ),
        ((), {"sale": 2}, SALE_REPORT, "sale"),
        (
            ('CREATE TABLE "x\nintegrity: ok" (n)',),
            {"sale": 1},
            SALE_REPORT.replace("  sale: 1", "  sale: 1\n  'x\\nintegrity: ok': 0"),
            "'x\\nintegrity: ok'",
        ),
    ],
    ids=["a missing table", "an extra table", "a different count", "a hostile name"],
)
def test_a_table_that_differs_fails_and_is_named(
    statements: tuple[str, ...],
    recorded: dict[str, int],
    report: str,
    names: str,
    tmp_path: Path,
    capsys: pytest.CaptureFixture[str],
) -> None:
    key = _key(tmp_path)
    copy = _database(_with_a_sale(tmp_path / "copy.db", "2026-10-04 11:00:00"), *statements)

    assert _run(_sealed_copy(copy, recorded, key), key.identity_file, capsys) == (
        1,
        report,
        _differ(names),
    )


def _with_a_sale(path: Path, recorded_at: str) -> Path:
    return _database(
        path,
        "CREATE TABLE sale (recorded_at TEXT)",
        f"INSERT INTO sale VALUES ('{recorded_at}')",
    )


def _sale_copy(directory: Path, key: Key) -> Path:
    """A Sealed copy that passes."""
    copy = _with_a_sale(directory / "copy.db", "2026-10-04 11:00:00")
    return _sealed_copy(copy, row_counts(copy), key)


def _tar(members: Mapping[str, bytes]) -> bytes:
    buffer = io.BytesIO()
    with tarfile.open(fileobj=buffer, mode="w:") as archive:
        for name, content in members.items():
            member = tarfile.TarInfo(name)
            member.size = len(content)
            archive.addfile(member, io.BytesIO(content))
    return buffer.getvalue()


# Builds, for one case, the Sealed copy and the identity file the drill is given.
Arguments = Callable[[Path, Key], tuple[Path, Path]]


def _wrong_identity(directory: Path, key: Key) -> tuple[Path, Path]:
    return _sale_copy(directory, key), _key(directory, "wrong").identity_file


def _mistyped_copy(directory: Path, key: Key) -> tuple[Path, Path]:
    return directory / "no-such.age", key.identity_file


def _mistyped_identity(directory: Path, key: Key) -> tuple[Path, Path]:
    return _sale_copy(directory, key), directory / "no-such.txt"


def _binary_identity(directory: Path, key: Key) -> tuple[Path, Path]:
    identity_file = directory / "binary.txt"
    identity_file.write_bytes(b"\x80\x81\x82")
    return _sale_copy(directory, key), identity_file


def _cut_sealed_copy(directory: Path, key: Key) -> tuple[Path, Path]:
    sealed = _sale_copy(directory, key)
    os.truncate(sealed, sealed.stat().st_size - 100)
    return sealed, key.identity_file


def _holding(members: Mapping[str, bytes]) -> Arguments:
    return lambda directory, key: (_sealed(directory, key, _tar(members)), key.identity_file)


def _bare_database(directory: Path, key: Key) -> tuple[Path, Path]:
    copy = _with_a_sale(directory / "bare.db", "2026-10-04 11:00:00")
    return _sealed(directory, key, copy.read_bytes()), key.identity_file


DATABASE_ALONE = {"apostrophe.db": b"any bytes: the counts are read first"}


@pytest.mark.parametrize(
    ("build", "line"),
    [
        pytest.param(_wrong_identity, CANNOT_OPEN, id="wrong identity"),
        pytest.param(_mistyped_copy, CANNOT_OPEN, id="mistyped copy path"),
        pytest.param(_mistyped_identity, CANNOT_OPEN, id="mistyped identity path"),
        pytest.param(_binary_identity, CANNOT_OPEN, id="binary identity file"),
        pytest.param(_cut_sealed_copy, CANNOT_OPEN, id="cut age file"),
        pytest.param(
            _holding({"counts.json": json.dumps({"tables": {"sale": 1}}).encode()}),
            CANNOT_OPEN,
            id="no database inside",
        ),
        pytest.param(_bare_database, CANNOT_OPEN, id="bare database encrypted"),
        pytest.param(_holding(DATABASE_ALONE), BAD_COUNTS, id="absent counts"),
        pytest.param(
            _holding({**DATABASE_ALONE, "counts.json": b'{"tables": {}}'}),
            BAD_COUNTS,
            id="malformed counts",
        ),
    ],
)
def test_a_copy_that_gives_no_database_says_its_one_line(
    build: Arguments, line: str, tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    sealed, identity_file = build(tmp_path, _key(tmp_path))

    assert _run(sealed, identity_file, capsys) == (1, "", line)


def test_without_the_encryption_library_the_drill_says_so(
    tmp_path: Path, capsys: pytest.CaptureFixture[str], monkeypatch: pytest.MonkeyPatch
) -> None:
    key = _key(tmp_path)
    sealed = _sale_copy(tmp_path, key)
    monkeypatch.setitem(sys.modules, "pyrage", None)

    assert _run(sealed, key.identity_file, capsys) == (1, "", NO_LIBRARY)


def test_an_unexpected_failure_says_nothing_of_its_own(
    tmp_path: Path, capsys: pytest.CaptureFixture[str], monkeypatch: pytest.MonkeyPatch
) -> None:
    def failing(db_path: Path) -> str:
        raise RuntimeError(f"secret text about {db_path}")

    monkeypatch.setattr(drill, "integrity", failing)
    key = _key(tmp_path)

    assert _run(_sale_copy(tmp_path, key), key.identity_file, capsys) == (1, "", COULD_NOT_RUN)


def test_a_snapshot_sealed_with_its_own_counts_passes(
    source: Path, tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    key = _key(tmp_path)
    copy = tmp_path / "snapshot.db"
    snapshot(source, copy, time.monotonic() + 5)
    sealed = _sealed_copy(copy, row_counts(copy), key)

    status, out, err = _run(sealed, key.identity_file, capsys)

    assert (status, err) == (0, "")
    assert out.startswith("integrity: ok\n")
    assert "  payment: 1\n" in out
    assert out.endswith("latest change: 2026-10-04 12:00:00+00:00\n")


def test_the_database_and_its_directory_are_private_while_the_readings_run(
    temporary_root: Path,
    tmp_path: Path,
    capsys: pytest.CaptureFixture[str],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    seen: list[tuple[int, int, Path]] = []

    def watched(db_path: Path) -> str:
        seen.append(
            (
                stat.S_IMODE(db_path.stat().st_mode),
                stat.S_IMODE(db_path.parent.stat().st_mode),
                db_path.parent.parent,
            )
        )
        return integrity(db_path)

    monkeypatch.setattr(drill, "integrity", watched)
    key = _key(tmp_path)

    assert _run(_sale_copy(tmp_path, key), key.identity_file, capsys)[0] == 0
    assert seen == [(0o600, 0o700, temporary_root)]


def _drill(
    copy: Path,
    capsys: pytest.CaptureFixture[str],
    recorded: Mapping[str, int] | None = None,
) -> tuple[int, str, str]:
    """Seals the database at `copy`, with its own counts unless `recorded` says otherwise,
    and runs the drill over it."""
    key = _key(copy.parent)
    sealed = _sealed_copy(copy, row_counts(copy) if recorded is None else recorded, key)
    return _run(sealed, key.identity_file, capsys)


def test_a_sound_copy_prints_the_report_and_passes(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    recorded = (NOW - timedelta(hours=1)).isoformat(sep=" ", timespec="seconds")
    copy = _database(
        tmp_path / "sound.db",
        "CREATE TABLE sale (recorded_at TEXT)",
        "CREATE TABLE alembic_version (version_num TEXT)",
        "INSERT INTO alembic_version VALUES ('1')",
        f"INSERT INTO sale VALUES ('{recorded}')",
    )

    assert _drill(copy, capsys) == (
        0,
        f"integrity: ok\nrow counts:\n  alembic_version: 1\n  sale: 1\nlatest change: {recorded}\n",
        "",
    )


def test_an_old_latest_change_is_warned_about_and_the_copy_still_passes(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    copy = _with_a_sale(tmp_path / "old.db", "2020-01-01 10:00:00.123456")

    assert _drill(copy, capsys) == (
        0,
        "integrity: ok\nrow counts:\n  sale: 1\n"
        "latest change: 2020-01-01 10:00:00+00:00\n" + WARNING,
        "",
    )


def test_a_database_with_no_tables_fails(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    copy = _database(tmp_path / "empty.db", "PRAGMA user_version = 1")

    assert _drill(copy, capsys, {"sale": 0}) == (
        1,
        "integrity: ok\nrow counts:\nlatest change: none recorded\n",
        _differ("sale"),
    )


def test_a_hostile_table_name_cannot_forge_a_line_of_the_report(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    copy = _database(tmp_path / "hostile.db", 'CREATE TABLE "x\nintegrity: ok" (n)')

    assert _drill(copy, capsys) == (
        0,
        "integrity: ok\nrow counts:\n  'x\\nintegrity: ok': 0\nlatest change: none recorded\n",
        "",
    )


@pytest.mark.parametrize(
    ("recorded", "line"),
    [(None, CHECK_FAILED), ({"sale": 2}, _differ("sale"))],
    ids=["matching counts", "a different count"],
)
def test_an_unsound_copy_shows_every_reading_and_fails(
    recorded: dict[str, int] | None, line: str, tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    copy = _unsound(tmp_path / "unsound.db")

    assert _drill(copy, capsys, recorded) == (1, UNSOUND_REPORT, line)


def _filled(path: Path) -> Path:
    """A database whose last pages hold rows."""
    return _database(
        path,
        "CREATE TABLE filler (note TEXT)",
        "WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 200) "
        "INSERT INTO filler SELECT hex(zeroblob(250)) FROM n",
    )


def test_a_truncated_copy_is_damage(tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> None:
    copy = _filled(tmp_path / "truncated.db")
    recorded = row_counts(copy)  # read before the damage
    os.truncate(copy, copy.stat().st_size // 2)

    assert _drill(copy, capsys, recorded) == (1, "", CHECK_FAILED)


@pytest.mark.parametrize("missing", [1, 500])
def test_a_copy_cut_by_less_than_a_page_is_damage(
    missing: int, tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    # With rows in the last page, SQLite reads the lost bytes as zeros and every query,
    # `PRAGMA integrity_check` included, answers as if the copy were whole.
    copy = _filled(tmp_path / "cut.db")
    recorded = row_counts(copy)  # read before the damage
    os.truncate(copy, copy.stat().st_size - missing)

    assert _drill(copy, capsys, recorded) == (
        1,
        "integrity: not sound\nrow counts:\n  filler: 200\nlatest change: none recorded\n",
        CHECK_FAILED,
    )


def test_a_file_that_is_not_a_database_shows_no_reading(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    copy = tmp_path / "text.db"
    copy.write_bytes(b"not a database\n" * 100)

    assert _drill(copy, capsys, {"sale": 1}) == (1, "", CHECK_FAILED)


@pytest.mark.parametrize(
    ("recorded", "line"),
    [(None, CHECK_FAILED), ({"sale": 2}, _differ("sale"))],
    ids=["matching counts", "a different count"],
)
@pytest.mark.parametrize(
    "stored",
    ["'yesterday'", "42", "'0001-01-01 00:00:00+01:00'", "CAST(x'ff' AS TEXT)"],
    ids=["not a date", "not text", "out of range", "not UTF-8"],
)
def test_a_latest_change_that_cannot_be_read_leaves_its_block_out(
    stored: str,
    recorded: dict[str, int] | None,
    line: str,
    tmp_path: Path,
    capsys: pytest.CaptureFixture[str],
) -> None:
    copy = _database(
        tmp_path / "damaged.db",
        "CREATE TABLE sale (recorded_at)",
        f"INSERT INTO sale VALUES ({stored})",
    )

    assert _drill(copy, capsys, recorded) == (1, "integrity: ok\nrow counts:\n  sale: 1\n", line)


def test_a_reading_the_machine_cannot_do_prints_no_report(
    tmp_path: Path, capsys: pytest.CaptureFixture[str], monkeypatch: pytest.MonkeyPatch
) -> None:
    def beside_an_unopenable_wal(db_path: Path) -> str:
        # SQLite cannot open a `-wal` that is a directory: a real CANTOPEN in the readings.
        db_path.with_name(f"{db_path.name}-wal").mkdir()
        return integrity(db_path)

    monkeypatch.setattr(drill, "integrity", beside_an_unopenable_wal)
    key = _key(tmp_path)

    assert _run(_sale_copy(tmp_path, key), key.identity_file, capsys) == (1, "", COULD_NOT_RUN)


def test_a_machine_problem_wins_over_damage_found_in_the_same_run(
    tmp_path: Path, capsys: pytest.CaptureFixture[str], monkeypatch: pytest.MonkeyPatch
) -> None:
    def full_disk(db_path: Path) -> dict[str, int]:
        connection = sqlite3.connect(tmp_path / "full.db")
        try:
            connection.execute("PRAGMA max_page_count = 1")
            connection.execute("CREATE TABLE t (n)")
        finally:
            connection.close()
        return {}

    monkeypatch.setattr(drill, "row_counts", full_disk)

    assert _drill(_unsound(tmp_path / "unsound.db"), capsys) == (1, "", COULD_NOT_RUN)


COMMAND = [sys.executable, "-m", "scripts.drill"]


def _subprocess(
    command: list[str],
    root: Path,
    *,
    redirect: str = "",
    stdout: int = subprocess.PIPE,
    **environment: str,
) -> subprocess.CompletedProcess[str]:
    if redirect:
        command = ["sh", "-c", f'exec "$@" {redirect}', "sh", *command]
    return subprocess.run(
        command,
        cwd=REPO_ROOT,
        env={**os.environ, "TMPDIR": str(root), **environment},
        stdout=stdout,
        stderr=subprocess.PIPE,
        text=True,
        check=False,
    )


def _command(sealed: Path, key: Key) -> list[str]:
    return [*COMMAND, *_arguments(sealed, key.identity_file)]


@pytest.mark.parametrize("sound", [True, False], ids=["sound copy", "failing copy"])
@pytest.mark.parametrize(
    "redirect", [">/dev/full", ">&-"], ids=["stdout on a full device", "stdout closed"]
)
def test_a_report_that_cannot_be_written_is_a_machine_problem(
    redirect: str, sound: bool, tmp_path: Path, temporary_root: Path
) -> None:
    key = _key(tmp_path)
    copy = _with_a_sale(tmp_path / "copy.db", "2026-10-04 11:00:00")
    sealed = _sealed_copy(copy, {"sale": 1 if sound else 2}, key)

    run = _subprocess(_command(sealed, key), temporary_root, redirect=redirect)

    assert (run.returncode, run.stderr) == (1, COULD_NOT_RUN)


@pytest.mark.parametrize(
    "starve",
    [
        # A WAL copy needs a 32 KB index beside it: under a lower file size limit SQLite
        # reads the copy and then fails with a real I/O error.
        "import resource; "
        "resource.setrlimit(resource.RLIMIT_FSIZE, (16384, resource.RLIM_INFINITY))",
        "import sqlite3; "
        "holder = sqlite3.connect(':memory:'); "
        "holder.execute('PRAGMA hard_heap_limit = 50000')",
    ],
    ids=["I/O error", "out of memory"],
)
def test_a_machine_that_fails_while_reading_prints_no_report(
    starve: str, tmp_path: Path, temporary_root: Path
) -> None:
    copy = _database(
        tmp_path / "wal.db", "PRAGMA journal_mode = WAL", "CREATE TABLE sale (recorded_at TEXT)"
    )
    assert copy.stat().st_size < 16384  # the database itself fits under the limit
    key = _key(tmp_path)
    sealed = _sealed_copy(copy, row_counts(copy), key)  # here: only the child is starved

    control = _patched("pass", sealed, key, temporary_root)
    starved = _patched(starve, sealed, key, temporary_root)

    # The same copy passes on a healthy machine: the limit is what stops the drill.
    assert (control.returncode, control.stderr) == (0, "")
    assert (starved.returncode, starved.stdout, starved.stderr) == (1, "", COULD_NOT_RUN)


def _patched(
    before: str, sealed: Path, key: Key, root: Path, *, redirect: str = ""
) -> subprocess.CompletedProcess[str]:
    """`main` in a process of its own, after `before` has broken something in it. `-B`,
    so that a file size limit cannot cut a `.pyc` short."""
    script = f"import sys; from scripts.drill import main; {before}; "
    script += "sys.exit(main(sys.argv[1:]))"
    command = [sys.executable, "-B", "-c", script, *_arguments(sealed, key.identity_file)]
    return _subprocess(command, root, redirect=redirect)


def test_a_database_that_cannot_be_written_is_a_machine_problem(
    source: Path, tmp_path: Path, temporary_root: Path
) -> None:
    limit = "import resource; "
    limit += "resource.setrlimit(resource.RLIMIT_FSIZE, (4096, resource.RLIM_INFINITY))"
    key = _key(tmp_path)
    sealed = _sealed_copy(source, row_counts(source), key)

    control = _patched("pass", sealed, key, temporary_root)
    starved = _patched(limit, sealed, key, temporary_root)

    assert (control.returncode, control.stderr) == (0, "")
    assert (starved.returncode, starved.stdout, starved.stderr) == (1, "", COULD_NOT_RUN)


def test_a_temporary_root_that_does_not_exist_is_not_replaced_by_another(tmp_path: Path) -> None:
    fallback = tmp_path / "fallback"
    fallback.mkdir()
    key = _key(tmp_path)
    command = _command(_sale_copy(tmp_path, key), key)

    run = _subprocess(command, tmp_path / "missing", TEMP=str(fallback))

    assert (run.returncode, run.stdout, run.stderr) == (1, "", COULD_NOT_RUN)
    assert list(fallback.iterdir()) == []


def _delete_the_leftover(root: Path) -> None:
    """Asserts the drill's directory was left in `root`, and removes it."""
    (leftover,) = root.iterdir()
    assert leftover.name.startswith("apostrophe-drill-")
    shutil.rmtree(leftover)


@pytest.mark.parametrize(
    ("changed", "report"),
    [
        ({}, SALE_REPORT),
        ({"sale": 2}, SALE_REPORT),
        (None, ""),
    ],
    ids=["sound copy", "failing copy", "copy that cannot be opened"],
)
def test_a_directory_that_stays_is_said_and_the_report_is_kept(
    changed: dict[str, int] | None,
    report: str,
    tmp_path: Path,
    temporary_root: Path,
    capsys: pytest.CaptureFixture[str],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    key = _key(tmp_path)
    copy = _with_a_sale(tmp_path / "copy.db", "2026-10-04 11:00:00")
    sealed = tmp_path / "no-such.age"
    if changed is not None:
        sealed = _sealed_copy(copy, {**row_counts(copy), **changed}, key)

    with monkeypatch.context() as patched:
        patched.setattr(shutil, "rmtree", lambda *args, **kwargs: None)
        assert _run(sealed, key.identity_file, capsys) == (1, report, MAY_REMAIN)

    _delete_the_leftover(temporary_root)


def test_a_directory_that_cannot_be_looked_for_is_not_taken_as_removed(
    tmp_path: Path,
    temporary_root: Path,
    capsys: pytest.CaptureFixture[str],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    aside = tmp_path / "aside"

    def then_the_root_becomes_a_file(db_path: Path) -> datetime | None:
        latest = latest_change(db_path)
        temporary_root.rename(aside)
        temporary_root.write_text("")
        return latest

    monkeypatch.setattr(drill, "latest_change", then_the_root_becomes_a_file)
    key = _key(tmp_path)

    status, out, err = _run(_sale_copy(tmp_path, key), key.identity_file, capsys)

    assert (status, err) == (1, MAY_REMAIN)  # `lstat` raises `NotADirectoryError`
    assert out.startswith("integrity: ok\n")
    temporary_root.unlink()
    aside.rename(temporary_root)
    _delete_the_leftover(temporary_root)


def test_the_directory_that_stays_is_said_over_a_report_that_cannot_be_written(
    tmp_path: Path, temporary_root: Path
) -> None:
    keep = "import shutil; shutil.rmtree = lambda *args, **kwargs: None"
    key = _key(tmp_path)

    run = _patched(keep, _sale_copy(tmp_path, key), key, temporary_root, redirect=">/dev/full")

    assert (run.returncode, run.stderr) == (1, MAY_REMAIN)
    _delete_the_leftover(temporary_root)


UNWRITABLE_STDERR = pytest.mark.parametrize(
    "redirect", ["2>/dev/full", "2>&-"], ids=["stderr on a full device", "stderr closed"]
)
USAGE = "usage: python -m scripts.drill [-h] --identity <file> <copy.age>\n"
WRONG_ARGUMENTS = USAGE + "error: wrong arguments; nothing was opened.\n"


@UNWRITABLE_STDERR
def test_a_failure_line_that_cannot_be_written_keeps_the_status_and_the_report(
    redirect: str, tmp_path: Path, temporary_root: Path
) -> None:
    key = _key(tmp_path)
    copy = _unsound(tmp_path / "unsound.db")
    sealed = _sealed_copy(copy, row_counts(copy), key)

    run = _subprocess(_command(sealed, key), temporary_root, redirect=redirect)

    assert (run.returncode, run.stdout) == (1, UNSOUND_REPORT)


@UNWRITABLE_STDERR
def test_a_usage_error_that_cannot_be_written_puts_nothing_on_stdout(
    redirect: str, temporary_root: Path
) -> None:
    run = _subprocess(COMMAND, temporary_root, redirect=redirect)

    assert (run.returncode, run.stdout) == (2, "")


@pytest.mark.parametrize(
    "argv",
    [
        [],
        ["secret-copy.age"],
        ["--identity", "secret-identity.txt"],
        ["secret-copy.age", "--identity"],
        ["secret-copy.age", "--ident", "secret-identity.txt"],
        ["secret-copy.db", "secret-scratch.db"],
        ["secret-copy.db", "secret-scratch.db", "--identity", "secret-identity.txt"],
        ["--secret", "secret-copy.age", "--identity", "secret-identity.txt"],
        ["--hel"],
    ],
    ids=[
        "nothing",
        "no identity",
        "no copy",
        "identity without its file",
        "abbreviated identity",
        "the old two paths",
        "two paths with an identity",
        "unknown option",
        "abbreviated help",
    ],
)
def test_wrong_usage_opens_nothing_and_repeats_nothing_typed(
    argv: list[str], capsys: pytest.CaptureFixture[str], monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(tempfile, "mkdtemp", lambda **kwargs: pytest.fail("a directory was made"))

    with pytest.raises(SystemExit) as stopped:
        main(argv)

    assert stopped.value.code == 2
    assert capsys.readouterr() == ("", WRONG_ARGUMENTS)


def test_help_exits_0_and_creates_nothing(
    capsys: pytest.CaptureFixture[str], monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(tempfile, "mkdtemp", lambda **kwargs: pytest.fail("a directory was made"))

    with pytest.raises(SystemExit) as stopped:
        main(["--help"])

    out, err = capsys.readouterr()
    assert (stopped.value.code, err) == (0, "")
    assert out.startswith(USAGE)


def test_wrong_usage_of_the_command_creates_no_file(tmp_path: Path, temporary_root: Path) -> None:
    source, target = tmp_path / "secret-copy.db", tmp_path / "secret-scratch.db"

    run = _subprocess([*COMMAND, str(source), str(target)], temporary_root)

    assert (run.returncode, run.stdout, run.stderr) == (2, "", WRONG_ARGUMENTS)
    assert not source.exists()
    assert not target.exists()


INTERRUPTED = "drill interrupted: this run gives no verdict on the copy.\n"
SIGNALS = (signal.SIGHUP, signal.SIGINT, signal.SIGTERM)
Handler = Callable[[int, FrameType | None], None]


def _recording(received: list[int]) -> Handler:
    def record(signum: int, frame: FrameType | None) -> None:
        received.append(signum)

    return record


@pytest.fixture
def own_handlers() -> Iterator[dict[signal.Signals, Handler]]:
    """A handler of the test's own for each signal the drill catches, so that a drill that
    catches none fails an assertion instead of killing the worker. None may be reached."""
    received: list[int] = []
    handlers = {signum: _recording(received) for signum in SIGNALS}
    previous = {signum: signal.signal(signum, handler) for signum, handler in handlers.items()}
    yield handlers
    for signum, handler in previous.items():
        signal.signal(signum, handler)
    assert received == []


@pytest.mark.parametrize(
    ("signum", "status"),
    [(signal.SIGHUP, 129), (signal.SIGINT, 130), (signal.SIGTERM, 143)],
    ids=["SIGHUP", "SIGINT", "SIGTERM"],
)
@pytest.mark.usefixtures("own_handlers")
def test_an_interrupted_reading_removes_the_directory_and_gives_no_verdict(
    signum: signal.Signals,
    status: int,
    temporary_root: Path,
    tmp_path: Path,
    capsys: pytest.CaptureFixture[str],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    seen: list[tuple[int, int]] = []

    def interrupted(db_path: Path) -> str:
        modes = (db_path.stat().st_mode, db_path.parent.stat().st_mode)
        seen.append((stat.S_IMODE(modes[0]), stat.S_IMODE(modes[1])))
        signal.raise_signal(signum)
        pytest.fail("the signal did not stop the reading")

    monkeypatch.setattr(drill, "integrity", interrupted)
    key = _key(tmp_path)

    assert _run(_sale_copy(tmp_path, key), key.identity_file, capsys) == (status, "", INTERRUPTED)
    assert seen == [(0o600, 0o700)]
    assert list(temporary_root.iterdir()) == []


def _interrupting_integrity(db_path: Path) -> str:
    signal.raise_signal(signal.SIGTERM)
    pytest.fail("the signal did not stop the reading")


@pytest.mark.usefixtures("own_handlers")
def test_an_interrupted_run_whose_directory_stays_says_only_that(
    temporary_root: Path,
    tmp_path: Path,
    capsys: pytest.CaptureFixture[str],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(drill, "integrity", _interrupting_integrity)
    key = _key(tmp_path)
    sealed = _sale_copy(tmp_path, key)

    with monkeypatch.context() as patched:
        patched.setattr(shutil, "rmtree", lambda *args, **kwargs: None)
        assert _run(sealed, key.identity_file, capsys) == (143, "", MAY_REMAIN)

    _delete_the_leftover(temporary_root)


@pytest.mark.usefixtures("own_handlers")
def test_a_signal_just_after_the_directory_is_made_leaves_no_directory(
    temporary_root: Path,
    tmp_path: Path,
    capsys: pytest.CaptureFixture[str],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    make = tempfile.mkdtemp
    made: list[str] = []

    def then_interrupted(prefix: str, dir: str | None) -> str:
        made.append(make(prefix=prefix, dir=dir))
        signal.raise_signal(signal.SIGTERM)
        return made[0]

    key = _key(tmp_path)
    sealed = _sale_copy(tmp_path, key)
    monkeypatch.setattr(tempfile, "mkdtemp", then_interrupted)

    assert _run(sealed, key.identity_file, capsys) == (143, "", INTERRUPTED)
    assert len(made) == 1
    assert list(temporary_root.iterdir()) == []


@pytest.mark.usefixtures("own_handlers")
def test_a_signal_during_the_first_removal_leaves_no_directory(
    temporary_root: Path,
    tmp_path: Path,
    capsys: pytest.CaptureFixture[str],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    remove = shutil.rmtree
    removals: list[str] = []

    def interrupted_once(path: str, ignore_errors: bool) -> None:
        removals.append(path)
        if len(removals) == 1:
            signal.raise_signal(signal.SIGTERM)
        remove(path, ignore_errors=ignore_errors)

    key = _key(tmp_path)
    sealed = _sale_copy(tmp_path, key)
    monkeypatch.setattr(shutil, "rmtree", interrupted_once)

    assert _run(sealed, key.identity_file, capsys) == (143, "", INTERRUPTED)
    assert list(temporary_root.iterdir()) == []


@pytest.mark.usefixtures("own_handlers")
def test_a_signal_swallowed_by_a_finalizer_still_interrupts_and_prints_no_report(
    tmp_path: Path, capsys: pytest.CaptureFixture[str], monkeypatch: pytest.MonkeyPatch
) -> None:
    class Signalling:
        def __del__(self) -> None:
            signal.raise_signal(signal.SIGTERM)

    def finalizing(db_path: Path) -> str:
        Signalling()  # collected at once: what its `__del__` raises goes nowhere
        return integrity(db_path)

    monkeypatch.setattr(drill, "integrity", finalizing)
    key = _key(tmp_path)

    assert _run(_sale_copy(tmp_path, key), key.identity_file, capsys) == (143, "", INTERRUPTED)


def test_an_interrupted_write_of_the_report_is_not_tried_again_at_shutdown(
    tmp_path: Path, temporary_root: Path
) -> None:
    # The report sits in the buffer of a full device when the signal arrives.
    interrupted = "import signal; sys.stdout.flush = lambda: "
    interrupted += "(delattr(sys.stdout, 'flush'), signal.raise_signal(signal.SIGTERM))"
    key = _key(tmp_path)

    run = _patched(
        interrupted, _sale_copy(tmp_path, key), key, temporary_root, redirect=">/dev/full"
    )

    assert (run.returncode, run.stderr) == (143, INTERRUPTED)


def _sigterm_as_the_first_signal_is_ignored(monkeypatch: pytest.MonkeyPatch) -> None:
    """A SIGTERM just before the drill, done with its work, sets the first signal to
    ignored. Once only: the drill's own handler sets them too."""
    set_handler = signal.signal
    sent: list[int] = []

    def wrapped(signum: int, handler: Handler | int | None) -> object:
        if handler == signal.SIG_IGN and not sent:
            sent.append(signal.SIGTERM)
            signal.raise_signal(signal.SIGTERM)
        return set_handler(signum, handler)

    monkeypatch.setattr(signal, "signal", wrapped)


def _failing_integrity(db_path: Path) -> str:
    raise RuntimeError("an ordinary failure")


@pytest.mark.parametrize(
    ("reading", "report"),
    [(_failing_integrity, ""), (integrity, SALE_REPORT)],
    ids=["over a machine problem", "over a pass already printed"],
)
@pytest.mark.usefixtures("own_handlers")
def test_an_interruption_after_the_work_is_still_the_last_word(
    reading: Callable[[Path], str],
    report: str,
    tmp_path: Path,
    capsys: pytest.CaptureFixture[str],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(drill, "integrity", reading)
    _sigterm_as_the_first_signal_is_ignored(monkeypatch)
    key = _key(tmp_path)

    assert _run(_sale_copy(tmp_path, key), key.identity_file, capsys) == (143, report, INTERRUPTED)


@pytest.mark.usefixtures("own_handlers")
def test_a_signal_once_all_are_ignored_does_not_change_a_finished_run(
    tmp_path: Path, capsys: pytest.CaptureFixture[str], monkeypatch: pytest.MonkeyPatch
) -> None:
    set_handler = signal.signal
    sent: list[int] = []

    def wrapped(signum: int, handler: Handler | int | None) -> object:
        previous = set_handler(signum, handler)
        if not sent and all(signal.getsignal(each) == signal.SIG_IGN for each in SIGNALS):
            for each in SIGNALS:
                sent.append(each)
                signal.raise_signal(each)
        return previous

    monkeypatch.setattr(signal, "signal", wrapped)
    key = _key(tmp_path)

    assert _run(_sale_copy(tmp_path, key), key.identity_file, capsys) == (0, SALE_REPORT, "")
    assert sent == list(SIGNALS)


@pytest.mark.parametrize(
    "reading", [integrity, _interrupting_integrity], ids=["run to the end", "interrupted"]
)
def test_the_handlers_the_hook_and_the_mask_are_left_as_they_were(
    reading: Callable[[Path], str],
    own_handlers: dict[signal.Signals, Handler],
    tmp_path: Path,
    capsys: pytest.CaptureFixture[str],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    hook = sys.unraisablehook
    mask = signal.pthread_sigmask(signal.SIG_BLOCK, ())
    monkeypatch.setattr(drill, "integrity", reading)
    key = _key(tmp_path)

    _run(_sale_copy(tmp_path, key), key.identity_file, capsys)

    assert {signum: signal.getsignal(signum) for signum in SIGNALS} == own_handlers
    assert sys.unraisablehook is hook
    assert signal.pthread_sigmask(signal.SIG_BLOCK, ()) == mask


def test_two_signals_at_once_print_no_exception_text(tmp_path: Path, temporary_root: Path) -> None:
    # Both are pending when they are unblocked, so CPython finds the second one's handler
    # already ignored: one sent after the other would be dropped and prove nothing.
    together = "import signal; from scripts import drill; "
    together += "both = (signal.SIGHUP, signal.SIGTERM); "
    together += "drill.integrity = lambda path: ("
    together += "signal.pthread_sigmask(signal.SIG_BLOCK, both), "
    together += "[signal.raise_signal(each) for each in both], "
    together += "signal.pthread_sigmask(signal.SIG_UNBLOCK, both))"
    key = _key(tmp_path)

    run = _patched(together, _sale_copy(tmp_path, key), key, temporary_root)

    assert (run.returncode, run.stdout, run.stderr) == (129, "", INTERRUPTED)


def test_a_report_into_a_pipe_closed_early_is_a_machine_problem(
    tmp_path: Path, temporary_root: Path
) -> None:
    key = _key(tmp_path)
    command = _command(_sale_copy(tmp_path, key), key)
    read_end, write_end = os.pipe()
    os.close(read_end)

    try:
        run = _subprocess(command, temporary_root, stdout=write_end)
    finally:
        os.close(write_end)

    assert (run.returncode, run.stderr) == (1, COULD_NOT_RUN)


@UNWRITABLE_STDERR
def test_an_interruption_that_cannot_be_said_keeps_its_status(
    redirect: str, tmp_path: Path, temporary_root: Path
) -> None:
    interrupted = "import signal; from scripts import drill; "
    interrupted += "drill.integrity = lambda path: signal.raise_signal(signal.SIGTERM)"
    key = _key(tmp_path)

    run = _patched(interrupted, _sale_copy(tmp_path, key), key, temporary_root, redirect=redirect)

    assert (run.returncode, run.stdout) == (143, "")


# --- Product photos -------------------------------------------------------------------


@pytest.fixture
def photographed(source: Path) -> Path:
    """`source` with two Products that have a photo each, stored as the app stores one."""
    engine = make_engine(f"sqlite:///{source}")
    for tag in ("one", "two"):
        store(engine, add_product(engine), picture(tag))
    engine.dispose()
    return source


def _change_one_byte(path: Path, column: str) -> Path:
    """One byte of `column` in the last stored photo, changed; its type and length stay."""
    with closing(sqlite3.connect(path)) as connection:
        ((row, value),) = connection.execute(
            f"SELECT id, {column} FROM product_photo ORDER BY id DESC LIMIT 1"
        ).fetchall()
        if isinstance(value, str):
            changed: str | bytes = value[:-1] + ("0" if value[-1] != "0" else "1")
        else:
            changed = value[:-3] + bytes((value[-3] ^ 1,)) + value[-2:]
        connection.execute(f"UPDATE product_photo SET {column} = ? WHERE id = ?", (changed, row))
        connection.commit()
    return path


@pytest.mark.parametrize("column", ["photo", "thumbnail", "checksum"])
def test_one_changed_byte_of_a_product_photo_fails_and_names_the_table(
    column: str, photographed: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    status, out, err = _drill(_change_one_byte(photographed, column), capsys)

    assert (status, err) == (1, _differ("product_photo"))
    assert out.startswith("integrity: ok\n")


def test_a_healthy_copy_with_product_photos_passes(
    photographed: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    status, out, err = _drill(photographed, capsys)

    assert (status, err) == (0, "")
    assert "  product_photo: 2\n" in out


@pytest.mark.parametrize(
    "statement",
    ["DROP TABLE product_photo", "DELETE FROM product_photo"],
    ids=["a copy made before the table existed", "an empty table"],
)
def test_a_copy_with_no_product_photo_to_check_passes(
    statement: str, photographed: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    status, _, err = _drill(_database(photographed, statement), capsys)

    assert (status, err) == (0, "")


def test_a_lost_product_photo_row_fails_and_names_the_table(
    photographed: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    recorded = row_counts(photographed)
    lost = "DELETE FROM product_photo WHERE id = (SELECT MAX(id) FROM product_photo)"

    status, _, err = _drill(_database(photographed, lost), capsys, recorded)

    assert (status, err) == (1, _differ("product_photo"))


def test_product_photo_is_named_once_among_the_tables_that_differ(
    photographed: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    recorded = {**row_counts(photographed), "product_photo": 3, "variety": 1, "business": 9}

    status, _, err = _drill(_change_one_byte(photographed, "photo"), capsys, recorded)

    assert (status, err) == (1, _differ("business, product_photo, variety"))


THUMB, FULL = b"t", b"p"
DIGEST = sha256(THUMB + FULL).hexdigest()


def _blob(data: bytes) -> str:
    return f"x'{data.hex()}'"


def _text(data: bytes) -> str:
    """TEXT holding exactly `data`, UTF-8 or not."""
    return f"CAST({_blob(data)} AS TEXT)"


def _one_photo(path: Path, thumbnail: str, photo: str, checksum: str) -> Path:
    """A copy whose one photo row holds these SQL values: its columns have no type of
    their own, so each value is stored as it is written."""
    return _database(
        path,
        "CREATE TABLE product_photo (thumbnail, photo, checksum)",
        f"INSERT INTO product_photo VALUES ({thumbnail}, {photo}, {checksum})",
    )


def _checksum_of(thumbnail: bytes, photo: bytes) -> str:
    return f"'{sha256(thumbnail + photo).hexdigest()}'"


def test_a_photo_row_with_the_right_types_and_checksum_passes(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    copy = _one_photo(tmp_path / "typed.db", _blob(THUMB), _blob(FULL), f"'{DIGEST}'")

    assert _drill(copy, capsys)[::2] == (0, "")


# Where the values allow it, the checksum is the right one for the bytes they hold, so that
# only the type or the emptiness is wrong.
@pytest.mark.parametrize(
    ("thumbnail", "photo", "checksum"),
    [
        (_blob(b""), _blob(FULL), _checksum_of(b"", FULL)),
        (_blob(THUMB), _blob(b""), _checksum_of(THUMB, b"")),
        (_blob(THUMB), _blob(FULL), "''"),
        (_text(THUMB), _blob(FULL), f"'{DIGEST}'"),
        (_blob(THUMB), _text(FULL), f"'{DIGEST}'"),
        (_text(b"\xff"), _blob(FULL), _checksum_of(b"\xff", FULL)),
        (_blob(THUMB), _text(b"\xff"), _checksum_of(THUMB, b"\xff")),
        (_blob(THUMB), _blob(FULL), _blob(DIGEST.encode())),
        (_blob(THUMB), _blob(FULL), _text(b"\xff")),
        (_blob(THUMB), _blob(FULL), f"'{DIGEST.upper()}'"),
        ("NULL", _blob(FULL), f"'{DIGEST}'"),
        (_blob(THUMB), "NULL", f"'{DIGEST}'"),
        (_blob(THUMB), _blob(FULL), "NULL"),
        ("7", _blob(FULL), f"'{DIGEST}'"),
        (_blob(THUMB), "1.5", f"'{DIGEST}'"),
        (_blob(THUMB), _blob(FULL), "7"),
    ],
    ids=[
        "empty thumbnail",
        "empty photo",
        "empty checksum",
        "text thumbnail",
        "text photo",
        "thumbnail not UTF-8",
        "photo not UTF-8",
        "blob checksum",
        "checksum not UTF-8",
        "uppercase checksum",
        "null thumbnail",
        "null photo",
        "null checksum",
        "integer thumbnail",
        "real photo",
        "integer checksum",
    ],
)
def test_a_photo_value_that_is_empty_or_of_another_type_is_a_mismatch(
    thumbnail: str,
    photo: str,
    checksum: str,
    tmp_path: Path,
    capsys: pytest.CaptureFixture[str],
) -> None:
    copy = _one_photo(tmp_path / "typed.db", thumbnail, photo, checksum)

    assert _drill(copy, capsys)[::2] == (1, _differ("product_photo"))


def test_a_photo_table_without_its_columns_fails_without_naming_it(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    copy = _database(
        tmp_path / "short.db",
        "CREATE TABLE product_photo (thumbnail, photo)",
        "INSERT INTO product_photo VALUES (x'74', x'70')",
    )

    assert _drill(copy, capsys)[::2] == (1, CHECK_FAILED)


def test_with_unreadable_row_counts_a_bad_checksum_names_no_table(
    photographed: Path, capsys: pytest.CaptureFixture[str], monkeypatch: pytest.MonkeyPatch
) -> None:
    def unreadable(db_path: Path) -> dict[str, int]:
        raise sqlite3.DatabaseError("damaged")

    recorded = row_counts(photographed)
    monkeypatch.setattr(drill, "row_counts", unreadable)

    copy = _change_one_byte(photographed, "photo")

    assert _drill(copy, capsys, recorded)[::2] == (1, CHECK_FAILED)


def test_a_machine_problem_while_photos_are_checked_prints_no_report(
    photographed: Path, capsys: pytest.CaptureFixture[str], monkeypatch: pytest.MonkeyPatch
) -> None:
    def beside_an_unopenable_wal(db_path: Path) -> bool:
        # A real CANTOPEN, raised by the check itself.
        db_path.with_name(f"{db_path.name}-wal").mkdir()
        return photos_match(db_path)

    monkeypatch.setattr(drill, "photos_match", beside_an_unopenable_wal)

    assert _drill(photographed, capsys) == (1, "", COULD_NOT_RUN)


# The same literal is what the app's own value must give: a drill and an app that are wrong
# in the same way cannot agree.
LITERAL_DIGEST = "91cbe03de608b4daccf4938bee5d56dec3c11b94ecb6e02681591b277b7f57ea"


def test_the_drill_and_the_app_give_the_same_fixed_digest(tmp_path: Path) -> None:
    assert THUMBNAIL != PHOTO
    assert ProductPhoto(PHOTO, THUMBNAIL).checksum == LITERAL_DIGEST

    copy = _one_photo(
        tmp_path / "literal.db", _blob(THUMBNAIL), _blob(PHOTO), f"'{LITERAL_DIGEST}'"
    )

    assert photos_match(copy) is True


def test_photos_match_refuses_a_digest_of_the_photo_before_the_thumbnail(tmp_path: Path) -> None:
    swapped = _checksum_of(PHOTO, THUMBNAIL)
    copy = _one_photo(tmp_path / "swapped.db", _blob(THUMBNAIL), _blob(PHOTO), swapped)

    assert photos_match(copy) is False

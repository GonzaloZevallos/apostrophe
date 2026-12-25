"""The restore drill, at `main` and its pure functions, over real SQLite files (PRD
criterion 3): the readings, the report and its warning, a damaged copy told apart from a
machine problem, the count comparison and the scratch-target refusal.
"""

from __future__ import annotations

import os
import sqlite3
import subprocess
import sys
from collections.abc import Callable
from datetime import UTC, datetime, timedelta
from pathlib import Path

import pytest
from sqlalchemy.orm import Session

from app.accounts.adapters.tables import BusinessRow
from app.db import make_engine
from app.expenses.adapters.tables import ExpenseCategoryRow, ExpenseRow
from app.migrations.runner import upgrade_to_head
from app.payment_methods.adapters.tables import PaymentMethodRow
from app.payments.adapters.tables import PaymentRow
from app.settings import DEFAULT_DATABASE_URL as APP_DEFAULT_DATABASE_URL
from scripts import drill
from scripts.drill import (
    DEFAULT_DATABASE_URL,
    RestoreTargetIsTheLiveDatabase,
    Unread,
    _load_dotenv,
    compare_counts,
    copy_age_warning,
    integrity,
    is_machine_problem,
    latest_change,
    main,
    printable_name,
    resolve_live_database_url,
    restore_and_check,
    row_counts,
    sqlite_path,
    utc_time,
)
from tests.conftest import MovableClock

NOW = datetime(2026, 10, 4, 12, 0, tzinfo=UTC)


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


def test_restoring_into_the_configured_live_database_is_refused(
    source: Path, tmp_path: Path
) -> None:
    live = tmp_path / "live.db"

    with pytest.raises(RestoreTargetIsTheLiveDatabase):
        restore_and_check(source, live, f"sqlite:///{live}")


def test_restoring_into_a_genuine_scratch_path_reports_the_three_fields(
    source: Path, tmp_path: Path
) -> None:
    scratch = tmp_path / "scratch.db"

    report = restore_and_check(source, scratch, "sqlite:///does-not-exist.db")

    assert report.integrity == "ok"
    assert not isinstance(report.row_counts, Unread)
    assert report.row_counts["payment"] == 1
    assert report.latest_change == NOW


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
    # not be read as silent — that would fall back to the default and fail open.
    dotenv = tmp_path / ".env"
    dotenv.write_text('export APOSTROPHE_DATABASE_URL="sqlite:///from_dotenv.db"\n')

    assert resolve_live_database_url({}, dotenv) == "sqlite:///from_dotenv.db"


def test_restoring_into_the_default_database_is_refused_when_the_variable_is_unset(
    source: Path, tmp_path: Path
) -> None:
    # The blocking case the previous review found: `APOSTROPHE_DATABASE_URL` unset
    # in the drill's own shell is exactly the shell the app itself runs in when
    # nobody set it — it then falls back to `Settings`' own default, a *relative*
    # path, resolved against the app's own working directory (`app_root` here).
    app_root = tmp_path
    live = app_root / "apostrophe.db"
    resolved = resolve_live_database_url({}, app_root / ".env")

    with pytest.raises(RestoreTargetIsTheLiveDatabase):
        restore_and_check(source, live, resolved, app_root=app_root)


def test_restoring_into_the_live_database_named_only_in_dotenv_is_refused(
    source: Path, tmp_path: Path
) -> None:
    app_root = tmp_path
    dotenv = app_root / ".env"
    dotenv.write_text("APOSTROPHE_DATABASE_URL=sqlite:///from_dotenv.db\n")
    live = app_root / "from_dotenv.db"
    resolved = resolve_live_database_url({}, dotenv)

    with pytest.raises(RestoreTargetIsTheLiveDatabase):
        restore_and_check(source, live, resolved, app_root=app_root)


def test_restoring_into_the_dotenv_database_is_refused_though_the_environment_names_another(
    source: Path, tmp_path: Path
) -> None:
    # The case the previous review found failing open: the shell's own
    # APOSTROPHE_DATABASE_URL and .env's disagree, and .env is the one the running
    # app actually ends up on (serve.sh sources .env last). A drill that trusted the
    # shell's value here would accept a target that is, in fact, the live database.
    app_root = tmp_path
    dotenv = app_root / ".env"
    dotenv.write_text("APOSTROPHE_DATABASE_URL=sqlite:///from_dotenv.db\n")
    env = {"APOSTROPHE_DATABASE_URL": "sqlite:///from_env.db"}
    live = app_root / "from_dotenv.db"
    resolved = resolve_live_database_url(env, dotenv)

    with pytest.raises(RestoreTargetIsTheLiveDatabase):
        restore_and_check(source, live, resolved, app_root=app_root)


def test_a_scratch_path_elsewhere_is_still_accepted_once_the_variable_is_unset(
    source: Path, tmp_path: Path
) -> None:
    app_root = tmp_path / "repo"
    app_root.mkdir()
    scratch = tmp_path / "scratch.db"
    resolved = resolve_live_database_url({}, app_root / ".env")

    report = restore_and_check(source, scratch, resolved, app_root=app_root)

    assert report.integrity == "ok"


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


CHECK_FAILED = "check failed: the copy is damaged or cannot be read.\n"
COULD_NOT_RUN = "drill could not run on this machine: this says nothing about the copy.\n"
WARNING = (
    "warning: the latest recorded change is more than 2 days old. "
    "This measures the last recorded change, not the age of the copy.\n"
)


@pytest.fixture
def no_live_database(monkeypatch: pytest.MonkeyPatch, tmp_path: Path) -> None:
    """Keeps `main` away from this checkout's own `.env` and environment."""
    monkeypatch.setattr(drill, "DEFAULT_DOTENV_PATH", tmp_path / "no.env")
    monkeypatch.setenv("APOSTROPHE_DATABASE_URL", f"sqlite:///{tmp_path / 'live.db'}")


def _run(
    source: Path, capsys: pytest.CaptureFixture[str], target: Path | None = None
) -> tuple[int, str, str]:
    status = main(
        [str(source), str(target or source.parent / "scratch.db")], clock=MovableClock(NOW)
    )
    out, err = capsys.readouterr()
    return status, out, err


def _with_a_sale(path: Path, recorded_at: str) -> Path:
    return _database(
        path,
        "CREATE TABLE sale (recorded_at TEXT)",
        f"INSERT INTO sale VALUES ('{recorded_at}')",
    )


@pytest.mark.usefixtures("no_live_database")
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

    assert _run(copy, capsys) == (
        0,
        f"integrity: ok\nrow counts:\n  alembic_version: 1\n  sale: 1\nlatest change: {recorded}\n",
        "",
    )


@pytest.mark.usefixtures("no_live_database")
def test_an_old_latest_change_is_warned_about_and_the_copy_still_passes(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    copy = _with_a_sale(tmp_path / "old.db", "2020-01-01 10:00:00.123456")

    assert _run(copy, capsys) == (
        0,
        "integrity: ok\nrow counts:\n  sale: 1\n"
        "latest change: 2020-01-01 10:00:00+00:00\n" + WARNING,
        "",
    )


@pytest.mark.usefixtures("no_live_database")
def test_a_database_with_no_tables_passes_with_nothing_recorded(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    copy = _database(tmp_path / "empty.db", "PRAGMA user_version = 1")

    assert _run(copy, capsys) == (
        0,
        "integrity: ok\nrow counts:\nlatest change: none recorded\n",
        "",
    )


@pytest.mark.usefixtures("no_live_database")
def test_a_hostile_table_name_cannot_forge_a_line(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    copy = _database(tmp_path / "hostile.db", 'CREATE TABLE "x\nintegrity: ok" (n)')

    assert _run(copy, capsys) == (
        0,
        "integrity: ok\nrow counts:\n  'x\\nintegrity: ok': 0\nlatest change: none recorded\n",
        "",
    )


@pytest.mark.usefixtures("no_live_database")
def test_an_unsound_copy_shows_every_reading_and_fails(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    copy = _unsound(tmp_path / "unsound.db")

    assert _run(copy, capsys) == (
        1,
        "integrity: not sound\nrow counts:\n  sale: 1\n"
        "latest change: 2020-01-01 00:00:00+00:00\n" + WARNING,
        CHECK_FAILED,
    )


@pytest.mark.usefixtures("no_live_database")
def test_a_truncated_copy_is_damage(tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> None:
    copy = tmp_path / "truncated.db"
    _migrated_file(copy)
    os.truncate(copy, copy.stat().st_size // 2)

    status, out, err = _run(copy, capsys)

    assert (status, err) == (1, CHECK_FAILED)
    assert "malformed" not in out


@pytest.mark.parametrize("missing", [1, 500])
@pytest.mark.usefixtures("no_live_database")
def test_a_copy_cut_by_less_than_a_page_is_damage(
    missing: int, source: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    # With rows in the last page, SQLite reads the lost bytes as zeros and every query,
    # `PRAGMA integrity_check` included, answers as if the copy were whole.
    _database(
        source,
        "CREATE TABLE filler (note TEXT)",
        "WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 200) "
        "INSERT INTO filler SELECT hex(zeroblob(250)) FROM n",
    )
    os.truncate(source, source.stat().st_size - missing)

    status, out, err = _run(source, capsys)

    assert (status, err) == (1, CHECK_FAILED)
    assert out.startswith("integrity: not sound\nrow counts:\n")
    assert "  filler: 200\n" in out


@pytest.mark.usefixtures("no_live_database")
def test_a_file_that_is_not_a_database_shows_no_reading(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    copy = tmp_path / "text.db"
    copy.write_bytes(b"not a database\n" * 100)

    assert _run(copy, capsys) == (1, "", CHECK_FAILED)


@pytest.mark.parametrize(
    "stored",
    ["'yesterday'", "42", "'0001-01-01 00:00:00+01:00'", "CAST(x'ff' AS TEXT)"],
    ids=["not a date", "not text", "out of range", "not UTF-8"],
)
@pytest.mark.usefixtures("no_live_database")
def test_a_latest_change_that_cannot_be_read_leaves_its_block_out(
    stored: str, tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    copy = _database(
        tmp_path / "damaged.db",
        "CREATE TABLE sale (recorded_at)",
        f"INSERT INTO sale VALUES ({stored})",
    )

    assert _run(copy, capsys) == (1, "integrity: ok\nrow counts:\n  sale: 1\n", CHECK_FAILED)


@pytest.mark.usefixtures("no_live_database")
def test_a_copy_that_cannot_be_written_is_a_machine_problem(
    source: Path, tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    assert _run(source, capsys, tmp_path / "missing" / "scratch.db") == (1, "", COULD_NOT_RUN)


@pytest.mark.usefixtures("no_live_database")
def test_a_reading_the_machine_cannot_do_prints_no_report(
    source: Path, tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    # SQLite cannot open a `-wal` that is a directory: a real CANTOPEN inside the readings.
    (tmp_path / "scratch.db-wal").mkdir()

    assert _run(source, capsys) == (1, "", COULD_NOT_RUN)


@pytest.mark.usefixtures("no_live_database")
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

    assert _run(_unsound(tmp_path / "unsound.db"), capsys) == (1, "", COULD_NOT_RUN)


def test_a_dotenv_that_cannot_be_read_is_a_machine_problem(
    source: Path,
    tmp_path: Path,
    capsys: pytest.CaptureFixture[str],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    dotenv = tmp_path / "broken.env"
    dotenv.write_bytes(b"\xff\xfe")
    monkeypatch.setattr(drill, "DEFAULT_DOTENV_PATH", dotenv)

    assert _run(source, capsys) == (1, "", COULD_NOT_RUN)
    assert not (tmp_path / "scratch.db").exists()


@pytest.mark.usefixtures("no_live_database")
def test_the_live_database_refusal_prints_neither_failure_line(
    source: Path, tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    with pytest.raises(RestoreTargetIsTheLiveDatabase):
        _run(source, capsys, tmp_path / "live.db")

    assert capsys.readouterr() == ("", "")
    assert not (tmp_path / "live.db").exists()


def _subprocess(command: list[str], stdout: int) -> subprocess.CompletedProcess[str]:
    return subprocess.run(
        command,
        cwd=drill.REPO_ROOT,
        stdout=stdout,
        stderr=subprocess.PIPE,
        text=True,
        check=False,
    )


@pytest.mark.parametrize(
    "redirect", [">/dev/full", ">&-"], ids=["stdout on a full device", "stdout closed"]
)
def test_a_report_that_cannot_be_written_is_a_machine_problem(
    redirect: str, source: Path, tmp_path: Path
) -> None:
    command = [sys.executable, "scripts/drill.py", str(source), str(tmp_path / "scratch.db")]

    run = _subprocess(["sh", "-c", f'exec "$@" {redirect}', "sh", *command], subprocess.DEVNULL)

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
def test_a_machine_that_fails_while_reading_prints_no_report(starve: str, tmp_path: Path) -> None:
    copy = _database(
        tmp_path / "wal.db", "PRAGMA journal_mode = WAL", "CREATE TABLE sale (recorded_at TEXT)"
    )
    assert copy.stat().st_size < 16384  # the copy itself fits under the limit

    def run(before: str, scratch: str) -> subprocess.CompletedProcess[str]:
        script = f"import sys; from scripts.drill import main; {before}; "
        script += "sys.exit(main(sys.argv[1:]))"
        command = [sys.executable, "-c", script, str(copy), str(tmp_path / scratch)]
        return _subprocess(command, subprocess.PIPE)

    control = run("pass", "control.db")
    starved = run(starve, "scratch.db")

    # The same copy passes on a healthy machine: the limit is what stops the drill.
    assert (control.returncode, control.stderr) == (0, "")
    assert (starved.returncode, starved.stdout, starved.stderr) == (1, "", COULD_NOT_RUN)

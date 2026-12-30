"""`scripts.daily_copy.main`: the run that makes and pushes a Sealed copy, and `--check`,
whether the newest copy in the backups repository is recent enough. Every remote is a bare
repository under `tmp_path`, every clock is fixed and every recipient is a throwaway one. A
call with the default `Inputs` always has `list_heads` replaced, so none reaches the private
repository.
"""

from __future__ import annotations

import os
import shutil
import signal
import sqlite3
import subprocess
import sys
import tempfile
import time
from collections.abc import Callable, Collection, Iterator, Mapping
from contextlib import closing
from dataclasses import replace
from datetime import UTC, datetime, timedelta
from hashlib import sha256
from pathlib import Path
from types import FrameType, SimpleNamespace
from typing import NoReturn

import pytest

from scripts import backup_copy, daily_copy, drill
from scripts.backup_repository import REMOTE_URL, BackupRepository, OperationFailed, Unreachable
from scripts.newest_backup import NewestAsOf, copy_name, newest_as_of
from tests.deploy.age_keys import Key, _key

NOW = datetime(2026, 10, 10, 12, 0, 0, tzinfo=UTC)
HOUR = timedelta(hours=1)
MAX_AGE = timedelta(hours=26)

TOO_OLD = "check failed: the newest copy is more than 26 hours old.\n"
NO_COPY = "check failed: there is no copy dated up to now.\n"
NOT_REACHED = "check failed: the backups repository could not be reached.\n"
NOT_WRITTEN = "check failed: the result could not be written.\n"
COULD_NOT_RUN = "check could not run on this machine: this says nothing about the copies.\n"
INTERRUPTED = "check interrupted: this run gives no verdict on the copies.\n"
SIGNALS = (signal.SIGHUP, signal.SIGINT, signal.SIGTERM)
ROOT = Path(__file__).resolve().parents[2]


def _bare(path: Path) -> Path:
    subprocess.run(["git", "init", "--bare", "--quiet", str(path)], check=True)
    return path


@pytest.fixture
def remote(tmp_path: Path) -> Path:
    return _bare(tmp_path / "remote.git")


def _store(remote: Path, taken_at: datetime) -> str:
    """Puts a copy taken at `taken_at` in `remote` and returns its name."""
    path = remote.parent / copy_name(taken_at, "1")
    path.write_bytes(b"sealed")
    BackupRepository(str(remote), remote.parent / "no key", 30).push(path)
    return path.name


def _inputs(
    remote: Path,
    *,
    clock: Callable[[], datetime] = lambda: NOW,
    deadline: float = 0.0,  # past: one attempt
    pause: float = 0.0,
    database_url: str = "",
) -> daily_copy.Inputs:
    return daily_copy.Inputs(
        str(remote),
        remote.parent / "no key",
        clock,
        deadline,
        pause,
        recipient_file=remote.parent / "recipient.txt",
        dotenv_path=remote.parent / "no .env",
        environment={"APOSTROPHE_DATABASE_URL": database_url},
        base_dir=remote.parent,
    )


def _check(inputs: daily_copy.Inputs, capsys: pytest.CaptureFixture[str]) -> tuple[int, str, str]:
    status = daily_copy.main(["--check"], inputs=inputs)
    out, err = capsys.readouterr()
    return status, out, err


def _passed(name: str, taken_at: datetime) -> tuple[int, str, str]:
    return 0, f"newest copy is recent enough: {name}, taken {taken_at.isoformat()}\n", ""


# --- the age of the newest copy ---------------------------------------------------


def test_a_fresh_copy_passes_and_is_named_with_its_time_and_zone(
    remote: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    name = _store(remote, NOW - HOUR)

    assert _check(_inputs(remote), capsys) == _passed(name, NOW - HOUR)


def test_exactly_26_hours_passes_whatever_the_fraction_of_a_second(
    remote: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    name = _store(remote, NOW - MAX_AGE)
    late = NOW + timedelta(microseconds=999999)

    assert _check(_inputs(remote, clock=lambda: late), capsys) == _passed(name, NOW - MAX_AGE)


def test_one_second_over_26_hours_is_too_old(
    remote: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    _store(remote, NOW - MAX_AGE - timedelta(seconds=1))

    assert _check(_inputs(remote), capsys) == (1, "", TOO_OLD)


# --- no copy, no listing ----------------------------------------------------------


def test_an_empty_repository_has_no_copy(remote: Path, capsys: pytest.CaptureFixture[str]) -> None:
    assert _check(_inputs(remote), capsys) == (1, "", NO_COPY)


def test_a_repository_that_cannot_be_listed_is_not_reached(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    assert _check(_inputs(tmp_path / "absent.git"), capsys) == (1, "", NOT_REACHED)


def _listing_once(monkeypatch: pytest.MonkeyPatch, listing: str) -> None:
    """A listing no real repository gives, which a second attempt would fail the test for."""
    attempts: list[None] = []

    def listed(repository: BackupRepository) -> str:
        if attempts:
            pytest.fail("a listing that arrived was asked for again")
        attempts.append(None)
        return listing

    monkeypatch.setattr(BackupRepository, "list_heads", listed)


def test_a_malformed_listing_is_not_reached_and_is_not_retried(
    tmp_path: Path, capsys: pytest.CaptureFixture[str], monkeypatch: pytest.MonkeyPatch
) -> None:
    _listing_once(monkeypatch, "not a listing\n")

    inputs = _inputs(tmp_path / "absent.git", deadline=float("inf"))

    assert _check(inputs, capsys) == (1, "", NOT_REACHED)


# --- copies dated in the future ---------------------------------------------------


def test_a_copy_dated_well_ahead_alone_is_no_copy_and_is_not_named(
    remote: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    _store(remote, NOW + HOUR)

    assert _check(_inputs(remote), capsys) == (1, "", NO_COPY)


def test_a_copy_dated_well_ahead_does_not_stop_a_recent_one_from_passing(
    remote: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    name = _store(remote, NOW - HOUR)
    _store(remote, NOW + HOUR)

    assert _check(_inputs(remote), capsys) == _passed(name, NOW - HOUR)


def test_a_copy_dated_well_ahead_does_not_hide_that_the_newest_is_too_old(
    remote: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    _store(remote, NOW - MAX_AGE - HOUR)
    _store(remote, NOW + HOUR)

    assert _check(_inputs(remote), capsys) == (1, "", TOO_OLD)


def test_a_copy_dated_slightly_ahead_counts_and_passes(
    remote: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    ahead = NOW + timedelta(minutes=4)
    name = _store(remote, ahead)

    assert _check(_inputs(remote), capsys) == _passed(name, ahead)


# --- the remote and the encryption library ----------------------------------------


def _refs(remote: Path) -> str:
    return subprocess.run(
        ["git", "--git-dir", str(remote), "for-each-ref"],
        check=True,
        capture_output=True,
        text=True,
    ).stdout


def test_a_check_leaves_the_remote_as_it_was(
    remote: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    _store(remote, NOW - HOUR)
    before = _refs(remote)

    assert _check(_inputs(remote), capsys)[0] == 0

    assert _refs(remote) == before


def _script(remote: Path, argv: list[str], *, after: str = "", url: str = "") -> str:
    """A whole call of `main` against `remote` in an interpreter of its own, then `after`."""
    return (
        "import sys, time\n"
        "from datetime import datetime\n"
        "from pathlib import Path\n"
        "from scripts.daily_copy import Inputs, main\n"
        f"now = datetime.fromisoformat({NOW.isoformat()!r})\n"
        f"inputs = Inputs({str(remote)!r}, Path('no key'), lambda: now, time.monotonic() + 60, "
        f"0.05, Path({str(remote.parent / 'recipient.txt')!r}), Path('no .env'), "
        f"{{'APOSTROPHE_DATABASE_URL': {url!r}}}, Path('.'))\n"
        f"status = main({argv!r}, inputs=inputs)\n"
        f"{after}"
        "raise SystemExit(status)\n"
    )


def _fresh_interpreter(script: str, *, redirect: str = "") -> subprocess.CompletedProcess[str]:
    return subprocess.run(
        ["sh", "-c", f'exec "$@" {redirect}', "sh", sys.executable, "-c", script],
        cwd=ROOT,
        capture_output=True,
        text=True,
        check=False,
    )


def test_a_passing_check_never_loads_the_encryption_library(remote: Path) -> None:
    _store(remote, NOW - HOUR)

    after = "print('loaded:', 'pyrage' in sys.modules)\n"
    run = _fresh_interpreter(_script(remote, ["--check"], after=after))

    assert (run.returncode, run.stderr) == (0, "")
    assert run.stdout.endswith("\nloaded: False\n")


# --- a result that cannot be written ----------------------------------------------


@pytest.mark.parametrize(
    "redirect", [">/dev/full", ">&-"], ids=["stdout on a full device", "stdout closed"]
)
def test_a_pass_line_that_cannot_be_written_fails_with_its_own_line(
    redirect: str, remote: Path
) -> None:
    _store(remote, NOW - HOUR)

    run = _fresh_interpreter(_script(remote, ["--check"]), redirect=redirect)

    assert (run.returncode, run.stderr) == (1, NOT_WRITTEN)


# --- what the machine does wrong --------------------------------------------------


def test_an_unexpected_failure_says_nothing_about_the_copies(
    remote: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    def broken() -> datetime:
        raise RuntimeError("a secret")

    assert _check(_inputs(remote, clock=broken), capsys) == (1, "", COULD_NOT_RUN)


# --- waiting for the remote -------------------------------------------------------


def _counted(
    monkeypatch: pytest.MonkeyPatch, after_first_failure: Callable[[], object] = lambda: None
) -> list[None]:
    """Calls through to the real `list_heads`, counting the attempts."""
    attempts: list[None] = []
    listed = BackupRepository.list_heads

    def counting(repository: BackupRepository) -> str:
        attempts.append(None)
        try:
            return listed(repository)
        except Unreachable:
            if len(attempts) == 1:
                after_first_failure()
            raise

    monkeypatch.setattr(BackupRepository, "list_heads", counting)
    return attempts


def test_a_repository_that_appears_before_the_deadline_is_waited_for(
    tmp_path: Path, capsys: pytest.CaptureFixture[str], monkeypatch: pytest.MonkeyPatch
) -> None:
    later = tmp_path / "later.git"
    attempts = _counted(monkeypatch, lambda: _store(_bare(later), NOW - HOUR))

    status, _, err = _check(_inputs(later, deadline=time.monotonic() + 60), capsys)

    assert (status, err, len(attempts)) == (0, "", 2)


def test_with_a_past_deadline_exactly_one_attempt_is_made(
    tmp_path: Path, capsys: pytest.CaptureFixture[str], monkeypatch: pytest.MonkeyPatch
) -> None:
    attempts = _counted(monkeypatch)

    assert _check(_inputs(tmp_path / "absent.git"), capsys) == (1, "", NOT_REACHED)

    assert len(attempts) == 1


# --- signals ----------------------------------------------------------------------

Handler = Callable[[int, FrameType | None], None]


def _recording(received: list[int]) -> Handler:
    def record(signum: int, frame: FrameType | None) -> None:
        received.append(signum)

    return record


@pytest.fixture
def own_handlers() -> Iterator[dict[signal.Signals, Handler]]:
    """A handler of the test's own for each signal the command catches, so that a run that
    catches none fails an assertion instead of killing the worker. None may be reached."""
    received: list[int] = []
    handlers = {signum: _recording(received) for signum in SIGNALS}
    previous = {signum: signal.signal(signum, handler) for signum, handler in handlers.items()}
    hook = sys.unraisablehook
    yield handlers
    assert {signum: signal.getsignal(signum) for signum in SIGNALS} == handlers
    assert sys.unraisablehook is hook
    for signum, handler in previous.items():
        signal.signal(signum, handler)
    assert received == []


def _raise(signum: signal.Signals) -> NoReturn:
    signal.raise_signal(signum)
    pytest.fail("the signal did not stop the run")


class _Time:
    """In place of the `time` module of `daily_copy`: only a pause moves it."""

    def __init__(self, on_sleep: Callable[[], object] = lambda: None, now: float = 1000) -> None:
        self.now = now
        self.pauses: list[float] = []
        self._on_sleep = on_sleep

    def monotonic(self) -> float:
        return self.now

    def sleep(self, seconds: float) -> None:
        self._on_sleep()
        self.pauses.append(seconds)
        self.now += seconds


@pytest.mark.parametrize(
    ("signum", "status"),
    [(signal.SIGHUP, 129), (signal.SIGINT, 130), (signal.SIGTERM, 143)],
    ids=["SIGHUP", "SIGINT", "SIGTERM"],
)
@pytest.mark.usefixtures("own_handlers")
def test_a_signal_ends_the_run_with_no_verdict(
    signum: signal.Signals, status: int, remote: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    inputs = _inputs(remote, clock=lambda: _raise(signum))

    assert _check(inputs, capsys) == (status, "", INTERRUPTED)


@pytest.mark.usefixtures("own_handlers")
def test_a_signal_during_an_attempt_ends_the_run(
    remote: Path, capsys: pytest.CaptureFixture[str], monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(BackupRepository, "list_heads", lambda self: _raise(signal.SIGTERM))

    assert _check(_inputs(remote), capsys) == (143, "", INTERRUPTED)


@pytest.mark.usefixtures("own_handlers")
def test_a_signal_in_the_pause_ends_the_run(
    tmp_path: Path, capsys: pytest.CaptureFixture[str], monkeypatch: pytest.MonkeyPatch
) -> None:
    attempts = _counted(monkeypatch)
    monkeypatch.setattr(daily_copy, "time", _Time(lambda: _raise(signal.SIGINT)))

    inputs = _inputs(tmp_path / "absent.git", deadline=float("inf"), pause=5)

    assert _check(inputs, capsys) == (130, "", INTERRUPTED)
    assert len(attempts) == 1


class _SignalsWhenDropped:
    """Its finalizer is where the signal's exception is lost: only the record remains."""

    def __del__(self) -> None:
        signal.raise_signal(signal.SIGTERM)


@pytest.mark.usefixtures("own_handlers")
def test_a_swallowed_signal_starts_no_further_attempt(
    remote: Path, capsys: pytest.CaptureFixture[str], monkeypatch: pytest.MonkeyPatch
) -> None:
    attempts: list[None] = []

    def dropping(repository: BackupRepository) -> str:
        if attempts:
            pytest.fail("an attempt started after the signal")
        attempts.append(None)
        _SignalsWhenDropped()
        raise Unreachable

    monkeypatch.setattr(BackupRepository, "list_heads", dropping)
    monkeypatch.setattr(daily_copy, "time", _Time(lambda: pytest.fail("a pause started")))

    inputs = _inputs(remote, deadline=float("inf"), pause=5)

    assert _check(inputs, capsys) == (143, "", INTERRUPTED)


@pytest.mark.parametrize("during", ["the listing", "the clock read"])
@pytest.mark.usefixtures("own_handlers")
def test_a_swallowed_signal_starts_no_later_step(
    during: str,
    remote: Path,
    capsys: pytest.CaptureFixture[str],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    _store(remote, NOW - HOUR)
    started: list[str] = []
    listed = BackupRepository.list_heads

    def listing(repository: BackupRepository) -> str:
        if during == "the listing":
            _SignalsWhenDropped()
        return listed(repository)

    def clock() -> datetime:
        started.append("the clock read")
        if during == "the clock read":
            _SignalsWhenDropped()
        return NOW

    def newest(text: str, now: datetime) -> NewestAsOf:
        started.append("the choice")
        return newest_as_of(text, now)

    monkeypatch.setattr(BackupRepository, "list_heads", listing)
    monkeypatch.setattr(daily_copy, "newest_as_of", newest)

    assert _check(_inputs(remote, clock=clock), capsys) == (143, "", INTERRUPTED)

    assert started == ([] if during == "the listing" else ["the clock read"])


@pytest.mark.usefixtures("own_handlers")
def test_a_signal_swallowed_while_choosing_writes_no_result(
    remote: Path, capsys: pytest.CaptureFixture[str], monkeypatch: pytest.MonkeyPatch
) -> None:
    _store(remote, NOW - HOUR)

    def newest(text: str, now: datetime) -> NewestAsOf:
        _SignalsWhenDropped()
        return newest_as_of(text, now)

    monkeypatch.setattr(daily_copy, "newest_as_of", newest)

    assert _check(_inputs(remote), capsys) == (143, "", INTERRUPTED)


# --- arguments --------------------------------------------------------------------

USAGE = "usage: python -m scripts.daily_copy [-h] [--check]\n"
WRONG_ARGUMENTS = USAGE + "error: wrong arguments; nothing was done.\n"


def _no_attempt(monkeypatch: pytest.MonkeyPatch) -> None:
    def listed(repository: BackupRepository) -> str:
        pytest.fail("the repository was asked for")

    monkeypatch.setattr(BackupRepository, "list_heads", listed)


@pytest.mark.parametrize(
    "argv",
    [["typed"], ["--check", "typed"], ["--check=typed"], ["--chec"], ["--typed", "--check"]],
    ids=["a word", "one too many", "a value", "abbreviated", "an unknown option"],
)
def test_wrong_arguments_do_nothing_and_repeat_nothing(
    argv: list[str], capsys: pytest.CaptureFixture[str], monkeypatch: pytest.MonkeyPatch
) -> None:
    _no_attempt(monkeypatch)

    with pytest.raises(SystemExit) as exited:
        daily_copy.main(argv)

    assert (exited.value.code, *capsys.readouterr()) == (2, "", WRONG_ARGUMENTS)


def test_help_does_nothing(
    capsys: pytest.CaptureFixture[str], monkeypatch: pytest.MonkeyPatch
) -> None:
    _no_attempt(monkeypatch)

    with pytest.raises(SystemExit) as exited:
        daily_copy.main(["--help"])

    out, err = capsys.readouterr()
    assert (exited.value.code, out.startswith(USAGE), err) == (0, True, "")
    assert "expired" in out


# --- the real inputs --------------------------------------------------------------


@pytest.fixture
def home(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Path:
    path = tmp_path / "home"
    monkeypatch.setenv("HOME", str(path))
    return path


def test_the_default_inputs_name_the_private_repository_and_its_key(
    home: Path, capsys: pytest.CaptureFixture[str], monkeypatch: pytest.MonkeyPatch
) -> None:
    asked: list[tuple[str, Path, float]] = []

    def listed(repository: BackupRepository) -> str:
        asked.append((repository.url, repository.key_path, repository.timeout))
        return f"{'0' * 40}\trefs/heads/backup-20000101T000000Z-1.db.age\n"

    monkeypatch.setattr(BackupRepository, "list_heads", listed)

    status = daily_copy.main(["--check"])

    assert (status, *capsys.readouterr()) == (1, "", TOO_OLD)
    key = home / ".config" / "apostrophe" / "backup_deploy_key"
    assert asked == [(REMOTE_URL, key, 30)]


@pytest.mark.usefixtures("home")
def test_by_default_it_waits_ten_minutes_with_a_pause_of_a_few_seconds(
    capsys: pytest.CaptureFixture[str], monkeypatch: pytest.MonkeyPatch
) -> None:
    clock = _Time()
    started: list[float] = []

    def listed(repository: BackupRepository) -> str:
        started.append(clock.now)
        raise Unreachable

    monkeypatch.setattr(BackupRepository, "list_heads", listed)
    monkeypatch.setattr(daily_copy, "time", clock)

    status = daily_copy.main(["--check"])

    assert (status, *capsys.readouterr()) == (1, "", NOT_REACHED)
    pause = clock.pauses[0]
    assert set(clock.pauses) == {pause}
    assert 1 <= pause <= 10
    assert 600 - pause < started[-1] - started[0] <= 600


def test_a_home_that_cannot_be_found_is_a_machine_problem(
    capsys: pytest.CaptureFixture[str], monkeypatch: pytest.MonkeyPatch
) -> None:
    def no_home() -> Path:
        raise RuntimeError("Could not determine home directory.")

    _no_attempt(monkeypatch)
    monkeypatch.setattr(Path, "home", no_home)

    status = daily_copy.main(["--check"])

    assert (status, *capsys.readouterr()) == (1, "", COULD_NOT_RUN)


# --- a run: the copy that is made and pushed --------------------------------------

PREFIX = "apostrophe-daily-copy-"
FAILED = "daily copy failed: "
CUT = "daily copy interrupted "
NOT_FOUND = f"{FAILED}the database could not be found or cannot be used.\n"
NOT_COPIED = f"{FAILED}the database could not be copied, or its copy is damaged.\n"
NOT_CONFIRMED = f"{FAILED}the push was not confirmed; the copy may have arrived.\n"
NOT_REPORTED = f"{FAILED}the copy was pushed, but the result could not be reported.\n"
CUT_COPYING = f"{CUT}while copying the database.\n"
CUT_FINISHING = f"{CUT}while finishing; the copy was pushed.\n"
WAITING = "while waiting for the backups repository."
DELETING = "while deleting expired copies; the new copy was pushed."
MAY_REMAIN = (
    "unencrypted data may remain: the temporary directory could not be removed. "
    f"Delete the {PREFIX}* directory by hand.\n"
)


@pytest.fixture
def temporary_root(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Iterator[Path]:
    """The temporary root, which every run must leave empty."""
    root = tmp_path / "temporary"
    root.mkdir()
    monkeypatch.setattr(tempfile, "tempdir", str(root))
    monkeypatch.delenv("TMPDIR", raising=False)  # a developer's own would win
    yield root
    assert list(root.iterdir()) == []


@pytest.fixture
def database(tmp_path: Path) -> Path:
    path = tmp_path / "live.db"
    with closing(sqlite3.connect(path)) as connection:
        connection.execute("CREATE TABLE customer (name TEXT)")
        connection.execute("INSERT INTO customer VALUES ('Vivero Sur')")
        connection.commit()
    return path


@pytest.fixture
def key(tmp_path: Path) -> Key:
    made = _key(tmp_path)
    (tmp_path / "recipient.txt").write_text(f"{made.recipient}\n")
    return made


def _for(
    remote: Path, database: Path, deadline: float = 0.0, pause: float = 0.0
) -> daily_copy.Inputs:
    return _inputs(remote, deadline=deadline, pause=pause, database_url=f"sqlite:///{database}")


@pytest.fixture
def ready(remote: Path, database: Path, key: Key, temporary_root: Path) -> daily_copy.Inputs:
    return _for(remote, database)


def _copy(inputs: daily_copy.Inputs, capsys: pytest.CaptureFixture[str]) -> tuple[int, str, str]:
    status = daily_copy.main([], inputs=inputs)
    out, err = capsys.readouterr()
    return status, out, err


def _name() -> str:
    return copy_name(NOW, str(os.getpid()))


def _branches(remote: Path) -> list[str]:
    return sorted(line.split("refs/heads/")[1] for line in _refs(remote).splitlines())


def test_a_run_deletes_the_copies_older_than_30_days_and_no_other(
    ready: daily_copy.Inputs,
    remote: Path,
    database: Path,
    capsys: pytest.CaptureFixture[str],
) -> None:
    age = timedelta(days=30)
    kept = _store(remote, NOW - age)
    _store(remote, NOW - age - timedelta(seconds=1))
    reads: list[None] = []

    def once() -> datetime:
        if reads:
            pytest.fail("the clock was read a second time")
        reads.append(None)
        return NOW + timedelta(microseconds=999999)

    status, out, err = _copy(replace(ready, clock=once), capsys)

    assert (status, out, err) == (0, f"daily copy pushed: {_name()}, of {database}\n", "")
    assert _branches(remote) == sorted([kept, _name()])


def test_a_run_pushes_one_sealed_copy_that_the_drill_and_the_check_accept(
    ready: daily_copy.Inputs,
    remote: Path,
    database: Path,
    key: Key,
    temporary_root: Path,
    capsys: pytest.CaptureFixture[str],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    counted: list[tuple[Path, int, int]] = []
    count = drill.row_counts

    def counting(path: Path) -> dict[str, int]:
        modes = (path.stat().st_mode & 0o777, path.parent.stat().st_mode & 0o777)
        counted.append((path.parent.parent, *modes))
        return count(path)

    monkeypatch.setattr(drill, "row_counts", counting)
    before = database.read_bytes()
    late = NOW + timedelta(microseconds=999999)
    inputs = replace(ready, clock=lambda: late)

    status, out, err = _copy(inputs, capsys)

    assert (status, out, err) == (0, f"daily copy pushed: {_name()}, of {database}\n", "")
    assert database.read_bytes() == before
    assert counted == [(temporary_root, 0o600, 0o700)]  # the copy, never the live file
    assert _refs(remote).count("\n") == 1
    pushed = remote.parent / _name()
    pushed.write_bytes(
        subprocess.run(
            ["git", "--git-dir", str(remote), "cat-file", "blob", f"{_name()}:{_name()}"],
            check=True,
            capture_output=True,
        ).stdout
    )
    assert drill.main([str(pushed), "--identity", str(key.identity_file)]) == 0
    assert "customer: 1" in capsys.readouterr().out
    for module, name in ((drill, "resolve_live_database_url"), (backup_copy, "check_source")):
        monkeypatch.setattr(module, name, lambda *args: pytest.fail("--check asked for it"))
    assert _check(inputs, capsys) == _passed(_name(), NOW)


@pytest.mark.parametrize(
    "content",
    [None, b"", b"not a database, whatever its name says " * 100],
    ids=["missing", "no tables", "not a database"],
)
@pytest.mark.usefixtures("temporary_root")
def test_a_database_that_cannot_be_used_fails_before_the_repository_is_asked_for(
    content: bytes | None,
    tmp_path: Path,
    capsys: pytest.CaptureFixture[str],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    source = tmp_path / "unusable.db"
    if content is not None:
        source.write_bytes(content)
    _no_attempt(monkeypatch)

    assert _copy(_for(tmp_path / "absent.git", source), capsys) == (1, "", NOT_FOUND)

    assert source.exists() == (content is not None)


NOT_DELETED = (
    f"{FAILED}the new copy was pushed, but the deletion of expired copies was not confirmed.\n"
)
CUT_DELETING = f"{CUT}{DELETING}\n"


def _expired_copy(remote: Path) -> str:
    return _store(remote, NOW - timedelta(days=31))


def _second_listing(monkeypatch: pytest.MonkeyPatch, then: Callable[[str], str]) -> list[float]:
    """The first `list_heads` of the run is the real one; a later one gives `then` of the
    real text. Returns the timeout of every call."""
    timeouts: list[float] = []
    listed = BackupRepository.list_heads

    def listing(repository: BackupRepository) -> str:
        timeouts.append(repository.timeout)
        text = listed(repository)
        return text if len(timeouts) == 1 else then(text)

    monkeypatch.setattr(BackupRepository, "list_heads", listing)
    return timeouts


def _as_listed(text: str) -> str:
    return text


def _unreachable(text: str) -> str:
    raise Unreachable


def _malformed(text: str) -> str:
    return "not a listing\n"


def _unexpected(text: str) -> str:
    raise RuntimeError("a secret")


@pytest.mark.parametrize(
    ("second", "denied", "deletions"),
    [
        (_as_listed, True, 1),  # the remote refuses the real deletion
        (_unreachable, False, 0),
        (_malformed, False, 0),
        (_unexpected, False, 0),
    ],
    ids=["refused deletion", "unreachable listing", "malformed listing", "unexpected"],
)
def test_a_failed_deletion_keeps_the_copies_and_is_not_retried(
    second: Callable[[str], str],
    denied: bool,
    deletions: int,
    ready: daily_copy.Inputs,
    remote: Path,
    capsys: pytest.CaptureFixture[str],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    old = _expired_copy(remote)
    if denied:
        deny = ["git", "--git-dir", str(remote), "config", "receive.denyDeletes", "true"]
        subprocess.run(deny, check=True)
    listings = _second_listing(monkeypatch, second)
    asked: list[Collection[str]] = []
    delete = BackupRepository.delete

    def deleting(repository: BackupRepository, names: Collection[str]) -> None:
        asked.append(names)
        delete(repository, names)

    monkeypatch.setattr(BackupRepository, "delete", deleting)
    # Room for many attempts, so that a retry would pause and be seen.
    monkeypatch.setattr(daily_copy, "time", _Time(lambda: pytest.fail("it was retried")))

    assert _copy(replace(ready, deadline=1600.0, pause=5), capsys) == (1, "", NOT_DELETED)

    assert (len(listings), len(asked)) == (2, deletions)
    assert _branches(remote) == sorted([old, _name()])


def test_the_deletion_has_60_seconds_per_git_call_whatever_the_deadline(
    ready: daily_copy.Inputs, capsys: pytest.CaptureFixture[str], monkeypatch: pytest.MonkeyPatch
) -> None:
    listings = _second_listing(monkeypatch, _as_listed)
    deletions: list[float] = []
    delete = BackupRepository.delete

    def deleting(repository: BackupRepository, names: Collection[str]) -> None:
        deletions.append(repository.timeout)
        delete(repository, names)

    monkeypatch.setattr(BackupRepository, "delete", deleting)

    assert _copy(ready, capsys)[::2] == (0, "")

    assert (listings, deletions) == ([30, 60], [60])


@pytest.mark.parametrize(
    ("method", "swallowed", "line"),
    [
        ("list_heads", False, CUT_DELETING),
        ("list_heads", True, CUT_DELETING),
        ("push", True, f"{CUT}while pushing the copy; it may have arrived.\n"),
    ],
    ids=["raised in the listing", "swallowed in the listing", "swallowed in the push"],
)
@pytest.mark.usefixtures("own_handlers")
def test_a_signal_before_the_deletion_deletes_nothing(
    method: str,
    swallowed: bool,
    line: str,
    ready: daily_copy.Inputs,
    remote: Path,
    capsys: pytest.CaptureFixture[str],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    old = _expired_copy(remote)

    def signalled() -> None:
        if swallowed:
            _SignalsWhenDropped()
        else:
            _raise(signal.SIGTERM)

    if method == "push":
        push = BackupRepository.push

        def pushing(repository: BackupRepository, path: Path) -> None:
            push(repository, path)
            signalled()

        monkeypatch.setattr(BackupRepository, "push", pushing)
    else:

        def after_listing(text: str) -> str:
            signalled()
            return text

        _second_listing(monkeypatch, after_listing)

    assert _copy(ready, capsys) == (143, "", line)
    assert _branches(remote) == sorted([old, _name()])


Break = Callable[[pytest.MonkeyPatch, Path], None]  # given the remote


def _around_seal(monkeypatch: pytest.MonkeyPatch, after: Callable[[Path], object]) -> None:
    seal = backup_copy.seal

    def sealing(
        copy: Path, counts: Mapping[str, int], destination: Path, recipient_file: Path
    ) -> None:
        seal(copy, counts, destination, recipient_file)
        after(destination)

    monkeypatch.setattr(backup_copy, "seal", sealing)


def _not_sqlite(monkeypatch: pytest.MonkeyPatch, remote: Path) -> None:
    monkeypatch.setattr(drill, "resolve_live_database_url", lambda *args: "libsql://secret-host")


def _unlistable(monkeypatch: pytest.MonkeyPatch, remote: Path) -> None:
    def unreachable(repository: BackupRepository) -> str:
        raise Unreachable

    monkeypatch.setattr(BackupRepository, "list_heads", unreachable)


def _damaging(monkeypatch: pytest.MonkeyPatch, remote: Path) -> None:
    take = backup_copy.snapshot

    def cut_short(source: Path, destination: Path, deadline: float) -> None:
        take(source, destination, deadline)
        os.truncate(destination, destination.stat().st_size - 1)

    monkeypatch.setattr(backup_copy, "snapshot", cut_short)


def _uncountable(monkeypatch: pytest.MonkeyPatch, remote: Path) -> None:
    def broken(path: Path) -> dict[str, int]:
        raise sqlite3.DatabaseError("a secret")

    monkeypatch.setattr(drill, "row_counts", broken)


def _without_a_recipient(monkeypatch: pytest.MonkeyPatch, remote: Path) -> None:
    (remote.parent / "recipient.txt").unlink()


def _oversized(monkeypatch: pytest.MonkeyPatch, remote: Path) -> None:
    _around_seal(monkeypatch, lambda sealed: os.truncate(sealed, 94371841))  # sparse
    # A clock well before the deadline, so that a retry would pause.
    monkeypatch.setattr(daily_copy, "time", _Time(lambda: pytest.fail("it was retried"), -60))


def _refusing_the_push(monkeypatch: pytest.MonkeyPatch, remote: Path) -> None:
    hook = remote / "hooks" / "pre-receive"
    hook.parent.mkdir(exist_ok=True)
    hook.write_text(f'#!/bin/sh\ngrep -q " refs/heads/{_name()}" && exit 1\nexit 0\n')
    hook.chmod(0o755)


@pytest.mark.parametrize(
    ("broken", "line"),
    [
        (_not_sqlite, NOT_FOUND),
        (_unlistable, f"{FAILED}the backups repository could not be reached.\n"),
        (_damaging, NOT_COPIED),
        (_uncountable, f"{FAILED}the rows of the copy could not be counted.\n"),
        (_without_a_recipient, f"{FAILED}the copy could not be encrypted.\n"),
        (_oversized, f"{FAILED}the encrypted copy is over the size limit and was not pushed.\n"),
        (_refusing_the_push, NOT_CONFIRMED),
    ],
    ids=["url", "listing", "damaged copy", "count", "encryption", "size", "refused push"],
)
def test_a_step_that_fails_says_its_own_line_and_pushes_nothing(
    broken: Break,
    line: str,
    ready: daily_copy.Inputs,
    remote: Path,
    capsys: pytest.CaptureFixture[str],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    broken(monkeypatch, remote)
    _store(remote, NOW - HOUR)  # a copy that must survive the failure
    _expired_copy(remote)  # and one that only a confirmed push may delete
    before = _refs(remote)

    assert _copy(ready, capsys) == (1, "", line)
    assert _refs(remote) == before


@pytest.mark.parametrize(
    ("failures", "window", "expected", "timeouts"),
    [
        (2, 100, (0, ""), [100, 95, 90]),
        (9, 12, (1, NOT_CONFIRMED), [30, 30, 30]),
    ],
    ids=["confirmed at the third attempt", "until the deadline"],
)
def test_an_unconfirmed_push_is_retried_with_the_same_sealed_copy(
    failures: int,
    window: int,
    expected: tuple[int, str],
    timeouts: list[float],
    ready: daily_copy.Inputs,
    capsys: pytest.CaptureFixture[str],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    sent: list[tuple[Path, bytes]] = []
    given: list[float] = []
    taken: list[Path] = []
    push, take = BackupRepository.push, backup_copy.snapshot

    def failing(repository: BackupRepository, path: Path) -> None:
        sent.append((path, path.read_bytes()))
        given.append(repository.timeout)
        if len(sent) <= failures:
            raise OperationFailed
        push(repository, path)

    def taking(source: Path, destination: Path, deadline: float) -> None:
        taken.append(destination)
        take(source, destination, deadline)

    monkeypatch.setattr(BackupRepository, "push", failing)
    monkeypatch.setattr(backup_copy, "snapshot", taking)
    monkeypatch.setattr(daily_copy, "time", _Time())

    status, _, err = _copy(replace(ready, deadline=1000.0 + window, pause=5), capsys)

    assert ((status, err), given) == (expected, timeouts)
    assert (len(set(sent)), sent[0][0].name, len(taken)) == (1, _name(), 1)


@pytest.mark.usefixtures("key")
def test_a_success_line_that_cannot_be_written_says_the_copy_was_pushed(
    remote: Path, database: Path
) -> None:
    script = _script(remote, [], url=f"sqlite:///{database}")

    run = _fresh_interpreter(script, redirect=">/dev/full")

    assert (run.returncode, run.stderr) == (1, NOT_REPORTED)
    assert _refs(remote).count("\n") == 1


def test_a_lock_released_before_the_deadline_is_waited_for(
    ready: daily_copy.Inputs,
    database: Path,
    capsys: pytest.CaptureFixture[str],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    # Read before the lock: closing any descriptor of the file would drop it.
    before = database.read_bytes()
    with closing(sqlite3.connect(database)) as holder:
        holder.execute("BEGIN EXCLUSIVE")

        def releasing() -> float:
            holder.rollback()
            return time.monotonic()

        monkeypatch.setattr(backup_copy, "time", SimpleNamespace(monotonic=releasing))

        status, _, err = _copy(replace(ready, deadline=time.monotonic() + 60), capsys)

        assert (status, err, holder.in_transaction) == (0, "", False)
    assert database.read_bytes() == before


def test_a_busy_snapshot_is_retried(
    ready: daily_copy.Inputs, capsys: pytest.CaptureFixture[str], monkeypatch: pytest.MonkeyPatch
) -> None:
    take = backup_copy.snapshot
    attempts: list[None] = []

    def busy_once(source: Path, destination: Path, deadline: float) -> None:
        attempts.append(None)
        if len(attempts) == 1:
            raise backup_copy.SourceBusy
        take(source, destination, deadline)

    monkeypatch.setattr(backup_copy, "snapshot", busy_once)
    assert _copy(replace(ready, deadline=time.monotonic() + 60), capsys)[::2] == (0, "")


@pytest.mark.parametrize(
    ("signalled", "status"), [(False, 1), (True, 143)], ids=["a run", "an interrupted run"]
)
@pytest.mark.usefixtures("own_handlers")
def test_a_directory_that_stays_is_the_only_thing_said(
    signalled: bool,
    status: int,
    ready: daily_copy.Inputs,
    temporary_root: Path,
    capsys: pytest.CaptureFixture[str],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    if signalled:
        monkeypatch.setattr(drill, "integrity", lambda path: _raise(signal.SIGTERM))
    remove = shutil.rmtree

    def keeping(path: str, *args: object, **kwargs: object) -> None:
        if PREFIX not in str(path):
            remove(path)

    with monkeypatch.context() as patched:
        patched.setattr(shutil, "rmtree", keeping)
        assert _copy(ready, capsys) == (status, "", MAY_REMAIN)

    (leftover,) = temporary_root.iterdir()
    assert leftover.name.startswith(PREFIX)
    shutil.rmtree(leftover)


@pytest.mark.parametrize(
    ("signum", "module", "name", "line"),
    [
        (signal.SIGHUP, drill, "integrity", "while copying the database."),
        (signal.SIGINT, drill, "integrity", "while copying the database."),
        (signal.SIGTERM, drill, "integrity", "while copying the database."),
        (signal.SIGTERM, drill, "sqlite_path", "while finding the database."),
        (signal.SIGTERM, BackupRepository, "list_heads", WAITING),
        (signal.SIGTERM, drill, "row_counts", "while counting the rows of the copy."),
        (signal.SIGTERM, backup_copy, "seal", "while encrypting the copy."),
        (signal.SIGTERM, BackupRepository, "push", "while pushing the copy; it may have arrived."),
        (signal.SIGTERM, BackupRepository, "delete", DELETING),
    ],
    ids=["SIGHUP", "SIGINT", "SIGTERM", "find", "wait", "count", "seal", "push", "delete"],
)
@pytest.mark.usefixtures("own_handlers")
def test_a_signal_removes_the_directory_and_names_its_step(
    signum: signal.Signals,
    module: object,
    name: str,
    line: str,
    ready: daily_copy.Inputs,
    remote: Path,
    capsys: pytest.CaptureFixture[str],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(module, name, lambda *args: _raise(signum))

    assert _copy(ready, capsys) == (128 + signum, "", f"{CUT}{line}\n")
    # Only the deletion comes after the push: there the new copy stays.
    assert _branches(remote) == ([_name()] if name == "delete" else [])


@pytest.mark.usefixtures("own_handlers")
def test_a_signal_just_after_the_directory_is_made_leaves_no_directory(
    ready: daily_copy.Inputs, capsys: pytest.CaptureFixture[str], monkeypatch: pytest.MonkeyPatch
) -> None:
    make = tempfile.mkdtemp

    def then_interrupted(
        suffix: str | None = None, prefix: str | None = None, dir: str | None = None
    ) -> str:
        made = make(suffix, prefix, dir)
        if prefix == PREFIX:
            signal.raise_signal(signal.SIGTERM)
        return made

    monkeypatch.setattr(tempfile, "mkdtemp", then_interrupted)

    assert _copy(ready, capsys) == (143, "", CUT_COPYING)


@pytest.mark.parametrize("swallowed", [False, True], ids=["raised", "swallowed"])
@pytest.mark.usefixtures("own_handlers")
def test_a_signal_during_the_removal_leaves_no_directory_and_no_success_line(
    swallowed: bool,
    ready: daily_copy.Inputs,
    capsys: pytest.CaptureFixture[str],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    remove = shutil.rmtree
    removals: list[str] = []

    def interrupted_once(path: str, *args: object, **kwargs: object) -> None:
        if PREFIX in str(path):
            removals.append(path)
            if len(removals) == 1:
                if swallowed:
                    _SignalsWhenDropped()
                else:
                    signal.raise_signal(signal.SIGTERM)
        remove(path, ignore_errors=True)

    monkeypatch.setattr(shutil, "rmtree", interrupted_once)

    assert _copy(ready, capsys) == (143, "", CUT_FINISHING)


@pytest.mark.usefixtures("own_handlers")
def test_a_signal_swallowed_before_the_push_pushes_nothing(
    ready: daily_copy.Inputs,
    remote: Path,
    capsys: pytest.CaptureFixture[str],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    _around_seal(monkeypatch, lambda sealed: _SignalsWhenDropped())
    line = f"{CUT}while encrypting the copy.\n"

    assert _copy(ready, capsys) == (143, "", line)
    assert _refs(remote) == ""


@pytest.mark.usefixtures("key")
def test_sigterm_to_a_run_waiting_for_the_database_leaves_nothing(
    remote: Path, database: Path, tmp_path: Path
) -> None:
    root = tmp_path / "child temporary"
    root.mkdir()
    script = _script(remote, [], url=f"sqlite:///{database}")
    with closing(sqlite3.connect(database)) as holder:
        holder.execute("BEGIN EXCLUSIVE")
        with subprocess.Popen(
            [sys.executable, "-c", script],
            cwd=ROOT,
            env={**os.environ, "TMPDIR": str(root)},
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            text=True,
        ) as child:
            give_up = time.monotonic() + 30
            while not list(root.glob(f"{PREFIX}*")):
                assert child.poll() is None and time.monotonic() < give_up
                time.sleep(0.01)
            child.send_signal(signal.SIGTERM)
            out, err = child.communicate(timeout=30)

    assert (child.returncode, out, err) == (143, "", CUT_COPYING)
    assert list(root.iterdir()) == []


@pytest.mark.usefixtures("home", "temporary_root")
def test_by_default_a_run_finds_its_files_from_the_repository_root(
    database: Path,
    tmp_path: Path,
    capsys: pytest.CaptureFixture[str],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    asked: list[object] = []

    def url(environment: Mapping[str, str], dotenv_path: Path) -> str:
        asked.extend([environment is os.environ, dotenv_path])
        return "sqlite:///unused"

    def found(database_url: str, base_dir: Path) -> Path:
        asked.append(base_dir)
        return database

    def sealing(
        copy: Path, counts: Mapping[str, int], destination: Path, recipient_file: Path
    ) -> None:
        asked.append(recipient_file)
        raise backup_copy.SealingFailed

    monkeypatch.chdir(tmp_path)
    monkeypatch.setattr(drill, "resolve_live_database_url", url)
    monkeypatch.setattr(drill, "sqlite_path", found)
    monkeypatch.setattr(BackupRepository, "list_heads", lambda repository: "")
    monkeypatch.setattr(backup_copy, "seal", sealing)
    monkeypatch.setattr(BackupRepository, "push", lambda *args: pytest.fail("a push was attempted"))

    status = daily_copy.main([])

    line = f"{FAILED}the copy could not be encrypted.\n"
    assert (status, *capsys.readouterr()) == (1, "", line)
    assert asked == [True, ROOT / ".env", ROOT, ROOT / "deploy" / "age-recipient.txt"]


@pytest.mark.parametrize(
    "stored", [b"thumbnailphoto", b"a damaged photo"], ids=["sound", "damaged"]
)
def test_a_damaged_product_photo_does_not_change_what_a_run_does(
    stored: bytes,
    ready: daily_copy.Inputs,
    remote: Path,
    database: Path,
    capsys: pytest.CaptureFixture[str],
) -> None:
    checksum = sha256(stored).hexdigest()
    with closing(sqlite3.connect(database)) as connection:
        connection.execute("CREATE TABLE product_photo (thumbnail BLOB, photo BLOB, checksum TEXT)")
        connection.execute(
            "INSERT INTO product_photo VALUES (?, ?, ?)", (b"thumbnail", b"photo", checksum)
        )
        connection.commit()
    assert drill.photos_match(database) is (stored == b"thumbnailphoto")

    assert _copy(ready, capsys) == (0, f"daily copy pushed: {_name()}, of {database}\n", "")

    assert _branches(remote) == [_name()]

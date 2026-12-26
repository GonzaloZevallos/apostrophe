"""`scripts.daily_copy.main`: whether the newest copy in the backups repository is recent
enough. Every remote is a bare repository under `tmp_path`, and every clock is fixed. A run
with the default `Inputs` always has `list_heads` replaced, so none reaches the private
repository.
"""

from __future__ import annotations

import signal
import subprocess
import sys
import time
from collections.abc import Callable, Iterator
from datetime import UTC, datetime, timedelta
from pathlib import Path
from types import FrameType
from typing import NoReturn

import pytest

from scripts import daily_copy
from scripts.backup_repository import REMOTE_URL, BackupRepository, Unreachable
from scripts.newest_backup import NewestAsOf, copy_name, newest_as_of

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
) -> daily_copy.Inputs:
    return daily_copy.Inputs(str(remote), remote.parent / "no key", clock, deadline, pause)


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


def _fresh_interpreter(
    remote: Path, *, redirect: str = "", after: str = ""
) -> subprocess.CompletedProcess[str]:
    """A whole check of `remote` in an interpreter of its own, then `after`."""
    script = (
        "import sys\n"
        "from datetime import datetime\n"
        "from pathlib import Path\n"
        "from scripts.daily_copy import Inputs, main\n"
        f"now = datetime.fromisoformat({NOW.isoformat()!r})\n"
        f"inputs = Inputs({str(remote)!r}, Path('no key'), lambda: now, 0.0, 0.0)\n"
        "status = main(['--check'], inputs=inputs)\n"
        f"{after}"
        "raise SystemExit(status)\n"
    )
    return subprocess.run(
        ["sh", "-c", f'exec "$@" {redirect}', "sh", sys.executable, "-c", script],
        cwd=ROOT,
        capture_output=True,
        text=True,
        check=False,
    )


def test_a_passing_check_never_loads_the_encryption_library(remote: Path) -> None:
    _store(remote, NOW - HOUR)

    run = _fresh_interpreter(remote, after="print('loaded:', 'pyrage' in sys.modules)\n")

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

    run = _fresh_interpreter(remote, redirect=redirect)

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

    def __init__(self, on_sleep: Callable[[], object] = lambda: None) -> None:
        self.now = 1000.0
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

USAGE = "usage: python -m scripts.daily_copy [-h] --check\n"
WRONG_ARGUMENTS = USAGE + "error: wrong arguments; nothing was done.\n"


def _no_attempt(monkeypatch: pytest.MonkeyPatch) -> None:
    def listed(repository: BackupRepository) -> str:
        pytest.fail("the repository was asked for")

    monkeypatch.setattr(BackupRepository, "list_heads", listed)


@pytest.mark.parametrize(
    "argv",
    [[], ["typed"], ["--check", "typed"], ["--check=typed"], ["--chec"], ["--typed", "--check"]],
    ids=["none", "a word", "one too many", "a value", "abbreviated", "an unknown option"],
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

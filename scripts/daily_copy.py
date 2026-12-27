"""The Operator's command on the daily backup copies (`docs/product/daily-copy.md`). With no
argument it makes a Sealed copy of the live SQLite database, pushes it to the private
backups repository, then deletes the expired copies there and says in one line on stdout
what was pushed. `--check` says whether the newest copy there is recent enough, in one pass
line, and deletes nothing. A failure is one fixed line on stderr. Both wait up to ten
minutes for what they can retry; the deletion is not retried and is outside that wait. An
interruption (SIGINT, SIGHUP or SIGTERM) removes the unencrypted files, names the step it
cut and ends with an exit status of 128 plus the signal.
"""

from __future__ import annotations

import argparse
import os
import shutil
import signal
import sys
import tempfile
import time
from collections.abc import Callable, Mapping
from contextlib import suppress
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from pathlib import Path
from types import FrameType
from typing import NoReturn, TextIO

from scripts import backup_copy, backup_repository, drill
from scripts.backup_repository import BackupRepository, OperationFailed, TooLarge, Unreachable
from scripts.newest_backup import MalformedListing, copy_name, expired, newest_as_of

GIT_TIMEOUT_SECONDS = 30
EXPIRY_TIMEOUT_SECONDS = 60  # for each git call of the deletion step, whatever the deadline
WAIT_SECONDS = 600  # no new attempt starts after this
PAUSE_SECONDS = 5.0
MAX_AGE = timedelta(hours=26)
TOO_OLD_LINE = "check failed: the newest copy is more than 26 hours old."
NO_COPY_LINE = "check failed: there is no copy dated up to now."
NOT_REACHED_LINE = "check failed: the backups repository could not be reached."
NOT_WRITTEN_LINE = "check failed: the result could not be written."
COULD_NOT_RUN_LINE = "check could not run on this machine: this says nothing about the copies."
INTERRUPTED_LINE = "check interrupted: this run gives no verdict on the copies."
TOO_LARGE_LINE = "daily copy failed: the encrypted copy is over the size limit and was not pushed."
TEMPORARY_PREFIX = "apostrophe-daily-copy-"
MAY_REMAIN_LINE = (
    "unencrypted data may remain: the temporary directory could not be removed. "
    f"Delete the {TEMPORARY_PREFIX}* directory by hand."
)
# A closed terminal, Ctrl+C and a plain `kill`.
SIGNALS = (signal.SIGHUP, signal.SIGINT, signal.SIGTERM)
# Where `.env` and a relative database path are, whatever directory the caller is in.
_ROOT = Path(__file__).resolve().parents[1]


@dataclass(frozen=True)
class _Step:
    """What `main` says when this step fails or is interrupted."""

    failure_line: str
    interruption_line: str


def _of_a_run(failure: str, interruption: str) -> _Step:
    return _Step(f"daily copy failed: {failure}", f"daily copy interrupted {interruption}")


_CHECK = _Step(COULD_NOT_RUN_LINE, INTERRUPTED_LINE)
_FIND = _of_a_run(
    "the database could not be found or cannot be used.", "while finding the database."
)
_WAIT = _of_a_run(
    "the backups repository could not be reached.", "while waiting for the backups repository."
)
_TAKE = _of_a_run(
    "the database could not be copied, or its copy is damaged.", "while copying the database."
)
_COUNT = _of_a_run(
    "the rows of the copy could not be counted.", "while counting the rows of the copy."
)
_SEAL = _of_a_run("the copy could not be encrypted.", "while encrypting the copy.")
_PUSH = _of_a_run(
    "the push was not confirmed; the copy may have arrived.",
    "while pushing the copy; it may have arrived.",
)
_DELETE = _of_a_run(
    "the new copy was pushed, but the deletion of expired copies was not confirmed.",
    "while deleting expired copies; the new copy was pushed.",
)
_FINISH = _of_a_run(
    "the copy was pushed, but the result could not be reported.",
    "while finishing; the copy was pushed.",
)


@dataclass(frozen=True)
class Inputs:
    remote: str
    key_path: Path
    clock: Callable[[], datetime]
    deadline: float  # an instant of `time.monotonic()`
    pause: float  # seconds between two attempts
    recipient_file: Path
    dotenv_path: Path
    environment: Mapping[str, str]
    base_dir: Path  # what a relative database path starts from


class _Interrupted(BaseException):
    """What a caught signal raises. It is no `Exception`, so nothing that answers an
    ordinary failure can take it for one."""


class _DamagedCopy(Exception):
    """The finished copy does not pass its integrity check."""


def _ignore_signals() -> None:
    for signum in SIGNALS:
        signal.signal(signum, signal.SIG_IGN)


@dataclass
class _Run:
    """What one `main` call must still know when an interruption leaves nothing returned."""

    step: _Step
    signal_number: int | None = None
    directory: str | None = None
    report_unflushed: bool = False

    def interrupt(self, signum: int, frame: FrameType | None) -> None:
        # The record comes first: raised inside a finalizer, the exception goes nowhere.
        if self.signal_number is None:
            self.signal_number = signum
        _ignore_signals()
        raise _Interrupted

    def stop_if_signalled(self) -> None:
        """Called before each step, so that none starts after a swallowed interruption."""
        if self.signal_number is not None:
            raise _Interrupted

    def enter(self, step: _Step) -> None:
        # Checked first: an interruption names the step it happened in, not the next one.
        self.stop_if_signalled()
        self.step = step


def _say_nothing(unraisable: object) -> None:
    """In place of `sys.unraisablehook`: of two signals at almost the same moment, CPython
    reports the second through it, as exception text."""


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


def _write_failure(text: str) -> None:
    """The one way to stderr. With that stream closed, `print` and `argparse` write on
    stdout instead; here what cannot be said is lost and the exit status stands."""
    try:
        sys.stderr.write(f"{text}\n")
        sys.stderr.flush()
    except Exception:
        _discard(sys.stderr)


def _retried[T](
    run: _Run, attempt: Callable[[], T], retried_on: type[Exception], inputs: Inputs
) -> T:
    """What `attempt` returns. It is tried at least once, and again while it raises
    `retried_on`, which is raised on when the next attempt would start after the deadline."""
    while True:
        run.stop_if_signalled()
        try:
            return attempt()
        except retried_on:
            run.stop_if_signalled()
            if time.monotonic() + inputs.pause > inputs.deadline:
                raise
        time.sleep(inputs.pause)


class _Parser(argparse.ArgumentParser):
    def error(self, message: str) -> NoReturn:
        # `message` repeats what was typed, a path perhaps: it is never written.
        _write_failure(f"{self.format_usage()}error: wrong arguments; nothing was done.")
        self.exit(2)


def _machine_clock() -> datetime:
    return datetime.now(UTC)


def _real_inputs() -> Inputs:
    return Inputs(
        remote=backup_repository.REMOTE_URL,
        key_path=Path.home() / ".config" / "apostrophe" / "backup_deploy_key",
        clock=_machine_clock,
        deadline=time.monotonic() + WAIT_SECONDS,
        pause=PAUSE_SECONDS,
        recipient_file=backup_copy.RECIPIENT_FILE,
        dotenv_path=_ROOT / ".env",
        environment=os.environ,
        base_dir=_ROOT,
    )


def _write_result(run: _Run, line: str) -> bool:
    """Whether the one line on stdout was written."""
    try:
        run.report_unflushed = True
        sys.stdout.write(f"{line}\n")
        sys.stdout.flush()
        run.report_unflushed = False
    except Exception:
        return False
    return True


def _check(run: _Run, inputs: Inputs) -> str | None:
    """The failure line, or `None` once the pass line is written."""
    repository = BackupRepository(inputs.remote, inputs.key_path, GIT_TIMEOUT_SECONDS)
    try:
        listing = _retried(run, repository.list_heads, Unreachable, inputs)
    except Unreachable:
        return NOT_REACHED_LINE
    run.stop_if_signalled()
    now = inputs.clock().replace(microsecond=0)
    run.stop_if_signalled()
    try:
        latest = newest_as_of(listing, now).latest
    except MalformedListing:
        return NOT_REACHED_LINE
    if latest is None:
        return NO_COPY_LINE
    if now - latest.created_at > MAX_AGE:
        return TOO_OLD_LINE
    taken = latest.created_at.isoformat()
    run.stop_if_signalled()
    written = _write_result(run, f"newest copy is recent enough: {latest.name}, taken {taken}")
    return None if written else NOT_WRITTEN_LINE


def _copy_and_push(
    run: _Run, inputs: Inputs, database: Path, directory: Path
) -> tuple[str, datetime]:
    """Takes, counts, seals and pushes the copy, every file of it inside `directory`.
    Returns the name it was pushed under and the time that name carries; any failure is
    raised."""
    copy = directory / backup_copy.DATABASE_MEMBER
    _retried(
        run,
        lambda: backup_copy.snapshot(database, copy, inputs.deadline),
        backup_copy.SourceBusy,
        inputs,
    )
    taken_at = inputs.clock().replace(microsecond=0)
    if drill.integrity(copy) != "ok":
        raise _DamagedCopy
    run.enter(_COUNT)
    counts = drill.row_counts(copy)
    run.enter(_SEAL)
    sealed = directory / copy_name(taken_at, str(os.getpid()))
    backup_copy.seal(copy, counts, sealed, inputs.recipient_file)
    run.enter(_PUSH)

    def push() -> None:
        timeout = max(inputs.deadline - time.monotonic(), GIT_TIMEOUT_SECONDS)
        BackupRepository(inputs.remote, inputs.key_path, timeout).push(sealed)

    _retried(run, push, OperationFailed, inputs)
    return sealed.name, taken_at


def _delete_expired(run: _Run, inputs: Inputs, taken_at: datetime) -> None:
    """Deletes the copies that are expired as of `taken_at`, with one attempt at each
    operation; any failure is raised."""
    run.enter(_DELETE)
    repository = BackupRepository(inputs.remote, inputs.key_path, EXPIRY_TIMEOUT_SECONDS)
    names = expired(repository.list_heads(), taken_at)
    run.stop_if_signalled()  # one swallowed since the step began deletes nothing
    repository.delete(names)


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


def _push_from_own_directory(run: _Run, inputs: Inputs, database: Path) -> str:
    """`_copy_and_push` and then `_delete_expired`, with a directory of their own, removed
    before this returns or raises. Returns the name pushed. An interruption can cut one
    removal short, so there are two, as in `scripts/drill.py`."""
    try:
        try:
            # Read first, changing nothing: the call that blocks runs pending handlers, and
            # one that raises there takes the previous mask with it.
            unblocked = signal.pthread_sigmask(signal.SIG_BLOCK, ())
            try:
                # No signal may fall between a directory that exists and its recorded name.
                signal.pthread_sigmask(signal.SIG_BLOCK, SIGNALS)
                # `dir` is named: a bare call silently falls back to another directory when
                # `TMPDIR` is unusable, and unencrypted data would land where nobody looks.
                directory = tempfile.mkdtemp(
                    prefix=TEMPORARY_PREFIX, dir=os.environ.get("TMPDIR") or None
                )
                run.directory = directory
            finally:
                signal.pthread_sigmask(signal.SIG_SETMASK, unblocked)
            name, taken_at = _copy_and_push(run, inputs, database, Path(directory))
            _delete_expired(run, inputs, taken_at)
            run.enter(_FINISH)
        finally:
            _remove(run.directory)
    finally:
        _remove(run.directory)
    return name


def _make_copy(run: _Run, inputs: Inputs) -> str | None:
    """A whole run: the failure line, or `None` once the success line is written. A failure
    with no line of its own is raised, and `main` answers it with the current step's."""
    url = drill.resolve_live_database_url(inputs.environment, inputs.dotenv_path)
    database = drill.sqlite_path(url, inputs.base_dir)
    if database is None or not database.is_file():
        return run.step.failure_line
    with suppress(backup_copy.SourceBusy):  # the copy waits for it
        backup_copy.check_source(database)
    run.enter(_WAIT)
    repository = BackupRepository(inputs.remote, inputs.key_path, GIT_TIMEOUT_SECONDS)
    _retried(run, repository.list_heads, Unreachable, inputs)
    run.enter(_TAKE)
    try:
        name = _push_from_own_directory(run, inputs, database)
    except TooLarge:
        return TOO_LARGE_LINE
    if run.directory is not None and not _is_gone(run.directory):
        return MAY_REMAIN_LINE
    run.stop_if_signalled()
    written = _write_result(run, f"daily copy pushed: {name}, of {database}")
    return None if written else run.step.failure_line


def main(argv: list[str], *, inputs: Inputs | None = None) -> int:
    parser = _Parser(
        prog="python -m scripts.daily_copy",
        allow_abbrev=False,
        description=(
            "Make a Sealed copy of the database, push it to the backups repository and "
            "delete the expired copies there, or, with --check, say whether the newest "
            "copy there is recent enough."
        ),
    )
    parser.add_argument(
        "--check",
        action="store_true",
        help="only check that the newest copy is at most 26 hours old",
    )
    check = parser.parse_args(argv).check

    run = _Run(step=_CHECK if check else _FIND)
    previous = {signum: signal.getsignal(signum) for signum in SIGNALS}
    previous_hook = sys.unraisablehook
    # The line of a path that assigns no other: none can pass by saying nothing.
    line: str | None = run.step.failure_line
    try:
        try:
            sys.unraisablehook = _say_nothing
            for signum in SIGNALS:
                signal.signal(signum, run.interrupt)
            work = _check if check else _make_copy
            # Built here, so that what fails in it is answered like any other failure.
            line = work(run, inputs if inputs is not None else _real_inputs())
        except Exception:
            line = run.step.failure_line
        _ignore_signals()
    except _Interrupted:
        pass

    try:
        if run.report_unflushed:
            _discard(sys.stdout)
        if run.directory is not None and not _is_gone(run.directory):
            line = MAY_REMAIN_LINE
        # The record is asked: an interruption a finalizer swallowed reaches only it.
        elif run.signal_number is not None:
            line = run.step.interruption_line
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

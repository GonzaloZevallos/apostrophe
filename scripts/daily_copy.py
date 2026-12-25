"""The Operator's command on the daily backup copies. `--check` says whether the newest copy
in the private backups repository is recent enough (`docs/product/daily-copy.md`): one pass
line on stdout, or one fixed line on stderr. It waits up to ten minutes for the repository.
An interruption (SIGINT, SIGHUP or SIGTERM) ends the run with no verdict and an exit status
of 128 plus the signal.
"""

from __future__ import annotations

import argparse
import os
import signal
import sys
import time
from collections.abc import Callable
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from pathlib import Path
from types import FrameType
from typing import NoReturn, TextIO

from scripts import backup_repository
from scripts.backup_repository import BackupRepository, Unreachable
from scripts.newest_backup import MalformedListing, newest_as_of

GIT_TIMEOUT_SECONDS = 30
WAIT_SECONDS = 600  # no new attempt starts after this
PAUSE_SECONDS = 5.0
MAX_AGE = timedelta(hours=26)
TOO_OLD_LINE = "check failed: the newest copy is more than 26 hours old."
NO_COPY_LINE = "check failed: there is no copy dated up to now."
NOT_REACHED_LINE = "check failed: the backups repository could not be reached."
NOT_WRITTEN_LINE = "check failed: the result could not be written."
COULD_NOT_RUN_LINE = "check could not run on this machine: this says nothing about the copies."
INTERRUPTED_LINE = "check interrupted: this run gives no verdict on the copies."
# A closed terminal, Ctrl+C and a plain `kill`.
SIGNALS = (signal.SIGHUP, signal.SIGINT, signal.SIGTERM)


@dataclass(frozen=True)
class Inputs:
    remote: str
    key_path: Path
    clock: Callable[[], datetime]
    deadline: float  # an instant of `time.monotonic()`
    pause: float  # seconds between two attempts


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


def _wait_for_listing(
    run: _Run, repository: BackupRepository, deadline: float, pause: float
) -> str | None:
    """The listing, asked for at least once, or `None` when the next attempt would start
    after `deadline`."""
    while True:
        run.stop_if_signalled()
        try:
            return repository.list_heads()
        except Unreachable:
            run.stop_if_signalled()
            if time.monotonic() + pause > deadline:
                return None
        time.sleep(pause)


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
    )


def _check(run: _Run, inputs: Inputs) -> str | None:
    """The failure line, or `None` once the pass line is written."""
    repository = BackupRepository(inputs.remote, inputs.key_path, GIT_TIMEOUT_SECONDS)
    listing = _wait_for_listing(run, repository, inputs.deadline, inputs.pause)
    if listing is None:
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
    try:
        run.report_unflushed = True
        sys.stdout.write(f"newest copy is recent enough: {latest.name}, taken {taken}\n")
        sys.stdout.flush()
        run.report_unflushed = False
    except Exception:
        return NOT_WRITTEN_LINE
    return None


def main(argv: list[str], *, inputs: Inputs | None = None) -> int:
    parser = _Parser(
        prog="python -m scripts.daily_copy",
        allow_abbrev=False,
        description="Say whether the newest backup copy is recent enough.",
    )
    parser.add_argument(
        "--check",
        action="store_true",
        required=True,
        help="check that the newest copy is at most 26 hours old",
    )
    parser.parse_args(argv)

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
            # Built here, so that what fails in it is answered like any other failure.
            line = _check(run, inputs if inputs is not None else _real_inputs())
        except Exception:
            line = COULD_NOT_RUN_LINE
        _ignore_signals()
    except _Interrupted:
        pass

    try:
        if run.report_unflushed:
            _discard(sys.stdout)
        # The record is asked: an interruption a finalizer swallowed reaches only it.
        if run.signal_number is not None:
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

"""Scans commits for leaked keys and asks the judge."""

from __future__ import annotations

import sys
from collections.abc import Sequence
from dataclasses import dataclass
from datetime import UTC, date, datetime
from pathlib import Path

from scripts.security.exceptions import ExceptionsError, Tool, load_committed_exceptions
from scripts.security.judge import Mode, Scope, Verdict, judge
from scripts.security.leaks import find_leaks
from scripts.security.process import Runner, ToolFailureError, run

_ROOT = Path(__file__).resolve().parents[2]
_USAGE = "usage: python -m scripts.security.scan <change|full> <tools dir> [<event> <ref>]"


@dataclass(frozen=True)
class ScanResult:
    verdict: Verdict
    log_range: str
    commits: int
    merges: int


def _git(root: Path, runner: Runner, step: str, *arguments: str) -> str:
    """What git printed. A git command that failed is a tool failure, never an empty answer."""
    result = runner(["git", *arguments], root)
    if result.exit_code != 0:
        raise ToolFailureError("git", step, result.exit_code)
    return result.stdout


def scan(
    root: Path, tools_dir: Path, mode: Mode, base: str | None, today: date, runner: Runner
) -> ScanResult:
    head_entries = load_committed_exceptions(root)
    log_range = "HEAD"
    commits = int(_git(root, runner, "could not count the commits", "rev-list", "--count", log_range))
    merges = int(
        _git(root, runner, "could not count the merges", "rev-list", "--count", "--merges", log_range)
    )
    verdict = judge(
        mode=mode,
        today=today,
        head=find_leaks(root, tools_dir, log_range, runner),
        base=(),
        head_entries=head_entries,
        base_entries=(),
        renames={},
        scopes={Tool.GITLEAKS: Scope.WHOLE},
    )
    return ScanResult(verdict, log_range, commits, merges)


def main(
    argv: Sequence[str],
    *,
    root: Path = _ROOT,
    runner: Runner = run,
    today: date | None = None,
) -> int:
    """0 passed, 1 the judge failed it, 2 bad usage or the scan could not be done."""
    if len(argv) not in (2, 4) or argv[0] not in tuple(Mode):
        print(_USAGE)
        return 2
    # Everything that can raise is inside: a crash must never look like exit 1.
    try:
        mode = Mode(argv[0])
        today = today or datetime.now(UTC).date()
        result = scan(root, Path(argv[1]), mode, None, today, runner)
        for line in result.verdict.lines:
            print(line)
        print(f"range: {result.log_range}")
        print(f"commits in range: {result.commits}")
        print(f"merges in range whose own changes are not seen: {result.merges}")
    except (ToolFailureError, ExceptionsError) as error:
        print(f"the scan could not be done: {error}")
        return 2
    except Exception as error:
        # Only the type: the message could quote a child or a file.
        print(f"the scan could not be done: {type(error).__name__}")
        return 2
    return 0 if result.verdict.passed else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))

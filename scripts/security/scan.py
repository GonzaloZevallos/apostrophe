"""Scans commits for leaked keys and asks the judge.

    python -m scripts.security.scan <change|full> <tools dir> [<event> <ref>]

`change` scans the commits since the base of the event, `full` the whole history of HEAD. The
tools directory is where `install.sh` put gitleaks. Without event and ref, a `change` run is a
local one and its base is where the branch left `origin/master`. It exits 0 when the scan passed,
1 when the judge failed it, and 2 for bad usage or a scan that could not be done.

Every run starts with the self-check of `samples.py`: it proves that a planted key is caught
before anything runs on the root. A self-check that does not pass is a scan that could not be done.

Limits:
- A merge commit's own changes are not seen.
- The head's exceptions are read from the working tree, while the scan reads commits.
- `full` fails as unused a valid entry of a tool that is not connected yet."""

from __future__ import annotations

import sys
from collections import Counter
from collections.abc import Callable, Sequence
from dataclasses import dataclass
from datetime import UTC, date, datetime
from pathlib import Path

from scripts.ci_changes import MASTER_REF, PR_BASE, base_argv, merge_base_from_git
from scripts.security.exceptions import (
    ExceptionEntry,
    ExceptionsError,
    Tool,
    load_committed_exceptions,
    load_exceptions,
)
from scripts.security.judge import Mode, Scope, Verdict, judge
from scripts.security.leaks import find_leaks
from scripts.security.process import Runner, ToolFailureError, run
from scripts.security.samples import Core, self_check

_ROOT = Path(__file__).resolve().parents[2]
_FILE_NAME = "security-exceptions.toml"
# A change to what scans, installs the scanner or picks the base is not trusted to narrow itself.
_SCAN_DIRECTORY = "scripts/security/"
_SCAN_FILES = frozenset({"scripts/docs/ci-fetch.sh", "scripts/ci_changes.py"})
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


def _base_entries(root: Path, runner: Runner, base: str) -> tuple[ExceptionEntry, ...]:
    """The entries of the exceptions file at `base`; none when that commit has no such file."""
    listed = _git(
        root,
        runner,
        "could not list the exceptions file at the base",
        *("ls-tree", "-z", base, "--", _FILE_NAME),
    )
    if not listed:
        return ()
    # Not `git show`, which can pass the file through a textconv filter.
    text = _git(
        root,
        runner,
        "could not read the exceptions file at the base",
        *("cat-file", "blob", f"{base}:{_FILE_NAME}"),
    )
    # The runner replaces what is not UTF-8 instead of failing.
    if "\ufffd" in text:
        raise ExceptionsError(["the file at the base is not UTF-8 text"])
    return load_exceptions(text)


def _renames(root: Path, runner: Runner, base: str) -> dict[str, str]:
    """Old path to new path, for the files renamed between `base` and HEAD."""
    listed = _git(
        root,
        runner,
        "could not list the renames",
        *("diff", "-M", "--diff-filter=R", "--name-status", "-z", base, "HEAD"),
    )
    # Three fields for each: the status, the old path and the new one.
    fields = listed.split("\0")[:-1]
    return dict(zip(fields[1::3], fields[2::3], strict=True))


def _changed_paths(root: Path, runner: Runner, base: str) -> list[str]:
    """Every path that differs between `base` and HEAD, a moved file under both names."""
    listed = _git(
        root,
        runner,
        "could not list the changed paths",
        *("diff", "--name-only", "--no-renames", "-z", base, "HEAD"),
    )
    return listed.split("\0")[:-1]


def _gitleaks(entries: Sequence[ExceptionEntry]) -> Counter[ExceptionEntry]:
    return Counter(entry for entry in entries if entry.tool is Tool.GITLEAKS)


def _resolve_base(root: Path, runner: Runner, event: str | None, ref: str | None) -> str | None:
    """The commit a `change` run scans from, or None when it cannot be told."""
    if event is None or ref is None:
        # A local run: where this branch left master.
        command = base_argv("workflow_dispatch", MASTER_REF)
    elif event == "pull_request" or (event == "push" and ref == MASTER_REF):
        command = ["git", "rev-parse", "--verify", PR_BASE]
    else:
        command = base_argv(event, ref)
    if command is None:
        return None
    result = runner(command, root)
    return merge_base_from_git(result.exit_code, result.stdout)


def scan(
    root: Path, tools_dir: Path, mode: Mode, base: str | None, today: date, runner: Runner
) -> ScanResult:
    """Scans the repository at `root` and returns the judge's verdict. Prints nothing and raises
    when the scan cannot be done. `base` is a full commit id, or None when there is none.

    The self-check runs this too: `samples.py` imports nothing from this module and receives a
    closure over this function that returns `.verdict`."""
    shallow = _git(
        root,
        runner,
        "could not tell whether the repository is shallow",
        *("rev-parse", "--is-shallow-repository"),
    )
    if shallow.splitlines() != ["false"]:
        raise ToolFailureError("git", "the repository is shallow, or would not say")

    head_entries = load_committed_exceptions(root)
    base_entries: tuple[ExceptionEntry, ...] = ()
    renames: dict[str, str] = {}
    scope = Scope.WHOLE
    if mode is Mode.CHANGE and base is not None:
        base_entries = _base_entries(root, runner, base)
        renames = _renames(root, runner, base)
        touched = any(
            path.startswith(_SCAN_DIRECTORY) or path in _SCAN_FILES
            for path in _changed_paths(root, runner, base)
        )
        if not touched and _gitleaks(head_entries) == _gitleaks(base_entries):
            scope = Scope.CHANGED

    log_range = f"{base}..HEAD" if scope is Scope.CHANGED else "HEAD"
    commits = _git(root, runner, "could not count the commits", "rev-list", "--count", log_range)
    merges = _git(
        root, runner, "could not count the merges", "rev-list", "--count", "--merges", log_range
    )
    verdict = judge(
        mode=mode,
        today=today,
        head=find_leaks(root, tools_dir, log_range, runner),
        # The range holds only the change's commits, so nothing in it was there before.
        base=(),
        head_entries=head_entries,
        base_entries=base_entries,
        renames=renames,
        scopes={Tool.GITLEAKS: scope},
    )
    return ScanResult(verdict, log_range, int(commits), int(merges))


def main(
    argv: Sequence[str],
    *,
    root: Path = _ROOT,
    runner: Runner = run,
    today: date | None = None,
    sample: Callable[[Core, Runner], None] = self_check,
) -> int:
    """0 passed, 1 the judge failed it, 2 bad usage or the scan could not be done."""
    if len(argv) not in (2, 4) or argv[0] not in tuple(Mode):
        print(_USAGE)
        return 2
    # Everything that can raise is inside: a crash must never look like exit 1.
    try:
        mode = Mode(argv[0])
        today = today or datetime.now(UTC).date()
        tools_dir = Path(argv[1])

        def core(sample_root: Path, sample_mode: Mode, since: str | None) -> Verdict:
            return scan(sample_root, tools_dir, sample_mode, since, today, runner).verdict

        sample(core, runner)
        event, ref = argv[2:] if len(argv) == 4 else (None, None)
        base = _resolve_base(root, runner, event, ref) if mode is Mode.CHANGE else None
        result = scan(root, tools_dir, mode, base, today, runner)
        for line in result.verdict.lines:
            print(line)
        if mode is Mode.CHANGE and base is None:
            print("the base was not resolved: the range is the whole history of HEAD")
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

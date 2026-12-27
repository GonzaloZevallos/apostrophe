"""Scans commits for leaked keys, source files for insecure code and dependencies for known
advisories, and asks the judge.

    python -m scripts.security.scan <change|full> <tools dir> [<event> <ref>]

`change` scans the commits since the base of the event, `full` the whole history of HEAD. The
tools directory is where `install.sh` put gitleaks, pip-audit, Semgrep and its rules. Without
event and ref, a `change` run is a local one and its base is where the branch left
`origin/master`. It exits 0 when the scan passed, 1 when the judge failed it, and 2 for bad usage
or a scan that could not be done.

Semgrep scans source files, which `static_analysis.py` chooses, and has its own scope:
- the whole scope at HEAD, and nothing at the base, in `full`, in a `change` run with no resolved
  base, and in one that touches the scan or changes `security-exceptions.toml` in any way;
- otherwise the changed paths, at HEAD and at the base, so that what was already at the base is
  forgiven.
The paths it did not read whole are printed.

The dependency audits cover npm, with the `npm` of the machine, and Python, with the machine's
`uv` and the installed `pip-audit`. They run in `full`, in a `change` run with no resolved base,
and in one that changes a dependency file, the scan itself or an audit exception. `change` then
audits HEAD and the base, so only what the change brings fails.

Every run starts with the self-checks of `samples.py`: they prove that a planted key and an
insecure line of code, and then, when the audits run, a vulnerable package, are caught before
anything of its kind runs on the root. A self-check that does not pass is a scan that could not
be done.

Limits:
- The head's exceptions are read from the working tree, while the scan reads commits."""

from __future__ import annotations

import sys
import tempfile
from collections import Counter
from collections.abc import Callable, Sequence
from dataclasses import dataclass, field
from datetime import UTC, date, datetime
from pathlib import Path

from scripts.ci_changes import MASTER_REF, PR_BASE, base_argv, merge_base_from_git
from scripts.security.dependencies import NPM_FILES, PYTHON_FILES, audit_commit
from scripts.security.exceptions import (
    ExceptionEntry,
    ExceptionsError,
    Tool,
    load_committed_exceptions,
    load_exceptions,
)
from scripts.security.judge import Finding, Mode, Scope, Verdict, judge
from scripts.security.leaks import find_leaks
from scripts.security.process import Runner, ToolFailureError, git_output, run
from scripts.security.samples import Core, audit_self_check, self_check
from scripts.security.static_analysis import scan_base, scan_head

_ROOT = Path(__file__).resolve().parents[2]
_FILE_NAME = "security-exceptions.toml"
# A change to what scans, installs the scanner or picks the base is not trusted to narrow itself.
_SCAN_DIRECTORY = "scripts/security/"
_SCAN_FILES = frozenset({"scripts/docs/ci-fetch.sh", "scripts/ci_changes.py"})
# A change to one of these can bring a dependency in.
_DEPENDENCY_FILES = frozenset({*NPM_FILES, *PYTHON_FILES})
_AUDIT_TOOLS = (Tool.NPM_AUDIT, Tool.PIP_AUDIT)
_USAGE = "usage: python -m scripts.security.scan <change|full> <tools dir> [<event> <ref>]"


@dataclass(frozen=True)
class ScanResult:
    verdict: Verdict
    log_range: str
    commits: int
    merges: int
    # The paths Semgrep did not read whole, at HEAD and at the base.
    not_fully_read: tuple[str, ...]
    not_read_at_base: tuple[str, ...]


def _base_entries(root: Path, runner: Runner, base: str) -> tuple[ExceptionEntry, ...]:
    """The entries of the exceptions file at `base`; none when that commit has no such file."""
    listed = git_output(
        root,
        runner,
        "could not list the exceptions file at the base",
        *("ls-tree", "-z", base, "--", _FILE_NAME),
    )
    if not listed:
        return ()
    # Not `git show`, which can pass the file through a textconv filter.
    text = git_output(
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
    listed = git_output(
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
    listed = git_output(
        root,
        runner,
        "could not list the changed paths",
        *("diff", "--name-only", "--no-renames", "-z", base, "HEAD"),
    )
    return listed.split("\0")[:-1]


def _belongs_to_the_scan(path: str) -> bool:
    return path.startswith(_SCAN_DIRECTORY) or path in _SCAN_FILES


def _entries_of(entries: Sequence[ExceptionEntry], *tools: Tool) -> Counter[ExceptionEntry]:
    """The whole entries of `tools`, by count."""
    return Counter(entry for entry in entries if entry.tool in tools)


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


@dataclass(frozen=True)
class _Narrowing:
    """What a run compares with the base, and how far each scanner goes. As built by default,
    nothing comes from the base and both scanners take the whole scope."""

    base_entries: tuple[ExceptionEntry, ...] = ()
    renames: dict[str, str] = field(default_factory=dict)
    gitleaks_scope: Scope = Scope.WHOLE
    # The paths Semgrep is narrowed to; None for the whole scope.
    semgrep_paths: set[str] | None = None


def _narrowing(
    root: Path,
    runner: Runner,
    mode: Mode,
    base: str | None,
    head_entries: Sequence[ExceptionEntry],
) -> _Narrowing:
    if mode is Mode.FULL or base is None:
        return _Narrowing()
    base_entries = _base_entries(root, runner, base)
    renames = _renames(root, runner, base)
    changed = set(_changed_paths(root, runner, base))
    if any(map(_belongs_to_the_scan, changed)):
        return _Narrowing(base_entries, renames)
    same_leak_entries = _entries_of(head_entries, Tool.GITLEAKS) == _entries_of(
        base_entries, Tool.GITLEAKS
    )
    return _Narrowing(
        base_entries,
        renames,
        Scope.CHANGED if same_leak_entries else Scope.WHOLE,
        # Any change to the exceptions file, not only to Semgrep's entries, widens Semgrep.
        None if _FILE_NAME in changed else changed,
    )


def _needs_audits(root: Path, runner: Runner, mode: Mode, base: str | None) -> bool:
    """Whether the dependency audits run."""
    if mode is Mode.FULL or base is None:
        return True
    if any(
        path in _DEPENDENCY_FILES or _belongs_to_the_scan(path)
        for path in _changed_paths(root, runner, base)
    ):
        return True
    head_entries = load_committed_exceptions(root)
    base_entries = _base_entries(root, runner, base)
    return _entries_of(head_entries, *_AUDIT_TOOLS) != _entries_of(base_entries, *_AUDIT_TOOLS)


def scan(
    root: Path,
    tools_dir: Path,
    mode: Mode,
    base: str | None,
    today: date,
    runner: Runner,
    *,
    audits: bool,
) -> ScanResult:
    """Scans the repository at `root` and returns the judge's verdict. Prints nothing and raises
    when the scan cannot be done. `base` is a full commit id, or None when there is none.

    The self-check runs this too: `samples.py` imports nothing from this module and receives a
    closure over this function that returns `.verdict`."""
    shallow = git_output(
        root,
        runner,
        "could not tell whether the repository is shallow",
        *("rev-parse", "--is-shallow-repository"),
    )
    if shallow.splitlines() != ["false"]:
        raise ToolFailureError("git", "the repository is shallow, or would not say")

    head_entries = load_committed_exceptions(root)
    narrowing = _narrowing(root, runner, mode, base, head_entries)
    narrowed = narrowing.semgrep_paths

    log_range = f"{base}..HEAD" if narrowing.gitleaks_scope is Scope.CHANGED else "HEAD"
    commits = git_output(
        root, runner, "could not count the commits", "rev-list", "--count", log_range
    )
    merges = git_output(
        root, runner, "could not count the merges", "rev-list", "--count", "--merges", log_range
    )
    head = find_leaks(root, tools_dir, log_range, runner)
    analysed_head = scan_head(root, tools_dir, "HEAD", runner, narrowed)
    head += analysed_head.findings
    # None for the leaks: the range holds only the change's commits, so nothing in it was there
    # before.
    base_findings: tuple[Finding, ...] = ()
    semgrep_scope = Scope.WHOLE
    not_read_at_base: tuple[str, ...] = ()
    if base is not None and narrowed is not None:
        analysed_base = scan_base(root, tools_dir, base, runner, narrowed)
        base_findings = analysed_base.findings
        not_read_at_base = analysed_base.not_fully_read
        semgrep_scope = Scope.CHANGED
    scopes = {Tool.GITLEAKS: narrowing.gitleaks_scope, Tool.SEMGREP: semgrep_scope}
    if audits:
        # One cache for both commits, so that an unchanged package is asked about once.
        with tempfile.TemporaryDirectory(prefix="pip-audit-cache-") as directory:
            cache = Path(directory)
            head += audit_commit(root, "HEAD", tools_dir, cache, runner, at_base=False)
            if mode is Mode.CHANGE and base is not None:
                base_findings += audit_commit(root, base, tools_dir, cache, runner, at_base=True)
        scopes |= dict.fromkeys(_AUDIT_TOOLS, Scope.CHANGED)
    verdict = judge(
        mode=mode,
        today=today,
        head=head,
        base=base_findings,
        head_entries=head_entries,
        base_entries=narrowing.base_entries,
        renames=narrowing.renames,
        scopes=scopes,
    )
    return ScanResult(
        verdict,
        log_range,
        int(commits),
        int(merges),
        analysed_head.not_fully_read,
        not_read_at_base,
    )


def main(
    argv: Sequence[str],
    *,
    root: Path = _ROOT,
    runner: Runner = run,
    today: date | None = None,
    sample: Callable[[Core, Runner, date], None] = self_check,
    audit_sample: Callable[[Path, Runner, date], None] = audit_self_check,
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
            found = scan(sample_root, tools_dir, sample_mode, since, today, runner, audits=False)
            return found.verdict

        sample(core, runner, today)
        event, ref = argv[2:] if len(argv) == 4 else (None, None)
        base = _resolve_base(root, runner, event, ref) if mode is Mode.CHANGE else None
        audits = _needs_audits(root, runner, mode, base)
        if audits:
            audit_sample(tools_dir, runner, today)
        result = scan(root, tools_dir, mode, base, today, runner, audits=audits)
        for line in result.verdict.lines:
            print(line)
        for path in result.not_fully_read:
            print(f"not fully read: {path}")
        for path in result.not_read_at_base:
            print(f"not read at base: {path}")
        if mode is Mode.CHANGE and base is None:
            print("the base was not resolved: the range is the whole history of HEAD")
        print(f"range: {result.log_range}")
        print(f"commits in range: {result.commits}")
        print(f"merges in range, resolutions scanned: {result.merges}")
        audited = "ran" if audits else "did not run"
        if mode is Mode.CHANGE and base is None:
            audited += "; with no base, every audit finding counts as new"
        print(f"dependency audits (npm and Python): {audited}")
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

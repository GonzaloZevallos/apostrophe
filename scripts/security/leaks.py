"""Runs the pinned gitleaks over a range of commits and returns what it found, for the judge.

The range is `HEAD` or `<40 lowercase hex>..HEAD`; nothing else is accepted.

Two `gitleaks git` runs share the range. The first reads the commits that are not merges. A merge
is read for what it holds that git's automatic merge does not (`--remerge-diff`): gitleaks does not
read that output itself, so those lines are written to a temporary tree, `<merge id>/<path>`, each
at its line number, and the second run reads that tree, committed to a throwaway repository. Not
`gitleaks dir`: it passes over some files and can lose a key in a long one, without saying so.

What the scan does not see or does not control:
- Settings in the repository's own `.git/config`, other than those the log options override,
  still apply.
- A shallow clone scans only the history it has, without saying so.
- The built-in rules skip paths, among them images, fonts, office and `.pdf`, `.bin`, `.exe` and
  `.dll` files, `go.mod` and `go.sum`, the npm, pnpm, yarn, Poetry and Pipenv lock files,
  `node_modules/`, known `vendor/` folders, virtualenv libraries, minified jQuery, Bootstrap
  and the like, and any file whose name holds `gitleaks.toml`."""

from __future__ import annotations

import json
import os
import re
import tempfile
from collections.abc import Callable, Mapping
from pathlib import Path

from scripts.security.exceptions import FingerprintLocation, Tool
from scripts.security.judge import Finding
from scripts.security.merges import FORMAT, AddedLine, added_lines
from scripts.security.process import ProcessResult, Runner, ToolFailureError

_TOOL = "gitleaks"
_LEAKS_EXIT = 10
# Either would let the scanned tree decide what counts as a leak.
_NATIVE_IGNORES = (".gitleaksignore", ".gitleaks.toml")
_RANGE = re.compile(r"HEAD|[0-9a-f]{40}\.\.HEAD")
_LOG_OPTIONS = (
    "--text",
    "--no-textconv",
    "--no-ext-diff",
    "--src-prefix=a/",
    "--dst-prefix=b/",
    "--no-color",
    "--root",
)


# In the scan tree git would obey these names: `.git` hides its directory from the commit, and
# `.gitattributes` can rewrite what is committed.
_STEERING = (".git", ".gitattributes")
# Commits the scan tree with nothing of the user's: no hooks, no attributes, no background upkeep.
_COMMIT_TREE = (
    "git",
    *("-c", "user.name=secret scan"),
    *("-c", "user.email=scan@example.invalid"),
    *("-c", f"core.hooksPath={os.devnull}"),
    *("-c", f"core.attributesFile={os.devnull}"),
    *("-c", "gc.auto=0"),
    *("-c", "maintenance.auto=false"),
)


def _checked(log_range: str) -> str:
    if _RANGE.fullmatch(log_range) is None:
        raise ToolFailureError(
            _TOOL, "the range must be HEAD or a full commit id followed by ..HEAD"
        )
    return log_range


def _flags(report: Path) -> list[str]:
    return [
        "--ignore-gitleaks-allow",
        "--redact=100",
        "--no-banner",
        "--log-level",
        "error",
        "--exit-code",
        str(_LEAKS_EXIT),
        "--report-format",
        "json",
        "--report-path",
        str(report),
    ]


def build_command(binary: Path, log_range: str, report: Path) -> list[str]:
    """The gitleaks command for the commits of `log_range` that are not merges, which also reads the
    commit of merge lines. Raises `ToolFailureError` for a range it does not accept."""
    options = " ".join((*_LOG_OPTIONS, "--no-merges", _checked(log_range)))
    return [str(binary), "git", *_flags(report), "--log-opts", options]


def build_merge_log_command(log_range: str) -> list[str]:
    """The git command whose text `merges.added_lines` reads. Raises as `build_command` does."""
    return [
        "git",
        *("-c", "core.quotePath=false"),
        *("log", "--merges", "--remerge-diff", "--unified=0"),
        *_LOG_OPTIONS,
        f"--format={FORMAT}",
        _checked(log_range),
    ]


def _load(report: Path, exit_code: int) -> object:
    try:
        document: object = json.loads(report.read_text(encoding="utf-8"))
    except (OSError, ValueError, RecursionError):
        # Raised outside this block, so our error holds no reference to the parser's, which
        # holds the report.
        pass
    else:
        return document
    raise ToolFailureError(_TOOL, "the report is missing or unreadable", exit_code)


def _finding(
    position: int, entry: object, exit_code: int, rename: Callable[[str], str]
) -> Finding:
    """The finding in `entry`. Its fingerprint has the shape the exceptions loader accepts."""

    def malformed(problem: str) -> ToolFailureError:
        return ToolFailureError(_TOOL, f"finding {position} of the report {problem}", exit_code)

    if not isinstance(entry, dict):
        raise malformed("is not an object")
    rule = entry.get("RuleID")
    if not isinstance(rule, str) or not rule.strip() or ":" in rule:
        raise malformed("has no usable rule")
    fingerprint = entry.get("Fingerprint")
    shape = rf"[0-9a-f]{{40}}:.+:{re.escape(rule)}:[0-9]+"
    if isinstance(fingerprint, str):
        fingerprint = rename(fingerprint)
    if not isinstance(fingerprint, str) or re.fullmatch(shape, fingerprint) is None:
        raise malformed("has no usable fingerprint")
    return Finding(Tool.GITLEAKS, rule, FingerprintLocation(fingerprint))


def read_outcome(
    result: ProcessResult, report: Path, rename: Callable[[str], str] = str
) -> tuple[Finding, ...]:
    """The findings of a finished run, or `ToolFailureError` for a run that cannot be trusted:
    git failing inside gitleaks still exits 0 with an empty report, and only stderr says so.

    `rename` turns a reported fingerprint into the one the finding carries."""
    code = result.exit_code
    if code not in (0, _LEAKS_EXIT):
        raise ToolFailureError(_TOOL, "unexpected exit status", code)
    if result.stderr.strip():
        raise ToolFailureError(_TOOL, "it wrote to stderr", code)
    entries = _load(report, code)
    if not isinstance(entries, list):
        raise ToolFailureError(_TOOL, "the report is not a list", code)
    if code == 0 and entries:
        raise ToolFailureError(_TOOL, "a clean exit with findings in the report", code)
    if code == _LEAKS_EXIT and not entries:
        raise ToolFailureError(_TOOL, "a leak exit with no findings in the report", code)
    return tuple(
        _finding(position, entry, code, rename) for position, entry in enumerate(entries, 1)
    )


def _refuse_octopus_merges(root: Path, log_range: str, runner: Runner) -> None:
    result = runner(["git", "rev-list", "--min-parents=3", log_range], root)
    if result.exit_code != 0:
        step = "could not look for merges with more than two parents"
        raise ToolFailureError("git", step, result.exit_code)
    if result.stdout.strip():
        step = "the range holds a merge with more than two parents, which the scan cannot read"
        raise ToolFailureError("git", step)


def _merge_lines(root: Path, log_range: str, runner: Runner) -> tuple[AddedLine, ...]:
    result = runner(build_merge_log_command(log_range), root)
    if result.exit_code != 0:
        raise ToolFailureError("git", "could not read the merges", result.exit_code)
    if result.stderr.strip():
        raise ToolFailureError("git", "it wrote to stderr reading the merges", result.exit_code)
    return added_lines(result.stdout)


def _write_tree(tree: Path, lines: tuple[AddedLine, ...]) -> Mapping[str, str]:
    """Writes each merge's added lines under `tree`, blank lines between them. Returns, for every
    file written, its name in the tree and the `<merge id>:<path>` it stands for."""
    files: dict[tuple[str, str], dict[int, str]] = {}
    for each in lines:
        files.setdefault((each.commit, each.path), {})[each.line] = each.text
    names: dict[str, str] = {}
    for (commit, path), added in files.items():
        parts = (f"{part}~" if part.lower() in _STEERING else part for part in path.split("/"))
        name = "/".join((commit, *parts))
        if name in names:
            raise ToolFailureError(_TOOL, "two merge files take the same name in the scan tree")
        names[name] = f"{commit}:{path}"
        text = (added.get(number, "") for number in range(1, max(added) + 1))
        content = "".join(f"{line}\n" for line in text).encode("utf-8")
        try:
            (tree / name).parent.mkdir(parents=True, exist_ok=True)
            (tree / name).write_bytes(content)
        except OSError:
            # Raised outside this block, so our error holds no reference to this one.
            pass
        else:
            continue
        raise ToolFailureError(_TOOL, "could not write the merge lines to scan")
    return names


def _commit_tree(tree: Path, runner: Runner) -> None:
    for arguments in (
        ("init", "--quiet", "--template="),
        ("add", "--all", "--force"),
        ("commit", "--quiet", "--message=merge lines"),
    ):
        result = runner([*_COMMIT_TREE, *arguments], tree)
        if result.exit_code != 0:
            step = "could not commit the merge lines to scan"
            raise ToolFailureError("git", step, result.exit_code)


def _scan_merges(
    binary: Path, lines: tuple[AddedLine, ...], runner: Runner
) -> tuple[Finding, ...]:
    with tempfile.TemporaryDirectory(prefix="gitleaks-merges-") as directory:
        tree = Path(directory) / "tree"
        tree.mkdir()
        report = Path(directory) / "report.json"
        names = _write_tree(tree, lines)
        _commit_tree(tree, runner)

        def committed(fingerprint: str) -> str:
            """`<merge id>:<path>:<rule>:<line>` for a match in a file of the tree; for any other
            fingerprint an empty string, which the shape check refuses."""
            # What gitleaks reports starts with the id of the throwaway commit.
            parts = fingerprint.partition(":")[2].rsplit(":", 2)
            if len(parts) != 3 or parts[0] not in names:
                return ""
            return ":".join((names[parts[0]], *parts[1:]))

        result = runner(build_command(binary, "HEAD", report), tree)
        return read_outcome(result, report, committed)


def find_leaks(root: Path, tools_dir: Path, log_range: str, runner: Runner) -> tuple[Finding, ...]:
    """Every leak gitleaks reports in the commits of `log_range` of the repository at `root`,
    unfiltered. `tools_dir` is where `install.sh` put the binary.

    Raises `ToolFailureError` when the answer cannot be trusted."""
    root = root.resolve()
    binary = tools_dir.resolve() / _TOOL
    if not binary.is_file():
        raise ToolFailureError(
            _TOOL, "no binary in the tools directory, install it with scripts/security/install.sh"
        )
    for name in _NATIVE_IGNORES:
        if os.path.lexists(root / name):
            raise ToolFailureError(_TOOL, f"{name} exists in the scanned root")
    _checked(log_range)
    _refuse_octopus_merges(root, log_range, runner)
    with tempfile.TemporaryDirectory(prefix="gitleaks-report-") as directory:
        report = Path(directory) / "report.json"
        result = runner(build_command(binary, log_range, report), root)
        commits = read_outcome(result, report)
    lines = _merge_lines(root, log_range, runner)
    return commits + _scan_merges(binary, lines, runner) if lines else commits

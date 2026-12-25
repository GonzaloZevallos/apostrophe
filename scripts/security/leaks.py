"""Runs the pinned gitleaks over a range of commits and returns what it found, for the judge.

The range is `HEAD` or `<40 lowercase hex>..HEAD`; nothing else is accepted.

What the scan does not see or does not control:
- A merge commit's own diff is not read, so text added only while merging is not scanned.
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
from pathlib import Path

from scripts.security.exceptions import FingerprintLocation, Tool
from scripts.security.judge import Finding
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


def build_command(binary: Path, log_range: str, report: Path) -> list[str]:
    """The one gitleaks command. Raises `ToolFailureError` for a range it does not accept."""
    if _RANGE.fullmatch(log_range) is None:
        raise ToolFailureError(
            _TOOL, "the range must be HEAD or a full commit id followed by ..HEAD"
        )
    return [
        str(binary),
        "git",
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
        "--log-opts",
        " ".join((*_LOG_OPTIONS, log_range)),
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


def _finding(position: int, entry: object, exit_code: int) -> Finding:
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
    if not isinstance(fingerprint, str) or re.fullmatch(shape, fingerprint) is None:
        raise malformed("has no usable fingerprint")
    return Finding(Tool.GITLEAKS, rule, FingerprintLocation(fingerprint))


def read_outcome(result: ProcessResult, report: Path) -> tuple[Finding, ...]:
    """The findings of a finished run, or `ToolFailureError` for a run that cannot be trusted:
    git failing inside gitleaks still exits 0 with an empty report, and only stderr says so."""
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
    return tuple(_finding(position, entry, code) for position, entry in enumerate(entries, 1))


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
    with tempfile.TemporaryDirectory(prefix="gitleaks-report-") as directory:
        report = Path(directory) / "report.json"
        result = runner(build_command(binary, log_range, report), root)
        return read_outcome(result, report)

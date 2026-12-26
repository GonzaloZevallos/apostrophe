"""Runs the pinned Semgrep over a set of files and returns what it found, for the judge.

The caller hands the files as texts. They are written to a temporary tree, beside a copy of the
installed rules, and Semgrep is run there on each of them by name. A `.mts` or `.cts` file is
written with `.ts` after its name, and reported under its own.

What the run does not see:
- A file no rule could match, by the words it holds, is not parsed, so nothing says whether it
  parses.
- Semgrep reads some broken Python without reporting a parse error."""

from __future__ import annotations

import json
import shutil
import tempfile
from collections.abc import Mapping, Sequence
from dataclasses import dataclass
from pathlib import Path

from scripts.security.exceptions import CodeLocation, Tool
from scripts.security.judge import Finding
from scripts.security.process import ProcessResult, Runner, ToolFailureError

_TOOL = "semgrep"
_BINARY = "semgrep-env/bin/semgrep"
_RULES = "semgrep-rules"
# The `errors[]` types of a file that did not parse fully, as the pinned version writes them. A
# timeout, a lack of memory or a rule error is never one.
_PARSE_ERRORS = frozenset({"PartialParsing", "Syntax error"})
# The name of the rules copy, which Semgrep puts before every rule id.
_RULE_PREFIX = "rules."
# Semgrep does not take these for TypeScript.
_RENAMED = (".mts", ".cts")
_INSTALL = "install it with scripts/security/install.sh"


@dataclass(frozen=True)
class Analysis:
    findings: tuple[Finding, ...] = ()
    # Requested paths that did not parse fully. Their findings are in `findings` too.
    parse_errors: tuple[str, ...] = ()
    # Requested paths that Semgrep does not list as scanned.
    unscanned: tuple[str, ...] = ()


def _failure(step: str, exit_code: int | None = None) -> ToolFailureError:
    return ToolFailureError(_TOOL, step, exit_code)


def build_command(binary: Path, work: Path, files: Sequence[str]) -> list[str]:
    """The Semgrep command for `files`, run from the tree under `work`."""
    return [
        # Either variable would let the caller's Python code into the run.
        *("env", "-u", "PYTHONPATH", "-u", "PYTHONHOME"),
        # Both default to the user's home. Never the null device: Semgrep replaces the file.
        f"SEMGREP_SETTINGS_FILE={work / 'settings.yml'}",
        f"SEMGREP_LOG_FILE={work / 'semgrep.log'}",
        *(str(binary), "scan", "--legacy", "--oss-only"),
        *("--json", f"--output={work / 'report.json'}"),
        *("--metrics=off", "--disable-version-check"),
        *("--max-target-bytes=0", "--timeout=0"),
        # Inline suppressions off. In two pieces: no file here may hold the marker word.
        "--disable-" + "no" + "sem",
        *("--config", "../rules"),
        *files,
    ]


def _is_plain(path: str) -> bool:
    """Whether `path` can be written in the tree and named to Semgrep as it is."""
    parts = path.split("/")
    return (
        not path.startswith("-")
        and parts[-1] != ".semgrepignore"
        and all(part not in ("", ".", "..") for part in parts)
    )


def _tree_names(paths: Sequence[str]) -> dict[str, str]:
    """For every requested path, its name in the tree and the path it stands for."""
    if not all(map(_is_plain, paths)):
        raise _failure("a requested path cannot be scanned under its own name")
    names: dict[str, str] = {}
    for path in paths:
        name = f"{path}.ts" if path.endswith(_RENAMED) else path
        if name in names:
            raise _failure("two requested paths take the same name in the scan tree")
        names[name] = path
    return names


def _prepare(rules: Path, work: Path, files: Mapping[str, str], names: Mapping[str, str]) -> None:
    try:
        # A copy: the rule ids come from the path Semgrep reads them at.
        shutil.copytree(rules, work / "rules")
        (work / "tree").mkdir()
        for name, path in names.items():
            target = work / "tree" / name
            target.parent.mkdir(parents=True, exist_ok=True)
            # As bytes, so that no newline is translated.
            target.write_bytes(files[path].encode("utf-8"))
    except (OSError, ValueError):
        # Raised outside this block, so our error holds no reference to this one.
        pass
    else:
        return
    raise _failure("could not write the rules and the files to scan")


def _load(report: Path) -> object:
    try:
        document: object = json.loads(report.read_text(encoding="utf-8"))
    except (OSError, ValueError, RecursionError):
        # Raised outside this block, so our error holds no reference to the parser's, which
        # holds the report.
        pass
    else:
        return document
    raise _failure("the report is missing or unreadable")


def _malformed() -> ToolFailureError:
    return _failure("the report does not have the expected structure")


def _object(value: object) -> dict[str, object]:
    if not isinstance(value, dict):
        raise _malformed()
    return value


def _array(value: object) -> list[object]:
    if not isinstance(value, list):
        raise _malformed()
    return value


def _string(value: object) -> str:
    if not isinstance(value, str):
        raise _malformed()
    return value


def _requested(name: str, names: Mapping[str, str]) -> str:
    if name not in names:
        raise _failure("the report names a file that was not requested")
    return names[name]


def _finding(entry: object, files: Mapping[str, str], names: Mapping[str, str]) -> Finding:
    result = _object(entry)
    rule = _string(result.get("check_id"))
    if not rule.startswith(_RULE_PREFIX):
        raise _failure("a rule id lacks the rules. prefix")
    path = _requested(_string(result.get("path")), names)
    line = _object(result.get("start")).get("line")
    if not isinstance(line, int):
        raise _malformed()
    # Not `splitlines`, which also breaks at characters Semgrep counts inside a line. The text is
    # never the report's `lines`, which does not hold the code without a login.
    text = files[path].split("\n")
    if not 1 <= line <= len(text) or not text[line - 1].strip():
        raise _failure("a finding's line is out of range or blank")
    location = CodeLocation(path, text[line - 1])
    return Finding(Tool.SEMGREP, rule.removeprefix(_RULE_PREFIX), location, line=line)


def _parse_error_path(entry: object, names: Mapping[str, str]) -> str:
    """The requested path `entry` says did not parse; any other error fails the run."""
    error = _object(entry)
    kind = error.get("type")
    # A string, or a list that starts with the name.
    if isinstance(kind, list) and kind:
        kind = kind[0]
    if not isinstance(kind, str) or kind not in _PARSE_ERRORS:
        raise _failure("the report holds an error that is not a parse error")
    path = error.get("path")
    if not isinstance(path, str) or path not in names:
        raise _failure("a parse error names no requested file")
    return names[path]


def _read_outcome(
    result: ProcessResult, report: Path, files: Mapping[str, str], names: Mapping[str, str]
) -> Analysis:
    # Findings and parse errors both exit 0. Stderr is not a sign of failure.
    if result.exit_code != 0:
        raise _failure("unexpected exit status", result.exit_code)
    document = _object(_load(report))
    errors = _array(document.get("errors"))
    parse_errors = {_parse_error_path(entry, names) for entry in errors}
    findings = tuple(_finding(entry, files, names) for entry in _array(document.get("results")))
    listed = _array(_object(document.get("paths")).get("scanned"))
    scanned = {_requested(_string(name), names) for name in listed}
    unscanned = set(files) - scanned
    return Analysis(findings, tuple(sorted(parse_errors)), tuple(sorted(unscanned)))


def analyze(files: Mapping[str, str], tools_dir: Path, runner: Runner) -> Analysis:
    """What Semgrep reports in `files`, each the text of a repository path, unfiltered.
    `tools_dir` is where `install.sh` put Semgrep and its rules.

    Raises `ToolFailureError` when the answer cannot be trusted."""
    if not files:
        return Analysis()
    names = _tree_names(list(files))
    tools_dir = tools_dir.resolve()
    binary = tools_dir / _BINARY
    if not binary.is_file():
        raise _failure(f"no binary in the tools directory, {_INSTALL}")
    rules = tools_dir / _RULES
    if not any(each.is_file() for each in rules.rglob("*")):
        raise _failure(f"no rules in the tools directory, {_INSTALL}")
    with tempfile.TemporaryDirectory(prefix="semgrep-scan-") as directory:
        work = Path(directory).resolve()
        _prepare(rules, work, files, names)
        result = runner(build_command(binary, work, list(names)), work / "tree")
        return _read_outcome(result, work / "report.json", files, names)

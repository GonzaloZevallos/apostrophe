"""Runs the pinned Semgrep over a set of files and returns what it found, for the judge.

`analyze` takes the files as texts; `scan_head` and `scan_base` read the source files of a commit
and hand them to it. The texts are written to a temporary tree, beside a copy of the
installed rules, and Semgrep is run there on each of them by name. A `.mts` or `.cts` file is
written with `.ts` after its name, and reported under its own.

What the run does not see:
- A file no rule could match, by the words it holds, is not parsed, so nothing says whether it
  parses.
- Semgrep reads some broken Python without reporting a parse error."""

from __future__ import annotations

import json
import re
import shutil
import tempfile
from collections.abc import Mapping, Sequence, Set
from dataclasses import dataclass
from fnmatch import fnmatchcase
from pathlib import Path

from scripts.security.exceptions import CodeLocation, Tool
from scripts.security.judge import Finding
from scripts.security.process import ProcessResult, Runner, ToolFailureError, git_output

_TOOL = "semgrep"
_BINARY = "semgrep-env/bin/semgrep"
_RULES = "semgrep-rules"
# The `errors[]` types of a file that did not parse fully, as the pinned version writes them. A
# timeout, a lack of memory or a rule error is never one.
_PARSE_ERRORS = frozenset({"PartialParsing", "Syntax error"})
# The name of the rules copy, which Semgrep puts before every rule id.
_RULE_PREFIX = "rules."
# The files known to parse only in part, each explained in the known limits of the ADR
# docs/adr/20261225-semgrep-with-rules-fetched-at-a-pinned-commit.md.
PARSED_IN_PART = frozenset({"web/src/api/paymentMethods.ts"})
# Semgrep does not take these for TypeScript.
_RENAMED = (".mts", ".cts")
_INSTALL = "install it with scripts/security/install.sh"
# Where a commit's source files are looked for.
_ROOTS = ("app", "scripts", "deploy", "web/src", "web/scripts")
_EXTENSIONS = (".py", ".ts", ".tsx", ".mts", ".cts", ".js", ".jsx", ".mjs", ".cjs")
# The modes of a regular file. A symlink is 120000 and a submodule 160000.
_REGULAR = frozenset({"100644", "100755"})
_COMMIT = re.compile(r"HEAD|[0-9a-f]{40}")
# One entry of `git ls-tree -z`: mode, type, object id and path. A tree is never listed with `-r`.
_ENTRY = re.compile(r"([0-7]{6}) (?:blob|commit) ([0-9a-f]{40})\t(.+)", re.DOTALL)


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


@dataclass(frozen=True)
class CommitScan:
    findings: tuple[Finding, ...] = ()
    # Sorted paths of the files that were not fully read.
    not_fully_read: tuple[str, ...] = ()


def _is_test(path: str) -> bool:
    """Whether `path` is a test or a sample of one. When unsure it is not, and it is scanned."""
    *directories, name = path.split("/")
    return (
        fnmatchcase(name, "*.test.*")
        or fnmatchcase(name, "*.spec.*")
        or path.startswith("web/src/test/")
        or "fixtures" in directories
    )


def _refuse_not_utf_8(step: str, paths: Sequence[str]) -> None:
    if paths:
        raise ToolFailureError("git", f"{step}: {', '.join(sorted(paths))}")


def source_files(root: Path, commit: str, runner: Runner) -> dict[str, str]:
    """The object id of every file of `commit` to scan, by its path. Reads no content.

    They are the regular files under `app`, `scripts`, `deploy`, `web/src` and `web/scripts`
    with a Python, TypeScript or JavaScript extension, tests left out. Symlinks, submodules and
    other languages are out."""
    if not _COMMIT.fullmatch(commit):
        raise ToolFailureError("git", "the commit is not HEAD or a full 40-character id")
    listing = git_output(
        root, runner, "could not list the files", "ls-tree", "-r", "-z", commit, "--", *_ROOTS
    )
    *entries, rest = listing.split("\0")
    matches = [_ENTRY.fullmatch(entry) for entry in entries]
    if rest or not all(matches):
        raise ToolFailureError("git", "the file listing does not have the expected shape")
    files = {
        match[3]: match[2]
        for match in filter(None, matches)
        if match[1] in _REGULAR and match[3].endswith(_EXTENSIONS) and not _is_test(match[3])
    }
    # The runner replaces what is not UTF-8, so the name would not be the file's.
    _refuse_not_utf_8("listed paths are not UTF-8", [each for each in files if "\ufffd" in each])
    return files


def _read_texts(root: Path, files: Mapping[str, str], runner: Runner) -> dict[str, str]:
    """The text of each file, read by its object id: one git process per file, so the cost is
    linear in the files in scope."""
    texts = {
        path: git_output(root, runner, f"could not read {path}", "cat-file", "blob", oid)
        for path, oid in files.items()
    }
    replaced = [path for path, text in texts.items() if "\ufffd" in text]
    _refuse_not_utf_8("files are not UTF-8", replaced)
    return texts


def _scan_commit(
    root: Path,
    tools_dir: Path,
    commit: str,
    changed: Set[str] | None,
    runner: Runner,
) -> tuple[tuple[str, ...], Analysis]:
    """The requested paths and what Semgrep says of their content at `commit`."""
    files = source_files(root, commit, runner)
    if changed is not None:
        files = {path: oid for path, oid in files.items() if path in changed}
    texts = _read_texts(root, files, runner)
    return tuple(texts), analyze(texts, tools_dir, runner)


def _refuse(step: str, paths: Sequence[str]) -> None:
    if paths:
        raise _failure(f"{step}: {', '.join(sorted(paths))}")


def scan_head(
    root: Path,
    tools_dir: Path,
    commit: str,
    runner: Runner,
    changed: Set[str] | None = None,
) -> CommitScan:
    """What Semgrep reports in the source files of `commit`, the head of a change. `changed`
    narrows the scan to those of its paths that are source files.

    Every requested file must have been read whole: one not reported as scanned fails the run,
    and so does a parse error, except in a path of `PARSED_IN_PART`, which is returned as not
    fully read and fails the run once it parses cleanly. This module only returns those paths:
    the later work that connects `scan.py` prints them."""
    requested, analysis = _scan_commit(root, tools_dir, commit, changed, runner)
    parse_errors = set(analysis.parse_errors)
    _refuse("files not reported as scanned", analysis.unscanned)
    _refuse("files did not parse fully", sorted(parse_errors - PARSED_IN_PART))
    _refuse(
        "files now parse fully, remove them from PARSED_IN_PART in "
        "scripts/security/static_analysis.py",
        sorted(PARSED_IN_PART.intersection(requested) - parse_errors),
    )
    return CommitScan(analysis.findings, analysis.parse_errors)


def scan_base(
    root: Path,
    tools_dir: Path,
    commit: str,
    runner: Runner,
    changed: Set[str] | None = None,
) -> CommitScan:
    """What Semgrep reports in the source files of `commit`, the base of a change. `changed`
    narrows the scan to those of its paths that are source files.

    A file with a parse error or not reported as scanned forgives nothing: its findings are
    dropped and its path is returned, except that a path of `PARSED_IN_PART` with a parse error
    keeps them. Any other failure raises, as at head. This module only returns those paths: the
    later work that connects `scan.py` prints them."""
    _, analysis = _scan_commit(root, tools_dir, commit, changed, runner)
    parse_errors = set(analysis.parse_errors)
    unscanned = set(analysis.unscanned)
    dropped = unscanned | (parse_errors - PARSED_IN_PART)
    findings = tuple(
        finding
        for finding in analysis.findings
        if not (isinstance(finding.location, CodeLocation) and finding.location.path in dropped)
    )
    return CommitScan(findings, tuple(sorted(parse_errors | unscanned)))

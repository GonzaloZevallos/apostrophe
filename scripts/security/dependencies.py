"""Audits the dependency files of a commit and returns what it found, for the judge.

`npm audit` sends the names and versions in the lock to the public npm registry. It decides
nothing here: every finding goes on, whatever its severity."""

from __future__ import annotations

import json
import re
import tempfile
from collections.abc import Sequence
from pathlib import Path

from scripts.security.exceptions import PackageLocation, Tool
from scripts.security.judge import Finding
from scripts.security.process import ProcessResult, Runner, ToolFailureError, git_output

NPM_FILES = ("web/package.json", "web/package-lock.json")
_NPM = Tool.NPM_AUDIT.value
# The registry, because npm's own `npmrc`, where it is installed, is not reached by cleaning the
# environment. No `--audit-level`: the judge decides what fails.
_NPM_COMMAND = (
    "npm",
    "audit",
    "--json",
    "--include=dev",
    "--include=optional",
    "--include=peer",
    "--registry=https://registry.npmjs.org/",
)
# npm exits 1 when it found something, but also when it could not ask.
_NPM_EXITS = (0, 1)
_ADVISORY_URL = re.compile(r"https://github\.com/advisories/(GHSA(?:-[0-9a-z]{4}){3})")


def _malformed(problem: str, exit_code: int) -> ToolFailureError:
    return ToolFailureError(_NPM, problem, exit_code)


def _load(result: ProcessResult) -> dict[str, object]:
    try:
        document: object = json.loads(result.stdout)
    except (ValueError, RecursionError):
        # Raised outside this block, so our error holds no reference to the parser's, which
        # holds the report.
        pass
    else:
        if not isinstance(document, dict):
            raise _malformed("the report is not an object", result.exit_code)
        return document
    raise _malformed("the report is not JSON", result.exit_code)


def _covers_packages(document: dict[str, object]) -> bool:
    """Whether npm says it looked at anything: for an empty tree it sends no request and still
    reports it clean."""
    metadata = document.get("metadata")
    dependencies = metadata.get("dependencies") if isinstance(metadata, dict) else None
    total = dependencies.get("total") if isinstance(dependencies, dict) else None
    return isinstance(total, int) and total > 0


def _finding(advisory: dict[object, object], exit_code: int) -> Finding:
    url = advisory.get("url")
    ghsa = _ADVISORY_URL.fullmatch(url) if isinstance(url, str) else None
    if ghsa is None:
        raise _malformed("an advisory has no GHSA url", exit_code)
    package, severity = advisory.get("name"), advisory.get("severity")
    if not isinstance(package, str) or not package or not isinstance(severity, str):
        raise _malformed("an advisory has no package or severity", exit_code)
    return Finding(Tool.NPM_AUDIT, ghsa[1], PackageLocation(package), severity=severity)


def _advisories(vulnerabilities: dict[object, object], exit_code: int) -> tuple[Finding, ...]:
    """One finding per (advisory, package), from the objects in every `via`. A name in a `via`
    only says the entry is vulnerable through another one, so it must be there. npm also writes an
    entry's own name, for a package that depends on itself: never as the whole `via`."""
    findings: dict[tuple[str, object], Finding] = {}
    for name, entry in vulnerabilities.items():
        via = entry.get("via") if isinstance(entry, dict) else None
        if not isinstance(via, list) or not via:
            raise _malformed("an entry has no via", exit_code)
        if all(each == name for each in via):
            raise _malformed("an entry names only itself", exit_code)
        for each in via:
            if isinstance(each, str):
                if each not in vulnerabilities:
                    raise _malformed("a via names no entry of the report", exit_code)
            elif isinstance(each, dict):
                finding = _finding(each, exit_code)
                known = findings.setdefault((finding.rule, finding.location), finding)
                if known.severity != finding.severity:
                    raise _malformed("one advisory and package with two severities", exit_code)
            else:
                raise _malformed("a via is neither an advisory nor a name", exit_code)
    return tuple(findings.values())


def read_npm_report(result: ProcessResult) -> tuple[Finding, ...]:
    """The findings of a finished `npm audit --json`, or `ToolFailureError` for an answer that is
    incomplete: it never counts as clean."""
    code = result.exit_code
    if code not in _NPM_EXITS:
        raise _malformed("unexpected exit status", code)
    document = _load(result)
    if "error" in document:
        raise _malformed("the report holds an error", code)
    vulnerabilities = document.get("vulnerabilities")
    if not isinstance(vulnerabilities, dict):
        raise _malformed("the report has no vulnerabilities", code)
    if not _covers_packages(document):
        raise _malformed("the report covers no packages", code)
    findings = _advisories(vulnerabilities, code)
    if vulnerabilities and not findings:
        raise _malformed("vulnerabilities with no advisory", code)
    if code == 1 and not findings:
        raise _malformed("a findings exit with no findings in the report", code)
    return findings


def build_npm_command() -> list[str]:
    """The one npm command."""
    return list(_NPM_COMMAND)


def audit_npm(directory: Path, runner: Runner) -> tuple[Finding, ...]:
    """The findings of the npm manifest and lock in `directory`, unfiltered."""
    return read_npm_report(runner(build_npm_command(), directory))


def write_commit_files(
    root: Path, commit: str, paths: Sequence[str], directory: Path, runner: Runner
) -> bool:
    """Writes the files at `paths` of `commit` into `directory`, each under its own name. False,
    with nothing written, when the commit lacks any of them."""
    for path in paths:
        listing = ("ls-tree", "-z", commit, "--", path)
        if not git_output(root, runner, "could not list a dependency file", *listing):
            return False
    for path in paths:
        # Not `git show`, which can pass the file through a textconv filter.
        arguments = ("cat-file", "blob", f"{commit}:{path}")
        text = git_output(root, runner, "could not read a dependency file", *arguments)
        # The runner replaces what is not UTF-8 instead of failing.
        if "\ufffd" in text:
            raise ToolFailureError("git", "a dependency file is not UTF-8 text")
        (directory / Path(path).name).write_bytes(text.encode("utf-8"))
    return True


def audit_commit(root: Path, commit: str, runner: Runner, *, at_base: bool) -> tuple[Finding, ...]:
    """Every audit finding of the dependency files of `commit`; npm only, so far.

    An ecosystem with a file missing has no findings at the base. At HEAD it is a
    `ToolFailureError`: a missing lock is never a reason to skip."""
    with tempfile.TemporaryDirectory(prefix="dependency-audit-") as scratch:
        directory = Path(scratch)
        if write_commit_files(root, commit, NPM_FILES, directory, runner):
            return audit_npm(directory, runner)
    if at_base:
        return ()
    raise ToolFailureError(_NPM, "a dependency file is missing at HEAD")

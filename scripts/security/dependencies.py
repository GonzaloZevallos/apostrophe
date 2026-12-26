"""Audits the dependency files of a commit and returns what it found, for the judge.

`npm audit` sends the names and versions in the npm lock to the public npm registry, and
`pip-audit` those in `uv.lock` to PyPI. Neither decides anything here: every finding goes on,
whatever its severity.

One limit: `uv export --frozen` does not compare the lock with `pyproject.toml`, so a dependency
added without relocking is not audited here."""

from __future__ import annotations

import json
import re
import tempfile
from collections import Counter
from collections.abc import Sequence
from dataclasses import dataclass
from pathlib import Path

from scripts.security.exceptions import PackageLocation, Tool
from scripts.security.judge import Finding
from scripts.security.process import ProcessResult, Runner, ToolFailureError, git_output

NPM_FILES = ("web/package.json", "web/package-lock.json")
PYTHON_FILES = ("uv.lock", "pyproject.toml")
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

_PIP = Tool.PIP_AUDIT.value
# Every extra and group, so one added later is audited too. `--no-config`, or a base that asks for
# another `required-version` could not be exported.
_EXPORT_COMMAND = (
    "uv",
    "export",
    "--frozen",
    "--all-extras",
    "--all-groups",
    "--no-emit-project",
    "--no-config",
)
# pip-audit exits 1 when it found something, but also for its own fatal errors.
_PIP_EXITS = (0, 1)
_PINNED = re.compile(r"([A-Za-z0-9](?:[A-Za-z0-9._-]*[A-Za-z0-9])?)==([A-Za-z0-9.+!_-]+)")
_HASH = re.compile(r"--hash=[a-z0-9]+:[0-9a-f]+")
_COMMENT = re.compile(r"(^|\s)#.*$", re.MULTILINE)


@dataclass(frozen=True)
class Requirement:
    """A pinned requirement as pip-audit is given it: a normalised name and no marker."""

    name: str
    version: str
    hashes: tuple[str, ...]

    @property
    def line(self) -> str:
        return " ".join((f"{self.name}=={self.version}", *self.hashes))


def _malformed(problem: str, exit_code: int, tool: str = _NPM) -> ToolFailureError:
    return ToolFailureError(tool, problem, exit_code)


def _load(result: ProcessResult, tool: str = _NPM) -> dict[str, object]:
    try:
        document: object = json.loads(result.stdout)
    except (ValueError, RecursionError):
        # Raised outside this block, so our error holds no reference to the parser's, which
        # holds the report.
        pass
    else:
        if not isinstance(document, dict):
            raise _malformed("the report is not an object", result.exit_code, tool)
        return document
    raise _malformed("the report is not JSON", result.exit_code, tool)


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


@dataclass(frozen=True)
class PipReport:
    """The (name, version) pairs a report covers, and what it found in them."""

    audited: frozenset[tuple[str, str]]
    findings: tuple[Finding, ...]


def read_pip_audit_report(result: ProcessResult) -> PipReport:
    """What a finished `pip-audit --format json` says, or `ToolFailureError` for an answer that is
    incomplete: it never counts as clean."""
    code = result.exit_code

    def malformed(problem: str) -> ToolFailureError:
        return _malformed(problem, code, _PIP)

    if code not in _PIP_EXITS:
        raise malformed("unexpected exit status")
    dependencies = _load(result, _PIP).get("dependencies")
    if not isinstance(dependencies, list):
        raise malformed("the report has no dependencies")
    audited: set[tuple[str, str]] = set()
    findings: dict[Finding, None] = {}
    for each in dependencies:
        if isinstance(each, dict) and "skip_reason" in each:
            raise malformed("a dependency was skipped")
        entry = each if isinstance(each, dict) else {}
        name, version, vulns = entry.get("name"), entry.get("version"), entry.get("vulns")
        if not isinstance(name, str) or not isinstance(version, str) or not isinstance(vulns, list):
            raise malformed("a dependency is incomplete")
        package = _normalised(name)
        audited.add((package, version))
        for vulnerability in vulns:
            rule = vulnerability.get("id") if isinstance(vulnerability, dict) else None
            if not isinstance(rule, str) or not rule:
                raise malformed("an advisory has no id")
            # No severity: the report has none, so the judge fails every one.
            findings[Finding(Tool.PIP_AUDIT, rule, PackageLocation(package))] = None
    if code == 0 and findings:
        raise malformed("a clean exit with findings in the report")
    if code == 1 and not findings:
        raise malformed("a findings exit with no findings in the report")
    return PipReport(frozenset(audited), tuple(findings))


def build_export_command() -> list[str]:
    """The one export command."""
    return list(_EXPORT_COMMAND)


def build_pip_audit_command(binary: Path, requirements: Path, cache_dir: Path) -> list[str]:
    """The one pip-audit command. No `--ignore-vuln`: the judge decides what fails."""
    return [
        str(binary),
        "--disable-pip",
        "-r",
        str(requirements),
        "--format",
        "json",
        "--vulnerability-service",
        "pypi",
        "--progress-spinner",
        "off",
        "--cache-dir",
        str(cache_dir),
    ]


def _normalised(name: str) -> str:
    """The name as PyPI compares it (PEP 503)."""
    return re.sub(r"[-_.]+", "-", name).lower()


def prepare_requirements(export: str) -> list[list[Requirement]]:
    """The batches to audit for the output of `uv export`: every (name, version) pair once, with
    the Nth version of a name in batch N, because pip-audit refuses two in one file.

    Markers are dropped: pip-audit leaves out, saying nothing, a requirement whose marker is false
    on this machine."""
    pinned: dict[tuple[str, str], dict[str, None]] = {}
    joined = _COMMENT.sub("", export).replace("\\\n", " ")
    for line in joined.splitlines():
        if not line.strip():
            continue
        requirement, *tokens = line.split(" --hash=")
        match = _PINNED.fullmatch(requirement.split(";")[0].strip())
        hashes = [f"--hash={each.strip()}" for each in tokens]
        if match is None or not all(map(_HASH.fullmatch, hashes)):
            raise ToolFailureError(_PIP, "an exported line is not a pinned requirement")
        pinned.setdefault((_normalised(match[1]), match[2]), {}).update(dict.fromkeys(hashes))
    if not pinned:
        raise ToolFailureError(_PIP, "the export holds no pinned requirement")
    batches: list[list[Requirement]] = []
    versions: Counter[str] = Counter()
    for (name, version), hashes_of in pinned.items():
        if versions[name] == len(batches):
            batches.append([])
        batches[versions[name]].append(Requirement(name, version, tuple(hashes_of)))
        versions[name] += 1
    return batches


def audit_requirements(
    file: Path, tools_dir: Path, cache_dir: Path, runner: Runner
) -> tuple[Finding, ...]:
    """The findings for every requirement of `file`, the output of `uv export`, unfiltered.
    `tools_dir` is where `install.sh` put pip-audit.

    Raises `ToolFailureError` when the answer cannot be trusted or does not cover every pair."""
    binary = tools_dir.resolve() / _PIP / "bin" / _PIP
    if not binary.is_file():
        raise ToolFailureError(
            _PIP, "no binary in the tools directory, install it with scripts/security/install.sh"
        )
    batches = prepare_requirements(file.read_text(encoding="utf-8"))
    audited: set[tuple[str, str]] = set()
    findings: dict[Finding, None] = {}
    with tempfile.TemporaryDirectory(prefix="pip-audit-batches-") as scratch:
        directory = Path(scratch).resolve()
        for number, batch in enumerate(batches, 1):
            requirements = directory / f"batch-{number}.txt"
            requirements.write_text("".join(f"{each.line}\n" for each in batch), encoding="utf-8")
            command = build_pip_audit_command(binary, requirements, cache_dir.resolve())
            report = read_pip_audit_report(runner(command, directory))
            audited |= report.audited
            findings |= dict.fromkeys(report.findings)
    if audited != {(each.name, each.version) for batch in batches for each in batch}:
        raise ToolFailureError(_PIP, "the reports do not cover exactly the exported packages")
    return tuple(findings)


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


def _npm_findings(root: Path, commit: str, runner: Runner, *, at_base: bool) -> tuple[Finding, ...]:
    with tempfile.TemporaryDirectory(prefix="dependency-audit-") as scratch:
        directory = Path(scratch)
        if write_commit_files(root, commit, NPM_FILES, directory, runner):
            return audit_npm(directory, runner)
    if at_base:
        return ()
    raise ToolFailureError(_NPM, "a dependency file is missing at HEAD")


def _python_findings(
    root: Path,
    commit: str,
    tools_dir: Path,
    cache_dir: Path,
    runner: Runner,
    *,
    at_base: bool,
) -> tuple[Finding, ...]:
    with tempfile.TemporaryDirectory(prefix="dependency-audit-") as scratch:
        directory = Path(scratch)
        if write_commit_files(root, commit, PYTHON_FILES, directory, runner):
            exported = runner(build_export_command(), directory)
            if exported.exit_code != 0:
                raise ToolFailureError("uv", "could not export the lock", exported.exit_code)
            requirements = directory / "requirements.txt"
            requirements.write_text(exported.stdout, encoding="utf-8")
            return audit_requirements(requirements, tools_dir, cache_dir, runner)
    if at_base:
        return ()
    raise ToolFailureError(_PIP, "a dependency file is missing at HEAD")


def audit_commit(
    root: Path,
    commit: str,
    tools_dir: Path,
    cache_dir: Path,
    runner: Runner,
    *,
    at_base: bool,
) -> tuple[Finding, ...]:
    """Every audit finding of the dependency files of `commit`: npm's and then pip-audit's.

    An ecosystem with a file missing has no findings at the base. At HEAD it is a
    `ToolFailureError`: a missing lock is never a reason to skip."""
    return _npm_findings(root, commit, runner, at_base=at_base) + _python_findings(
        root, commit, tools_dir, cache_dir, runner, at_base=at_base
    )

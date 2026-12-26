"""`scripts/security/dependencies.py`: recorded `npm audit` reports, a fake npm and real git.

No test here reaches the network."""

from __future__ import annotations

import json
from collections.abc import Sequence
from pathlib import Path
from typing import Any

import pytest

from scripts.security.dependencies import (
    audit_commit,
    audit_npm,
    build_npm_command,
    read_npm_report,
    write_commit_files,
)
from scripts.security.exceptions import PackageLocation, Tool
from scripts.security.judge import Finding
from scripts.security.process import ProcessResult, ToolFailureError, run

# Stands for what npm might print: no message may carry it.
CHILD_OUTPUT = "what-npm-printed"


def advisory(package: str, ghsa: str, severity: str) -> dict[str, Any]:
    """An object of `via`, as npm 11 writes it, without the fields nothing reads."""
    return {
        "source": 1097678,
        "name": package,
        "dependency": package,
        "title": f"Made up in {package}",
        "url": f"https://github.com/advisories/{ghsa}",
        "severity": severity,
        "range": "<1.2.6",
    }


def vulnerability(name: str, *via: object, severity: str = "critical") -> dict[str, Any]:
    return {"name": name, "severity": severity, "isDirect": True, "via": list(via), "effects": []}


MINIMIST = advisory("minimist", "GHSA-xvch-5gv4-984h", "critical")


def report(*vulnerabilities: dict[str, Any], total: int = 3) -> dict[str, Any]:
    return {
        "auditReportVersion": 2,
        "vulnerabilities": {each["name"]: each for each in vulnerabilities},
        "metadata": {
            "vulnerabilities": {"total": len(vulnerabilities)},
            "dependencies": {"prod": 1, "dev": total, "total": total},
        },
    }


def answered(document: object, exit_code: int) -> ProcessResult:
    return ProcessResult(exit_code, json.dumps(document), CHILD_OUTPUT)


def found(rule: str, package: str, severity: str) -> Finding:
    return Finding(Tool.NPM_AUDIT, rule, PackageLocation(package), severity=severity)


def test_a_clean_report_has_no_findings() -> None:
    assert read_npm_report(answered(report(), 0)) == ()


def test_each_advisory_object_is_a_finding_with_its_own_severity() -> None:
    low = advisory("minimist", "GHSA-aaaa-bbbb-cccc", "low")
    document = report(
        vulnerability("minimist", MINIMIST, low),
        # Vulnerable only through minimist: no advisory of its own.
        vulnerability("mkdirp", "minimist", severity="critical"),
    )

    assert read_npm_report(answered(document, 1)) == (
        found("GHSA-xvch-5gv4-984h", "minimist", "critical"),
        found("GHSA-aaaa-bbbb-cccc", "minimist", "low"),
    )


def test_one_advisory_and_package_is_one_finding_however_often_it_is_listed() -> None:
    document = report(
        vulnerability("minimist", MINIMIST, MINIMIST),
        vulnerability("mkdirp", MINIMIST),
    )

    assert read_npm_report(answered(document, 1)) == (
        found("GHSA-xvch-5gv4-984h", "minimist", "critical"),
    )


def test_one_advisory_in_two_packages_is_two_findings() -> None:
    other = advisory("other", "GHSA-xvch-5gv4-984h", "high")
    document = report(vulnerability("minimist", MINIMIST), vulnerability("other", other))

    assert [each.location for each in read_npm_report(answered(document, 1))] == [
        PackageLocation("minimist"),
        PackageLocation("other"),
    ]


def test_an_entry_may_name_itself_beside_an_advisory() -> None:
    # npm writes this for a package that depends on a vulnerable version of itself.
    document = report(vulnerability("minimist", MINIMIST, "minimist"))

    assert read_npm_report(answered(document, 1)) == (
        found("GHSA-xvch-5gv4-984h", "minimist", "critical"),
    )


def test_a_clean_exit_with_findings_passes_them_to_the_judge() -> None:
    document = report(vulnerability("minimist", advisory("minimist", "GHSA-aaaa-bbbb-cccc", "low")))

    assert read_npm_report(answered(document, 0)) == (
        found("GHSA-aaaa-bbbb-cccc", "minimist", "low"),
    )


def without(document: dict[str, Any], *path: str) -> dict[str, Any]:
    """A copy of `document` without the key at `path`."""
    copy: dict[str, Any] = json.loads(json.dumps(document))
    target = copy
    for key in path[:-1]:
        target = target[key]
    del target[path[-1]]
    return copy


FOUND = report(vulnerability("minimist", MINIMIST))


def one_via(*via: object) -> dict[str, Any]:
    return report(vulnerability("minimist", MINIMIST, *via))


EACH_OTHER = report(vulnerability("mkdirp", "other"), vulnerability("other", "mkdirp"))


@pytest.mark.parametrize(
    ("document", "exit_code", "problem"),
    [
        (FOUND, 2, "unexpected exit status"),
        (FOUND, -9, "unexpected exit status"),
        ([], 0, "the report is not an object"),
        ({**FOUND, "error": {"summary": CHILD_OUTPUT}}, 1, "the report holds an error"),
        ({**report(), "error": None}, 0, "the report holds an error"),
        (without(FOUND, "vulnerabilities"), 1, "the report has no vulnerabilities"),
        (without(report(), "metadata"), 0, "the report covers no packages"),
        (without(report(), "metadata", "dependencies"), 0, "the report covers no packages"),
        (
            without(report(), "metadata", "dependencies", "total"),
            0,
            "the report covers no packages",
        ),
        (report(total=0), 0, "the report covers no packages"),
        (EACH_OTHER, 1, "vulnerabilities with no advisory"),
        (EACH_OTHER, 0, "vulnerabilities with no advisory"),
        (
            report(vulnerability("minimist", MINIMIST), vulnerability("mkdirp", "mkdirp")),
            1,
            "an entry names only itself",
        ),
        (one_via("absent"), 1, "a via names no entry of the report"),
        (one_via(7), 1, "a via is neither an advisory nor a name"),
        (report(vulnerability("minimist")), 1, "an entry has no via"),
        (report({"name": "minimist"}), 1, "an entry has no via"),
        ({**report(), "vulnerabilities": {"minimist": []}}, 1, "an entry has no via"),
        (one_via({**MINIMIST, "url": None}), 1, "an advisory has no GHSA url"),
        (
            one_via({**MINIMIST, "url": f"https://elsewhere.invalid/{CHILD_OUTPUT}"}),
            1,
            "an advisory has no GHSA url",
        ),
        (one_via(without(MINIMIST, "name")), 1, "an advisory has no package or severity"),
        (one_via(without(MINIMIST, "severity")), 1, "an advisory has no package or severity"),
        (one_via({**MINIMIST, "name": ""}), 1, "an advisory has no package or severity"),
        (
            one_via({**MINIMIST, "severity": "low"}),
            1,
            "one advisory and package with two severities",
        ),
        (report(), 1, "a findings exit with no findings in the report"),
    ],
)
def test_an_answer_that_cannot_be_trusted_raises_in_our_own_words(
    document: object, exit_code: int, problem: str
) -> None:
    with pytest.raises(ToolFailureError) as raised:
        read_npm_report(answered(document, exit_code))

    assert str(raised.value) == f"npm-audit failed: {problem} (exit code {exit_code})"
    assert raised.value.__context__ is None


@pytest.mark.parametrize("stdout", ["", f"{CHILD_OUTPUT} {{", "[" * 100_000])
def test_output_that_is_not_json_raises_without_chaining_the_parser_error(stdout: str) -> None:
    with pytest.raises(ToolFailureError) as raised:
        read_npm_report(ProcessResult(1, stdout, ""))

    assert str(raised.value) == "npm-audit failed: the report is not JSON (exit code 1)"
    assert raised.value.__context__ is None


COMMAND = [
    "npm",
    "audit",
    "--json",
    "--include=dev",
    "--include=optional",
    "--include=peer",
    "--registry=https://registry.npmjs.org/",
]


def test_the_whole_npm_command() -> None:
    assert build_npm_command() == COMMAND


class FakeNpm:
    """Real git; for npm, a report of `document`. Keeps what npm found in its directory."""

    def __init__(self, document: object = None, exit_code: int = 0) -> None:
        self.document = report() if document is None else document
        self.exit_code = exit_code
        self.audited: list[dict[str, bytes]] = []

    def __call__(self, command: Sequence[str], cwd: Path) -> ProcessResult:
        if command[0] == "git":
            return run(command, cwd)
        assert list(command) == COMMAND
        self.audited.append({each.name: each.read_bytes() for each in cwd.iterdir()})
        return answered(self.document, self.exit_code)


def test_the_npm_audit_runs_in_the_given_directory(tmp_path: Path) -> None:
    (tmp_path / "package.json").write_text("{}")
    npm = FakeNpm(FOUND, 1)

    assert audit_npm(tmp_path, npm) == (found("GHSA-xvch-5gv4-984h", "minimist", "critical"),)
    assert npm.audited == [{"package.json": b"{}"}]


MANIFEST = '{"name": "made-up"}\r\n'
LOCK = '{"name": "made-up", "description": "é"}\n'
NPM_FILES = {"web/package.json": MANIFEST, "web/package-lock.json": LOCK}


def git(root: Path, *arguments: str) -> str:
    identity = ["-c", "user.name=someone", "-c", "user.email=someone@example.invalid"]
    result = run(["git", *identity, *arguments], root)
    assert result.exit_code == 0, result.stderr
    return result.stdout.strip()


def commit(root: Path, files: dict[str, str | bytes]) -> str:
    """The id of a new commit holding exactly `files`."""
    if not (root / ".git").exists():
        git(root, "init", "--quiet")
    git(root, "rm", "-r", "--quiet", "--ignore-unmatch", ".")
    for name, content in files.items():
        (root / name).parent.mkdir(parents=True, exist_ok=True)
        (root / name).write_bytes(content.encode() if isinstance(content, str) else content)
    git(root, "add", "--all")
    git(root, "commit", "--quiet", "--allow-empty", "--message", "a commit")
    return git(root, "rev-parse", "HEAD")


def test_the_audit_of_a_commit_reads_its_files_and_not_the_working_tree(tmp_path: Path) -> None:
    old = commit(tmp_path, dict(NPM_FILES))
    commit(tmp_path, {"web/package.json": "{}", "web/package-lock.json": "{}"})
    npm = FakeNpm()

    assert audit_commit(tmp_path, old, npm, at_base=False) == ()

    assert npm.audited == [{"package.json": MANIFEST.encode(), "package-lock.json": LOCK.encode()}]


@pytest.mark.parametrize("present", NPM_FILES)
def test_a_missing_file_at_the_base_means_no_base_findings(tmp_path: Path, present: str) -> None:
    base = commit(tmp_path, {present: "{}"})
    npm = FakeNpm(FOUND, 1)

    assert audit_commit(tmp_path, base, npm, at_base=True) == ()
    assert npm.audited == []


@pytest.mark.parametrize("present", NPM_FILES)
def test_a_missing_file_at_head_is_never_skipped(tmp_path: Path, present: str) -> None:
    head = commit(tmp_path, {present: "{}"})
    npm = FakeNpm()

    with pytest.raises(ToolFailureError, match="^npm-audit failed: a dependency file is missing"):
        audit_commit(tmp_path, head, npm, at_base=False)

    assert npm.audited == []


@pytest.mark.parametrize("at_base", [True, False])
def test_a_file_that_is_not_utf_8_is_refused(tmp_path: Path, at_base: bool) -> None:
    head = commit(tmp_path, {**NPM_FILES, "web/package-lock.json": b"{} \xff"})
    npm = FakeNpm()

    with pytest.raises(ToolFailureError, match="^git failed: a dependency file is not UTF-8 text$"):
        audit_commit(tmp_path, head, npm, at_base=at_base)

    assert npm.audited == []


@pytest.mark.parametrize(
    ("word", "step"),
    [("ls-tree", "could not list"), ("cat-file", "could not read")],
)
def test_a_failed_git_command_is_not_a_missing_file(tmp_path: Path, word: str, step: str) -> None:
    base = commit(tmp_path, dict(NPM_FILES))

    def broken(command: Sequence[str], cwd: Path) -> ProcessResult:
        if word in command:
            return ProcessResult(128, CHILD_OUTPUT, CHILD_OUTPUT)
        return run(command, cwd)

    with pytest.raises(ToolFailureError) as raised:
        audit_commit(tmp_path, base, broken, at_base=True)

    assert str(raised.value) == f"git failed: {step} a dependency file (exit code 128)"


def test_the_reader_takes_any_paths_and_uses_neither_show_nor_a_textconv(tmp_path: Path) -> None:
    root, directory = tmp_path / "root", tmp_path / "out"
    root.mkdir()
    directory.mkdir()
    head = commit(root, {"uv.lock": "lock\n", "pyproject.toml": "project\n"})
    commands: list[str] = []

    def spy(command: Sequence[str], cwd: Path) -> ProcessResult:
        commands.append(command[1])
        return run(command, cwd)

    paths = ("uv.lock", "pyproject.toml")
    assert write_commit_files(root, head, paths, directory, spy)

    assert {each.name: each.read_text() for each in directory.iterdir()} == {
        "uv.lock": "lock\n",
        "pyproject.toml": "project\n",
    }
    assert set(commands) == {"ls-tree", "cat-file"}

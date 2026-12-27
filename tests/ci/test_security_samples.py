"""`scripts/security/samples.py`, through its entry functions: real git, a fake core and a fake
npm.

No gitleaks or Semgrep runs here: the fake core answers in the shape of the judge's lines. No npm
either."""

from __future__ import annotations

import json
import re
from collections.abc import Sequence
from datetime import date
from pathlib import Path

import pytest

from scripts.security.judge import Mode, Verdict
from scripts.security.process import ProcessResult, ToolFailureError, run
from scripts.security.samples import (
    AUDIT_PACKAGE,
    INSECURE,
    PIP_AUDIT_PACKAGE,
    PLACEHOLDER,
    PLANTED,
    RESOLVED,
    PlantedCode,
    PlantedKey,
    audit_self_check,
    self_check,
)

TODAY = date(2030, 1, 15)

# Built at run time, so that no scanner reads it here as real.
MARKER = "gitleaks" + ":allow"


def git(root: Path, *arguments: str) -> str:
    result = run(["git", *arguments], root)
    assert result.exit_code == 0, result.stderr
    return result.stdout.strip()


def caught(root: Path, planted: PlantedKey) -> str:
    """The judge's line for `planted` in the sample repository at `root`."""
    commit = git(root, "rev-parse", "HEAD")
    fingerprint = f"{commit}:{planted.path}:{planted.rule}:{planted.line}"
    return f"FAIL gitleaks rule {planted.rule} at fingerprint {fingerprint}: 1 of 1 not excused"


def catches_both(root: Path, mode: Mode, base: str | None) -> Verdict:
    return Verdict(False, tuple(caught(root, each) for each in PLANTED))


def caught_code(planted: PlantedCode) -> str:
    """The judge's line for the insecure line `planted`."""
    where = f"path {planted.path} lines {planted.line}"
    return f"FAIL semgrep rule {planted.rule} at {where}: 1 of 1 not excused"


def seeing(root: Path, mode: Mode, base: str | None) -> Verdict:
    """A core that is right about every sample repository."""
    if (root / RESOLVED.path).exists():
        return Verdict(False, (caught(root, RESOLVED),))
    if (root / PLACEHOLDER.path).exists():
        return Verdict(True, ())
    if (root / INSECURE[0].path).exists():
        return Verdict(False, tuple(map(caught_code, INSECURE)))
    return catches_both(root, mode, base)


def test_a_core_that_catches_both_keys_in_both_ranges_passes() -> None:
    calls: list[tuple[Path, Mode, str | None]] = []
    bases: list[str] = []
    _, marked = PLANTED

    def core(root: Path, mode: Mode, base: str | None) -> Verdict:
        if not (root / marked.path).exists():
            return seeing(root, mode, base)
        calls.append((root, mode, base))
        bases.append(git(root, "rev-parse", "HEAD~1"))
        assert git(root, "check-attr", "diff", "--", marked.path) == f"{marked.path}: diff: unset"
        assert MARKER in (root / marked.path).read_text().splitlines()[marked.line - 1]
        # Anything under `scripts/security/`, or the exceptions file, would widen the first range.
        assert git(root, "diff", "--name-only", "HEAD~1", "HEAD").splitlines() == [
            ".gitattributes",
            *sorted(each.path for each in PLANTED),
        ]
        assert git(root, "cat-file", "blob", "HEAD~1:security-exceptions.toml") == ""
        return catches_both(root, mode, base)

    self_check(core, run, TODAY)

    assert [(mode, base) for _, mode, base in calls] == [(Mode.CHANGE, bases[0]), (Mode.FULL, None)]
    assert not calls[0][0].exists()


def not_caught(path: str, range_: str) -> str:
    """What a self-check that did not catch the key in `path` says, over `range_`."""
    return (
        rf"^self-check failed: the planted key in {re.escape(path)} was not caught over {range_}$"
    )


def test_a_verdict_that_passes_is_not_caught() -> None:
    def core(root: Path, mode: Mode, base: str | None) -> Verdict:
        return Verdict(True, catches_both(root, mode, base).lines)

    with pytest.raises(ToolFailureError, match=not_caught("plain.txt", r"[0-9a-f]{40}\.\.HEAD")):
        self_check(core, run, TODAY)


@pytest.mark.parametrize("missing", PLANTED, ids=lambda each: each.path)
def test_a_missing_fingerprint_is_not_caught(missing: PlantedKey) -> None:
    def core(root: Path, mode: Mode, base: str | None) -> Verdict:
        other = tuple(caught(root, each) for each in PLANTED if each != missing)
        # None of these names the missing key: a longer line number, and a line that does not fail.
        near = (f"{caught(root, missing).split(': ')[0]}0: 1 of 1 not excused",)
        printed = (f"notice, {caught(root, missing)}",)
        return Verdict(False, (*other, *near, *printed))

    with pytest.raises(ToolFailureError, match=not_caught(missing.path, r"[0-9a-f]{40}\.\.HEAD")):
        self_check(core, run, TODAY)


@pytest.mark.parametrize(
    ("only", "missed"),
    [(Mode.CHANGE, "HEAD"), (Mode.FULL, r"[0-9a-f]{40}\.\.HEAD")],
    ids=["only the last commit", "only the history"],
)
def test_a_core_that_catches_the_keys_in_one_range_only_is_not_enough(
    only: Mode, missed: str
) -> None:
    def core(root: Path, mode: Mode, base: str | None) -> Verdict:
        return catches_both(root, mode, base) if mode is only else Verdict(False, ())

    with pytest.raises(ToolFailureError, match=not_caught("plain.txt", missed)):
        self_check(core, run, TODAY)


def test_a_tool_failure_of_the_core_is_not_a_caught_key() -> None:
    failure = ToolFailureError("gitleaks", "it wrote to stderr", 0)
    roots: list[Path] = []

    def core(root: Path, mode: Mode, base: str | None) -> Verdict:
        roots.append(root)
        raise failure

    with pytest.raises(ToolFailureError) as raised:
        self_check(core, run, TODAY)

    assert raised.value is failure
    assert not roots[0].exists()


@pytest.mark.parametrize(
    "word", ["init", "add", "commit", "rev-parse", "checkout", "ls-files", "show", "ls-tree"]
)
def test_a_failed_git_command_raises_without_what_git_printed(word: str) -> None:
    def broken(command: Sequence[str], cwd: Path) -> ProcessResult:
        if word in command:
            return ProcessResult(128, "what-git-printed", "what-git-printed")
        return run(command, cwd)

    with pytest.raises(ToolFailureError, match=r"^git failed: could not .*\(exit code 128\)$"):
        self_check(seeing, broken, TODAY)


def test_the_resolution_adds_the_key_in_a_merge_of_two_parents_after_another_file() -> None:
    seen: list[str | None] = []

    def core(root: Path, mode: Mode, base: str | None) -> Verdict:
        if (root / RESOLVED.path).exists():
            seen.append(base)
            assert len(git(root, "show", "-s", "--format=%P").split()) == 2
            changed = git(root, "show", "--remerge-diff", "--name-only", "--format=").split()
            assert changed == ["another.txt", RESOLVED.path]
            assert RESOLVED.line != 1
            assert len((root / RESOLVED.path).read_text().splitlines()) == RESOLVED.line
        return seeing(root, mode, base)

    self_check(core, run, TODAY)

    assert [each is None for each in seen] == [False, True]


def test_the_clean_merge_holds_a_placeholder_excused_for_thirty_days_from_today() -> None:
    seen: list[str | None] = []

    def core(root: Path, mode: Mode, base: str | None) -> Verdict:
        if (root / PLACEHOLDER.path).exists():
            seen.append(base)
            assert git(root, "show", "--remerge-diff", "--name-only", "--format=") == ""
            assert "expires = 2030-02-14" in (root / "security-exceptions.toml").read_text()
            if base is not None:
                # The base is on the branch that was merged in, so the range ends at the merge.
                assert git(root, "rev-parse", "HEAD^2") == base
        return seeing(root, mode, base)

    self_check(core, run, TODAY)

    assert [each is None for each in seen] == [False, True]


@pytest.mark.parametrize("mode_missed", list(Mode))
def test_a_key_added_resolving_a_merge_and_not_caught_fails(mode_missed: Mode) -> None:
    def core(root: Path, mode: Mode, base: str | None) -> Verdict:
        if (root / RESOLVED.path).exists() and mode is mode_missed:
            return Verdict(False, ())
        return seeing(root, mode, base)

    with pytest.raises(ToolFailureError, match=r"the planted key in resolved\.txt was not caught"):
        self_check(core, run, TODAY)


@pytest.mark.parametrize(
    "wrong", [Verdict(False, ()), Verdict(True, ("FAIL made up",))], ids=["failed", "a FAIL line"]
)
def test_a_clean_merge_that_reports_a_finding_fails(wrong: Verdict) -> None:
    def core(root: Path, mode: Mode, base: str | None) -> Verdict:
        return wrong if (root / PLACEHOLDER.path).exists() else seeing(root, mode, base)

    with pytest.raises(
        ToolFailureError,
        match=r"^self-check failed: the clean merge of an excepted placeholder failed over ",
    ):
        self_check(core, run, TODAY)


@pytest.mark.parametrize(
    ("branch", "problem"),
    [
        ("side", "the sample merge did not stop on a conflict"),
        ("main", "the sample merge is not a clean merge of its base"),
    ],
)
def test_a_sample_merge_that_did_not_happen_is_a_broken_sample(branch: str, problem: str) -> None:
    def skipping(command: Sequence[str], cwd: Path) -> ProcessResult:
        if "merge" in command and command[-1] == branch:
            return ProcessResult(0, "", "")
        return run(command, cwd)

    with pytest.raises(ToolFailureError) as raised:
        self_check(seeing, skipping, TODAY)

    assert str(raised.value) == f"self-check failed: {problem}"


def test_the_insecure_samples_are_committed_over_an_empty_base_and_scanned_in_both_modes() -> None:
    calls: list[tuple[Mode, str | None]] = []
    bases: list[str] = []
    python, typescript = INSECURE

    def core(root: Path, mode: Mode, base: str | None) -> Verdict:
        if not (root / python.path).exists():
            return seeing(root, mode, base)
        calls.append((mode, base))
        bases.append(git(root, "rev-parse", "HEAD~1"))
        # Anything under `scripts/security/`, or the exceptions file, would widen the first run.
        assert git(root, "diff", "--name-only", "HEAD~1", "HEAD").splitlines() == [
            python.path,
            typescript.path,
        ]
        marked = []
        for planted in INSECURE:
            lines = (root / planted.path).read_text().split("\n")
            line = lines[planted.line - 1]
            assert lines.count(line) == 1
            marked.append("no" + "sem" + "grep" in line)
        assert sorted(marked) == [False, True]
        return seeing(root, mode, base)

    self_check(core, run, TODAY)

    assert python.path.startswith("app/") and python.path.endswith(".py")
    assert typescript.path.startswith("web/src/") and typescript.path.endswith(".ts")
    assert calls == [(Mode.CHANGE, bases[0]), (Mode.FULL, None)]


@pytest.mark.parametrize("mode_missed", list(Mode))
@pytest.mark.parametrize("missing", INSECURE, ids=lambda each: each.path)
def test_an_insecure_sample_that_is_not_caught_fails(
    missing: PlantedCode, mode_missed: Mode
) -> None:
    def core(root: Path, mode: Mode, base: str | None) -> Verdict:
        verdict = seeing(root, mode, base)
        if not (root / missing.path).exists() or mode is not mode_missed:
            return verdict
        line = caught_code(missing)
        others = tuple(each for each in verdict.lines if each != line)
        # None of these names the missing line: a longer line number, another rule and a line
        # that does not fail.
        near = (
            line.replace(f"lines {missing.line}:", f"lines {missing.line}0:"),
            line.replace(f"rule {missing.rule}", f"rule {missing.rule}-other"),
            f"forgiven, already at the base: {line.removeprefix('FAIL ')}",
        )
        return Verdict(False, (*others, *near))

    over = r"[0-9a-f]{40}\.\.HEAD" if mode_missed is Mode.CHANGE else "HEAD"
    step = f"the insecure line in {re.escape(missing.path)} was not caught over {over}"
    expected = f"^self-check failed: {step}$"
    with pytest.raises(ToolFailureError, match=expected):
        self_check(core, run, TODAY)


def test_insecure_samples_in_a_verdict_that_passes_are_not_caught() -> None:
    def core(root: Path, mode: Mode, base: str | None) -> Verdict:
        verdict = seeing(root, mode, base)
        insecure = (root / INSECURE[0].path).exists()
        return Verdict(True, verdict.lines) if insecure else verdict

    with pytest.raises(ToolFailureError, match=r"the insecure line in app/.* was not caught"):
        self_check(core, run, TODAY)


class FakeAudits:
    """npm reports `severity` for `package`, or nothing without one; pip-audit reports an advisory
    for `python_package`, or nothing without one. Keeps the files each was shown."""

    def __init__(
        self,
        severity: str | None = "critical",
        package: str = AUDIT_PACKAGE,
        python_package: str | None = PIP_AUDIT_PACKAGE,
    ) -> None:
        self.severity = severity
        self.package = package
        self.python_package = python_package
        self.shown: list[tuple[Path, object, object]] = []
        self.python_shown: list[tuple[str, Path, Path]] = []

    def __call__(self, command: Sequence[str], cwd: Path) -> ProcessResult:
        if Path(command[0]).name == "pip-audit":
            return self.pip_audit(command)
        assert list(command[:2]) == ["npm", "audit"]
        manifest = json.loads((cwd / "package.json").read_text())
        lock = json.loads((cwd / "package-lock.json").read_text())
        self.shown.append((cwd, manifest, lock))
        vulnerabilities = {}
        if self.severity is not None:
            advisory = {
                "name": self.package,
                "url": "https://github.com/advisories/GHSA-aaaa-bbbb-cccc",
                "severity": self.severity,
            }
            vulnerabilities[self.package] = {"name": self.package, "via": [advisory]}
        document = {
            "vulnerabilities": vulnerabilities,
            "metadata": {"dependencies": {"total": 1}},
        }
        return ProcessResult(1 if vulnerabilities else 0, json.dumps(document), "")

    def pip_audit(self, command: Sequence[str]) -> ProcessResult:
        requirements = Path(command[command.index("-r") + 1])
        line = requirements.read_text()
        cache = Path(command[command.index("--cache-dir") + 1])
        self.python_shown.append((line, requirements, cache))
        name, version = line.split()[0].split("==")
        found = [{"id": "PYSEC-0000-1"}]
        vulns = found if self.python_package == name else []
        dependencies = [{"name": name, "version": version, "vulns": vulns}]
        # A report about another package than the one asked for, when the case says so.
        if self.python_package not in (name, None):
            dependencies.append({"name": self.python_package, "version": version, "vulns": found})
        code = 0 if self.python_package is None else 1
        return ProcessResult(code, json.dumps({"dependencies": dependencies}), "")


@pytest.fixture
def tools(tmp_path: Path) -> Path:
    binary = tmp_path / "pip-audit" / "bin" / "pip-audit"
    binary.parent.mkdir(parents=True)
    binary.write_text("")
    return tmp_path


@pytest.mark.parametrize("severity", ["critical", "high"])
def test_audits_that_fail_both_sample_packages_are_caught(tools: Path, severity: str) -> None:
    fake = FakeAudits(severity)

    audit_self_check(tools, fake, TODAY)

    ((directory, manifest, lock),) = fake.shown
    assert isinstance(manifest, dict) and isinstance(lock, dict)
    # A dev dependency in both, so that the self-check proves dev packages are covered.
    assert list(manifest["devDependencies"]) == [AUDIT_PACKAGE]
    assert "dependencies" not in manifest
    assert lock["packages"][""] == manifest
    assert lock["packages"][f"node_modules/{AUDIT_PACKAGE}"]["dev"] is True
    assert not directory.exists()
    ((line, requirements, cache),) = fake.python_shown
    assert re.fullmatch(rf"{PIP_AUDIT_PACKAGE}==[0-9.]+ --hash=sha256:[0-9a-f]{{64}}\n", line)
    assert not requirements.exists() and not cache.parent.exists()


@pytest.mark.parametrize(
    ("severity", "package"),
    [(None, AUDIT_PACKAGE), ("moderate", AUDIT_PACKAGE), ("critical", f"{AUDIT_PACKAGE}-other")],
    ids=["nothing found", "only printed", "another package"],
)
def test_an_audit_that_does_not_fail_the_sample_package_is_not_caught(
    tools: Path, severity: str | None, package: str
) -> None:
    expected = "^self-check failed: the vulnerable npm package was not caught$"

    with pytest.raises(ToolFailureError, match=expected):
        audit_self_check(tools, FakeAudits(severity, package), TODAY)


@pytest.mark.parametrize(
    ("python_package", "expected"),
    [
        (None, "self-check failed: the vulnerable Python package was not caught"),
        # The report does not cover what was asked: the parser's side refuses it first.
        ("another", "pip-audit failed: the reports do not cover exactly the exported packages"),
    ],
    ids=["nothing found", "another package"],
)
def test_a_pip_audit_that_does_not_fail_the_sample_package_is_not_caught(
    tools: Path, python_package: str | None, expected: str
) -> None:
    with pytest.raises(ToolFailureError, match=f"^{expected}$"):
        audit_self_check(tools, FakeAudits(python_package=python_package), TODAY)


@pytest.mark.parametrize("tool", ["npm", "pip-audit"])
def test_a_failed_audit_is_not_a_caught_package(tools: Path, tool: str) -> None:
    def broken(command: Sequence[str], cwd: Path) -> ProcessResult:
        if Path(command[0]).name == tool:
            return ProcessResult(1, "{}", "")
        return FakeAudits()(command, cwd)

    failed = "npm-audit" if tool == "npm" else "pip-audit"
    with pytest.raises(ToolFailureError, match=f"^{failed} failed: "):
        audit_self_check(tools, broken, TODAY)

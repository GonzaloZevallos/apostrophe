"""`scripts/security/leaks.py` and `process.py`, with a fake runner: no network, no gitleaks.

Every recorded report is invented: a commit id of one repeated digit, a made-up rule name."""

from __future__ import annotations

import json
import sys
from collections.abc import Sequence
from pathlib import Path

import pytest

from scripts.security.exceptions import FingerprintLocation, Tool, load_exceptions
from scripts.security.judge import Finding
from scripts.security.leaks import build_command, find_leaks, read_outcome
from scripts.security.process import ProcessResult, ToolFailureError, cleaned_environment, run

BASE = "2" * 40
OPTIONS = "--text --no-textconv --no-ext-diff --src-prefix=a/ --dst-prefix=b/ --no-color --root"


@pytest.mark.parametrize("log_range", ["HEAD", f"{BASE}..HEAD"])
def test_the_whole_command_for_a_range(log_range: str) -> None:
    command = build_command(Path("/tools/gitleaks"), log_range, Path("/scratch/report.json"))

    assert command == [
        "/tools/gitleaks",
        "git",
        "--ignore-gitleaks-allow",
        "--redact=100",
        "--no-banner",
        "--log-level",
        "error",
        "--exit-code",
        "10",
        "--report-format",
        "json",
        "--report-path",
        "/scratch/report.json",
        "--log-opts",
        f"{OPTIONS} {log_range}",
    ]


def test_the_cleaned_environment_drops_git_and_gitleaks_variables_and_pins_five() -> None:
    inherited = {
        "PATH": "/usr/bin",
        "GITHUB_SHA": "kept",
        "GIT_DIR": "/elsewhere",
        "GIT_CONFIG_COUNT": "1",
        "GIT_CONFIG_GLOBAL": "/home/someone/.gitconfig",
        "GIT_NO_REPLACE_OBJECTS": "0",
        "GITLEAKS_CONFIG": "permissive.toml",
        "GITLEAKS_CONFIG_TOML": "[allowlist]",
    }

    assert cleaned_environment(inherited) == {
        "PATH": "/usr/bin",
        "GITHUB_SHA": "kept",
        "GIT_CONFIG_GLOBAL": "/dev/null",
        "GIT_CONFIG_NOSYSTEM": "1",
        "GIT_NO_REPLACE_OBJECTS": "1",
        "npm_config_userconfig": "/dev/null",
        "npm_config_globalconfig": "/dev/null/npmrc",
    }


def test_the_cleaned_environment_keeps_only_where_files_live_of_npm_uv_and_pip() -> None:
    kept = {
        "NPM_CONFIG_CACHE": "/caches/npm-upper",
        "npm_config_cache": "/caches/npm",
        "UV_CACHE_DIR": "/caches/uv",
        "UV_PYTHON_INSTALL_DIR": "/pythons",
    }
    dropped = {
        "NPM_CONFIG_REGISTRY": "http://elsewhere.invalid",
        "npm_config_omit": "dev",
        "Npm_Config_Audit_Level": "critical",
        "NPM_CONFIG_USERCONFIG": "/home/someone/.npmrc",
        "UV_INDEX_URL": "http://elsewhere.invalid",
        "PIP_INDEX_URL": "http://elsewhere.invalid",
    }

    cleaned = cleaned_environment({**kept, **dropped})

    assert {name: cleaned[name] for name in kept} == kept
    assert not set(dropped) & set(cleaned)
    assert cleaned["npm_config_userconfig"] == "/dev/null"


def test_the_real_runner_applies_the_cleaned_environment_in_the_given_directory(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("GITLEAKS_CONFIG", "permissive.toml")
    script = (
        "import os; print(os.getcwd()); print('GITLEAKS_CONFIG' in os.environ);"
        "print(os.environ['GIT_CONFIG_NOSYSTEM'])"
    )

    result = run([sys.executable, "-c", script], tmp_path)

    assert result.exit_code == 0
    assert result.stdout.splitlines() == [str(tmp_path.resolve()), "False", "1"]


def test_the_real_runner_survives_output_that_is_not_utf_8(tmp_path: Path) -> None:
    script = (
        "import sys; sys.stdout.buffer.write(b'o\\xff'); sys.stderr.buffer.write(b'e\\xfe');"
        "sys.exit(3)"
    )

    result = run([sys.executable, "-c", script], tmp_path)

    assert (result.exit_code, result.stdout, result.stderr) == (3, "o�", "e�")


def test_a_program_that_cannot_start_is_a_tool_failure_with_nothing_attached(
    tmp_path: Path,
) -> None:
    with pytest.raises(ToolFailureError) as raised:
        run([str(tmp_path / "absent-tool")], tmp_path)

    assert str(raised.value) == "absent-tool failed: could not start"
    assert raised.value.__cause__ is None
    assert raised.value.__context__ is None


def test_the_repr_of_a_result_hides_the_output() -> None:
    result = ProcessResult(1, "printed-out", "printed-err")

    assert repr(result) == "ProcessResult(exit_code=1)"


COMMIT = "1" * 40
RULE = "made-up-rule"
# Stands for what a child might print: no message may carry it.
CHILD_OUTPUT = "what-the-child-printed"


def _entry(file: str = "dir/a.txt", rule: str = RULE, line: int = 3) -> dict[str, object]:
    return {
        "RuleID": rule,
        "File": file,
        "StartLine": line,
        "Commit": COMMIT,
        "Secret": "REDACTED",
        "Match": "REDACTED",
        "Fingerprint": f"{COMMIT}:{file}:{rule}:{line}",
    }


def _written(tmp_path: Path, content: str | bytes) -> Path:
    report = tmp_path / "report.json"
    report.write_bytes(content.encode() if isinstance(content, str) else content)
    return report


def _result(exit_code: int, stderr: str = "") -> ProcessResult:
    return ProcessResult(exit_code, CHILD_OUTPUT, stderr)


def _assert_tells_nothing(failure: ToolFailureError) -> None:
    assert str(failure).startswith("gitleaks failed: ")
    assert CHILD_OUTPUT not in str(failure)
    assert failure.__cause__ is None
    assert failure.__context__ is None


def test_exit_0_with_an_empty_list_is_no_findings(tmp_path: Path) -> None:
    assert read_outcome(_result(0), _written(tmp_path, "[]")) == ()


def test_exit_10_gives_one_finding_for_each_entry_of_the_report(tmp_path: Path) -> None:
    report = _written(tmp_path, json.dumps([_entry(), _entry(), _entry("b.txt", line=1)]))
    location = FingerprintLocation(f"{COMMIT}:dir/a.txt:{RULE}:3")

    assert read_outcome(_result(10, stderr=" \n"), report) == (
        Finding(Tool.GITLEAKS, RULE, location),
        Finding(Tool.GITLEAKS, RULE, location),
        Finding(Tool.GITLEAKS, RULE, FingerprintLocation(f"{COMMIT}:b.txt:{RULE}:1")),
    )


ONE = json.dumps([_entry()])


@pytest.mark.parametrize(
    ("exit_code", "stderr", "content", "problem"),
    [
        (1, "", ONE, "unexpected exit status (exit code 1)"),
        (126, "", "[]", "unexpected exit status (exit code 126)"),
        (-9, "", "[]", "unexpected exit status (exit code -9)"),
        (0, CHILD_OUTPUT, "[]", "it wrote to stderr (exit code 0)"),
        (10, CHILD_OUTPUT, ONE, "it wrote to stderr (exit code 10)"),
        (0, "", None, "the report is missing or unreadable (exit code 0)"),
        (10, "", f"[{CHILD_OUTPUT}", "the report is missing or unreadable (exit code 10)"),
        (10, "", b"\xff\xfe", "the report is missing or unreadable (exit code 10)"),
        (10, "", "[" * 100_000, "the report is missing or unreadable (exit code 10)"),
        (0, "", "null", "the report is not a list (exit code 0)"),
        (10, "", json.dumps(_entry()), "the report is not a list (exit code 10)"),
        (0, "", ONE, "a clean exit with findings in the report (exit code 0)"),
        (10, "", "[]", "a leak exit with no findings in the report (exit code 10)"),
    ],
)
def test_any_other_outcome_is_a_tool_failure(
    tmp_path: Path, exit_code: int, stderr: str, content: str | bytes | None, problem: str
) -> None:
    report = tmp_path / "report.json" if content is None else _written(tmp_path, content)

    with pytest.raises(ToolFailureError) as raised:
        read_outcome(_result(exit_code, stderr), report)

    assert str(raised.value) == f"gitleaks failed: {problem}"
    _assert_tells_nothing(raised.value)


@pytest.mark.parametrize(
    ("entry", "problem"),
    [
        (CHILD_OUTPUT, "is not an object"),
        ({"Fingerprint": f"{COMMIT}:a:{RULE}:1"}, "has no usable rule"),
        ({**_entry(), "RuleID": 7}, "has no usable rule"),
        (_entry(rule=" "), "has no usable rule"),
        (_entry(rule="made:up"), "has no usable rule"),
        ({"RuleID": RULE}, "has no usable fingerprint"),
        ({**_entry(), "Fingerprint": None}, "has no usable fingerprint"),
        ({**_entry(), "Fingerprint": f"a.txt:{RULE}:1"}, "has no usable fingerprint"),
        ({**_entry(), "Fingerprint": f"{COMMIT}::{RULE}:1"}, "has no usable fingerprint"),
        ({**_entry(), "Fingerprint": f"{COMMIT}:a\nb:{RULE}:1"}, "has no usable fingerprint"),
        ({**_entry(), "Fingerprint": f"{COMMIT}:a:other-rule:1"}, "has no usable fingerprint"),
        ({**_entry(), "Fingerprint": f"{COMMIT}:a:{RULE}:x"}, "has no usable fingerprint"),
    ],
)
def test_a_finding_without_the_expected_fields_is_named_by_its_position_only(
    tmp_path: Path, entry: object, problem: str
) -> None:
    report = _written(tmp_path, json.dumps([_entry(), entry]))

    with pytest.raises(ToolFailureError) as raised:
        read_outcome(_result(10), report)

    assert str(raised.value) == f"gitleaks failed: finding 2 of the report {problem} (exit code 10)"
    _assert_tells_nothing(raised.value)


@pytest.mark.parametrize("file", ["dir/a.txt", "d ir/a:b c.txt"])
def test_a_finding_written_as_an_exception_entry_loads_with_the_same_location(
    tmp_path: Path, file: str
) -> None:
    (finding,) = read_outcome(_result(10), _written(tmp_path, json.dumps([_entry(file)])))
    assert isinstance(finding.location, FingerprintLocation)
    written = "\n".join(
        [
            "[[exception]]",
            f"tool = {json.dumps(finding.tool)}",
            f"rule = {json.dumps(finding.rule)}",
            'reason = "invented"',
            "expires = 2030-01-01",
            f"fingerprint = {json.dumps(finding.location.fingerprint)}",
        ]
    )

    (entry,) = load_exceptions(written)

    assert entry.location == finding.location


class FakeRunner:
    """Answers as gitleaks would, writing `content` where the command says the report goes."""

    def __init__(self, exit_code: int = 0, content: str | None = "[]", stderr: str = "") -> None:
        self.exit_code = exit_code
        self.content = content
        self.stderr = stderr
        self.calls: list[tuple[list[str], Path]] = []
        self.report = Path()

    def __call__(self, command: Sequence[str], cwd: Path) -> ProcessResult:
        self.calls.append((list(command), cwd))
        self.report = Path(command[command.index("--report-path") + 1])
        assert not self.report.exists()
        assert self.report.parent.is_dir()
        if self.content is not None:
            self.report.write_text(self.content)
        return ProcessResult(self.exit_code, CHILD_OUTPUT, self.stderr)


@pytest.fixture
def scanned(tmp_path: Path) -> Path:
    """A scanned root with the installed binary beside it, not inside."""
    root = tmp_path / "root"
    root.mkdir()
    (tmp_path / "tools").mkdir()
    (tmp_path / "tools" / "gitleaks").write_text("")
    return root


@pytest.mark.parametrize("log_range", ["HEAD", f"{BASE}..HEAD"])
def test_gitleaks_runs_from_the_tools_directory_in_the_scanned_root(
    scanned: Path, log_range: str
) -> None:
    runner = FakeRunner(10, ONE)
    tools = scanned.parent / "tools"

    findings = find_leaks(scanned, tools, log_range, runner)

    assert len(findings) == 1
    ((command, cwd),) = runner.calls
    assert cwd == scanned.resolve()
    assert command == build_command(tools.resolve() / "gitleaks", log_range, runner.report)
    assert not runner.report.is_relative_to(scanned)


def test_relative_directories_are_made_absolute(
    scanned: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    tools = scanned.parent / "tools"
    monkeypatch.chdir(tools)
    runner = FakeRunner()

    find_leaks(Path("../root"), Path("."), "HEAD", runner)

    ((command, cwd),) = runner.calls
    assert command[0] == str(tools.resolve() / "gitleaks")
    assert cwd == scanned.resolve()


@pytest.mark.parametrize(
    "log_range",
    [
        "",
        "..HEAD",
        "2222222..HEAD",
        "master..HEAD",
        f"{'A' * 40}..HEAD",
        "HEAD --all",
        f"{BASE}..HEAD -m",
        "HEAD\n",
        f"{BASE}..HEAD\n",
    ],
)
def test_any_other_range_is_refused_before_a_process_starts(scanned: Path, log_range: str) -> None:
    runner = FakeRunner()

    with pytest.raises(ToolFailureError) as raised:
        find_leaks(scanned, scanned.parent / "tools", log_range, runner)

    assert str(raised.value) == (
        "gitleaks failed: the range must be HEAD or a full commit id followed by ..HEAD"
    )
    assert runner.calls == []


def test_a_missing_binary_is_a_failure_that_names_the_installer(scanned: Path) -> None:
    runner = FakeRunner()

    with pytest.raises(ToolFailureError) as raised:
        find_leaks(scanned, scanned, "HEAD", runner)

    assert str(raised.value) == (
        "gitleaks failed: no binary in the tools directory, "
        "install it with scripts/security/install.sh"
    )
    assert runner.calls == []


@pytest.mark.parametrize("name", [".gitleaksignore", ".gitleaks.toml"])
def test_a_native_ignore_file_in_the_root_stops_the_scan(scanned: Path, name: str) -> None:
    (scanned / name).write_text("")
    runner = FakeRunner()

    with pytest.raises(ToolFailureError) as raised:
        find_leaks(scanned, scanned.parent / "tools", "HEAD", runner)

    assert str(raised.value) == f"gitleaks failed: {name} exists in the scanned root"
    assert runner.calls == []


@pytest.mark.parametrize(
    ("exit_code", "content", "stderr"),
    [(0, "[]", ""), (10, ONE, ""), (1, "[]", ""), (0, None, ""), (0, "[]", CHILD_OUTPUT)],
)
def test_the_report_is_gone_after_success_and_after_failure(
    scanned: Path, exit_code: int, content: str | None, stderr: str
) -> None:
    runner = FakeRunner(exit_code, content, stderr)

    try:
        find_leaks(scanned, scanned.parent / "tools", "HEAD", runner)
    except ToolFailureError as failure:
        _assert_tells_nothing(failure)

    assert len(runner.calls) == 1
    assert not runner.report.parent.exists()

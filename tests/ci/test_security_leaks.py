"""`scripts/security/leaks.py`, `merges.py` and `process.py`, with a fake runner: no network, no
gitleaks. Real git runs for the merge driver pin and for the repository of merge lines.

Every recorded report is invented: a commit id of one repeated digit, a made-up rule name."""

from __future__ import annotations

import json
import os
import subprocess
import sys
from collections.abc import Sequence
from pathlib import Path

import pytest

from scripts.security.exceptions import FingerprintLocation, Tool, load_exceptions
from scripts.security.judge import Finding
from scripts.security.leaks import (
    build_command,
    build_merge_log_command,
    find_leaks,
    read_outcome,
)
from scripts.security.merges import AddedLine, added_lines
from scripts.security.process import (
    ProcessResult,
    Runner,
    ToolFailureError,
    cleaned_environment,
    run,
)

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
        f"{OPTIONS} --no-merges {log_range}",
    ]


@pytest.mark.parametrize("log_range", ["HEAD", f"{BASE}..HEAD"])
def test_the_whole_command_that_reads_the_merges(log_range: str) -> None:
    assert build_merge_log_command(log_range) == [
        "git",
        "-c",
        "core.quotePath=false",
        "log",
        "--merges",
        "--remerge-diff",
        "--unified=0",
        *OPTIONS.split(),
        "--format=merge %H",
        log_range,
    ]


def test_the_cleaned_environment_drops_git_and_scanner_variables_and_pins_eight() -> None:
    inherited = {
        "PATH": "/usr/bin",
        "GITHUB_SHA": "kept",
        "GIT_DIR": "/elsewhere",
        "GIT_CONFIG_COUNT": "1",
        "GIT_CONFIG_GLOBAL": "/home/someone/.gitconfig",
        "GIT_NO_REPLACE_OBJECTS": "0",
        "GITLEAKS_CONFIG": "permissive.toml",
        "GITLEAKS_CONFIG_TOML": "[allowlist]",
        "SEMGREP_RULES": "p/permissive",
        "SEMGREP_APP_TOKEN": "a-token",
    }

    assert cleaned_environment(inherited) == {
        "PATH": "/usr/bin",
        "GITHUB_SHA": "kept",
        "GIT_CONFIG_GLOBAL": "/dev/null",
        "GIT_CONFIG_NOSYSTEM": "1",
        "GIT_NO_REPLACE_OBJECTS": "1",
        "GIT_CONFIG_COUNT": "1",
        "GIT_CONFIG_KEY_0": "merge.regen.driver",
        "GIT_CONFIG_VALUE_0": "git merge-file %A %O %B",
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
    """Answers as git and gitleaks would, writing `content` where the command says the report
    goes. `calls` holds the gitleaks runs and `git_calls` the others."""

    def __init__(
        self,
        exit_code: int = 0,
        content: str | None = "[]",
        stderr: str = "",
        *,
        rev_list: ProcessResult | None = None,
        log: ProcessResult | None = None,
        tree: tuple[int, str] = (0, "[]"),
        tree_git: ProcessResult | None = None,
    ) -> None:
        self.exit_code = exit_code
        self.content = content
        self.stderr = stderr
        self.rev_list = rev_list or ProcessResult(0, "", "")
        self.log = log or ProcessResult(0, "", "")
        self.tree = tree
        self.tree_git = tree_git
        self.calls: list[tuple[list[str], Path]] = []
        self.git_calls: list[list[str]] = []
        self.report = Path()
        # What the commit of merge lines held when gitleaks was run over it.
        self.files: dict[str, str] = {}

    def __call__(self, command: Sequence[str], cwd: Path) -> ProcessResult:
        in_the_tree = cwd.name == "tree"
        if command[0] == "git":
            if in_the_tree:
                return self.tree_git or run(command, cwd)
            self.git_calls.append(list(command))
            return self.rev_list if command[1] == "rev-list" else self.log
        self.calls.append((list(command), cwd))
        self.report = Path(command[command.index("--report-path") + 1])
        assert not self.report.exists()
        assert self.report.parent.is_dir()
        if in_the_tree:
            names = run(["git", "ls-tree", "-r", "-z", "--name-only", "HEAD"], cwd).stdout
            self.files = {
                name: run(["git", "show", f"HEAD:{name}"], cwd).stdout
                for name in names.split("\0")
                if name
            }
            assert not self.report.is_relative_to(cwd)
            exit_code, content = self.tree
            self.report.write_text(content)
            return ProcessResult(exit_code, CHILD_OUTPUT, "")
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
    assert runner.git_calls == []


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


MERGE = "3" * 40
OTHER = "4" * 40
# In the shape git 2.53 prints, with invented content that looks like headers.
RECORDED = "\n".join(
    [
        f"merge {OTHER}",
        f"merge {MERGE}",
        "",
        "diff --git a/gone.txt b/gone.txt",
        "remerge CONFLICT (modify/delete): gone.txt deleted in 1111111 (x) and modified.",
        "diff --git a/mode.sh b/mode.sh",
        "old mode 100644",
        "new mode 100755",
        "diff --git a/my file ñ.txt b/my file ñ.txt",
        "remerge warning: Cannot merge binary files: b.dat (1111111 (x) vs. 2222222 (x))",
        "remerge CONFLICT (content): Merge conflict in my file ñ.txt",
        "index 99fcddc..718629c 100644",
        "--- a/my file ñ.txt\t",
        "+++ b/my file ñ.txt\t",
        "@@ -2,2 +2,3 @@ heading",
        "-<<<<<<< 1111111 (x)",
        "->>>>>>> 2222222 (x)",
        "+++ b/looks",
        "+@@ -1 +1 @@",
        "+form\x0cfeed\r",
        "diff --git a/gone b/gone",
        "deleted file mode 100644",
        "index af8a489..0000000",
        "--- a/gone",
        "+++ /dev/null",
        "@@ -1 +0,0 @@",
        "-merge " + "5" * 40,
        "diff --git a/dir/new b/dir/new",
        "new file mode 100644",
        "index 0000000..8ba3a16",
        "--- /dev/null",
        "+++ b/dir/new",
        "@@ -0,0 +7 @@",
        "+last",
        "\\ No newline at end of file",
        "",
    ]
)


def test_the_added_lines_of_a_recorded_log_have_their_merge_path_and_line() -> None:
    assert added_lines(RECORDED) == (
        AddedLine(MERGE, "my file ñ.txt", 2, "++ b/looks"),
        AddedLine(MERGE, "my file ñ.txt", 3, "@@ -1 +1 @@"),
        AddedLine(MERGE, "my file ñ.txt", 4, "form\x0cfeed\r"),
        AddedLine(MERGE, "dir/new", 7, "last"),
    )


def test_context_between_joined_hunks_moves_the_line_number() -> None:
    log = f"merge {MERGE}\ndiff --git a/a b/a\n+++ b/a\n@@ -1,2 +1,3 @@\n+x\n kept\n+y\n-z\n"

    assert [(each.line, each.text) for each in added_lines(log)] == [(1, "x"), (3, "y")]


def test_the_repr_of_an_added_line_hides_its_text() -> None:
    assert CHILD_OUTPUT not in repr(AddedLine(MERGE, "a", 1, CHILD_OUTPUT))


def _file(header: str, hunk: str = "@@ -0,0 +1 @@\n+x\n") -> str:
    return f"merge {MERGE}\ndiff --git a/a b/a\n{header}\n{hunk}"


UNKNOWN = "holds text the scan does not recognise"
MISMATCH = "holds a hunk that does not match its counts"
NO_FILE = "names a path that cannot be a file of the repository"


@pytest.mark.parametrize(
    ("log", "problem"),
    [
        (CHILD_OUTPUT, UNKNOWN),
        (_file(CHILD_OUTPUT), UNKNOWN),
        (_file("+++ c/a"), UNKNOWN),
        (_file("Binary files a/a and b/a differ"), UNKNOWN),
        (_file('+++ "b/a\\tb"'), "names a path git quotes"),
        (_file("+++ b/a\ufffd"), "names a path that is not UTF-8"),
        (_file("+++ b/../a"), NO_FILE),
        (_file("+++ b//a"), NO_FILE),
        (_file("+++ /dev/null"), "holds added lines of no file"),
        (_file("+++ b/a", "@@ -0,0 +1 @@\n" + CHILD_OUTPUT), MISMATCH),
        (_file("+++ b/a", "@@ -0,0 +1 @@\n-x\n"), MISMATCH),
        (_file("+++ b/a", "@@ -0,0 +2 @@\n+x\n+y\n+z\n"), UNKNOWN),
        (_file("+++ b/a", "@@ -0,0 +1,2 @@\n+x"), "ends inside a hunk"),
    ],
)
def test_a_log_the_parser_cannot_read_is_a_failure_that_quotes_none_of_it(
    log: str, problem: str
) -> None:
    with pytest.raises(ToolFailureError) as raised:
        added_lines(log)

    assert str(raised.value) == f"git failed: the merge log {problem}"


def _log(*paths: str) -> ProcessResult:
    """A merge that added the line `key` as line 3 of each of `paths`."""
    files = "".join(
        f"diff --git a/{each} b/{each}\n+++ b/{each}\n@@ -2,0 +3 @@\n+key\n" for each in paths
    )
    return ProcessResult(0, f"merge {MERGE}\n\n{files}", "")


def _leak(*names: str, line: int = 3) -> tuple[int, str]:
    """What gitleaks reports for the files `names` of the commit of merge lines."""
    made = "5" * 40
    return 10, json.dumps(
        [{"RuleID": RULE, "Fingerprint": f"{made}:{MERGE}/{name}:{RULE}:{line}"} for name in names]
    )


def test_a_leak_in_a_merge_is_fingerprinted_with_the_merge_the_path_and_the_line(
    scanned: Path,
) -> None:
    runner = FakeRunner(10, ONE, log=_log("dir/a:b.txt"), tree=_leak("dir/a:b.txt"))
    tools = scanned.parent / "tools"

    findings = find_leaks(scanned, tools, f"{BASE}..HEAD", runner)

    assert [each.location for each in findings] == [
        FingerprintLocation(f"{COMMIT}:dir/a.txt:{RULE}:3"),
        FingerprintLocation(f"{MERGE}:dir/a:b.txt:{RULE}:3"),
    ]
    command, tree = runner.calls[1]
    assert command == build_command(tools.resolve() / "gitleaks", "HEAD", runner.report)
    assert tree.name == "tree"
    assert not tree.parent.exists()
    assert runner.git_calls == [
        ["git", "rev-list", "--min-parents=3", f"{BASE}..HEAD"],
        build_merge_log_command(f"{BASE}..HEAD"),
    ]


def test_each_added_line_is_committed_at_its_number(scanned: Path) -> None:
    runner = FakeRunner(log=_log("a.txt"), tree=_leak("a.txt", line=1))

    (finding,) = find_leaks(scanned, scanned.parent / "tools", "HEAD", runner)

    assert runner.files == {f"{MERGE}/a.txt": "\n\nkey\n"}
    # A match can start on one of the blank lines in front of an added one.
    assert finding.location == FingerprintLocation(f"{MERGE}:a.txt:{RULE}:1")


@pytest.mark.parametrize(
    ("path", "written"),
    [
        (".gitattributes", ".gitattributes~"),
        ("sub/.GitAttributes", "sub/.GitAttributes~"),
        ("sub/.git/x", "sub/.git~/x"),
        ("a.tar.gz", "a.tar.gz"),
    ],
)
def test_a_name_git_would_obey_is_committed_under_another(
    scanned: Path, path: str, written: str
) -> None:
    runner = FakeRunner(log=_log(path), tree=_leak(written))

    (finding,) = find_leaks(scanned, scanned.parent / "tools", "HEAD", runner)

    assert list(runner.files) == [f"{MERGE}/{written}"]
    assert finding.location == FingerprintLocation(f"{MERGE}:{path}:{RULE}:3")


def test_an_added_ignore_rule_does_not_keep_a_file_out_of_the_commit(scanned: Path) -> None:
    log = ProcessResult(0, _log(".gitignore", "a.txt").stdout.replace("+key", "+*"), "")
    runner = FakeRunner(log=log)

    find_leaks(scanned, scanned.parent / "tools", "HEAD", runner)

    assert sorted(runner.files) == [f"{MERGE}/.gitignore", f"{MERGE}/a.txt"]


def test_merge_lines_git_cannot_commit_fail_and_leave_nothing_behind(
    scanned: Path, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    scratch = tmp_path / "scratch"
    scratch.mkdir()
    monkeypatch.setattr("tempfile.tempdir", str(scratch))
    runner = FakeRunner(log=_log("a"), tree_git=ProcessResult(128, CHILD_OUTPUT, CHILD_OUTPUT))

    with pytest.raises(ToolFailureError) as raised:
        find_leaks(scanned, scanned.parent / "tools", "HEAD", runner)

    step = "could not commit the merge lines to scan"
    assert str(raised.value) == f"git failed: {step} (exit code 128)"
    assert len(runner.calls) == 1
    assert list(scratch.iterdir()) == []


def test_no_added_lines_means_no_run_over_a_tree(scanned: Path) -> None:
    log = ProcessResult(0, f"merge {MERGE}\nmerge {OTHER}\n", "")
    runner = FakeRunner(log=log)

    assert find_leaks(scanned, scanned.parent / "tools", "HEAD", runner) == ()

    assert [command[1] for command, _ in runner.calls] == ["git"]


@pytest.mark.parametrize(
    ("rev_list", "message"),
    [
        (
            ProcessResult(0, f"{MERGE}\n", ""),
            "git failed: the range holds a merge with more than two parents, "
            "which the scan cannot read",
        ),
        (
            ProcessResult(128, CHILD_OUTPUT, CHILD_OUTPUT),
            "git failed: could not look for merges with more than two parents (exit code 128)",
        ),
    ],
)
def test_an_octopus_merge_or_a_failed_search_for_one_stops_before_gitleaks(
    scanned: Path, rev_list: ProcessResult, message: str
) -> None:
    runner = FakeRunner(rev_list=rev_list)

    with pytest.raises(ToolFailureError) as raised:
        find_leaks(scanned, scanned.parent / "tools", "HEAD", runner)

    assert str(raised.value) == message
    assert runner.calls == []


@pytest.mark.parametrize(
    ("log", "tree", "message"),
    [
        (
            ProcessResult(128, CHILD_OUTPUT, ""),
            (0, "[]"),
            "git failed: could not read the merges (exit code 128)",
        ),
        (
            ProcessResult(0, "", CHILD_OUTPUT),
            (0, "[]"),
            "git failed: it wrote to stderr reading the merges (exit code 0)",
        ),
        (
            _log(".gitattributes", ".gitattributes~"),
            (0, "[]"),
            "gitleaks failed: two merge files take the same name in the scan tree",
        ),
        (
            _log("x" * 300),
            (0, "[]"),
            "gitleaks failed: could not write the merge lines to scan",
        ),
        (_log("a"), (1, "[]"), "gitleaks failed: unexpected exit status (exit code 1)"),
        (
            _log("a"),
            _leak("elsewhere"),
            "gitleaks failed: finding 1 of the report has no usable fingerprint (exit code 10)",
        ),
    ],
)
def test_a_merge_that_cannot_be_read_fails_and_leaves_nothing_behind(
    scanned: Path,
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
    log: ProcessResult,
    tree: tuple[int, str],
    message: str,
) -> None:
    scratch = tmp_path / "scratch"
    scratch.mkdir()
    monkeypatch.setattr("tempfile.tempdir", str(scratch))
    runner = FakeRunner(log=log, tree=tree)

    with pytest.raises(ToolFailureError) as raised:
        find_leaks(scanned, scanned.parent / "tools", "HEAD", runner)

    assert str(raised.value) == message
    assert list(scratch.iterdir()) == []


def _unpinned(command: Sequence[str], cwd: Path) -> ProcessResult:
    """The real runner, without the pin of the merge driver."""
    environment = {
        name: value
        for name, value in cleaned_environment(os.environ).items()
        if not name.startswith(("GIT_CONFIG_COUNT", "GIT_CONFIG_KEY", "GIT_CONFIG_VALUE"))
    }
    done = subprocess.run(list(command), cwd=cwd, env=environment, capture_output=True, check=False)
    return ProcessResult(done.returncode, done.stdout.decode(), done.stderr.decode())


def test_a_clones_own_merge_driver_does_not_change_what_the_merges_added(tmp_path: Path) -> None:
    identity = ["-c", "user.name=someone", "-c", "user.email=someone@example.invalid"]

    def git(*arguments: str, exit_code: int = 0) -> None:
        assert run(["git", *identity, *arguments], tmp_path).exit_code == exit_code

    def commit(text: str) -> None:
        (tmp_path / "doc.txt").write_text(text)
        git("add", "--all")
        git("commit", "--quiet", "--message", "a change")

    def merged(runner: Runner) -> list[tuple[str, int]]:
        result = runner(build_merge_log_command("HEAD"), tmp_path)
        assert result.exit_code == 0
        return [(each.path, each.line) for each in added_lines(result.stdout)]

    git("init", "--quiet", "--initial-branch=main")
    (tmp_path / ".gitattributes").write_text("doc.txt merge=regen\n")
    commit("one\nbase\n")
    git("checkout", "--quiet", "-b", "side")
    commit("one\ntheirs\n")
    git("checkout", "--quiet", "main")
    commit("one\nours\n")
    git("merge", "--no-ff", "side", exit_code=1)
    commit("one\nours\nnew\n")
    without_driver = merged(run)

    git("config", "merge.regen.driver", "cp %B %A")

    assert without_driver == [("doc.txt", 3)]
    assert merged(run) == without_driver
    assert merged(_unpinned) != without_driver

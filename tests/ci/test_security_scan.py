"""`scripts/security/scan.py`, through its entry function: real git in a temporary repository, a
fake gitleaks and a fixed date.

Every finding is invented: a commit id of one repeated digit, a made-up rule name."""

from __future__ import annotations

import json
from collections.abc import Sequence
from datetime import date
from pathlib import Path

import pytest

from scripts.security.process import ProcessResult, run
from scripts.security.scan import main

TODAY = date(2030, 1, 15)
RULE = "made-up-rule"
FINGERPRINT = f"{'1' * 40}:dir/a.txt:{RULE}:3"
# Stands for what a child might print: no output may carry it.
CHILD_OUTPUT = "what-the-child-printed"
EXCEPTIONS = "security-exceptions.toml"


class Repo:
    def __init__(self, root: Path) -> None:
        self.root = root
        self.tools = root.parent / "tools"

    def git(self, *arguments: str) -> str:
        identity = ["-c", "user.name=someone", "-c", "user.email=someone@example.invalid"]
        result = run(["git", *identity, *arguments], self.root)
        assert result.exit_code == 0, result.stderr
        return result.stdout.strip()

    def write(self, path: str, content: str | bytes) -> None:
        file = self.root / path
        file.parent.mkdir(parents=True, exist_ok=True)
        file.write_bytes(content.encode() if isinstance(content, str) else content)

    def commit(self) -> str:
        self.git("add", "--all")
        self.git("commit", "--quiet", "--allow-empty", "--message", "a change")
        return self.git("rev-parse", "HEAD")


class FakeRunner:
    """Real git; for gitleaks, a report of `fingerprints` where the command says it goes."""

    def __init__(self, *fingerprints: str, stderr: str = "") -> None:
        self.fingerprints = fingerprints
        self.stderr = stderr
        self.calls: list[list[str]] = []

    def __call__(self, command: Sequence[str], cwd: Path) -> ProcessResult:
        self.calls.append(list(command))
        if Path(command[0]).name != "gitleaks":
            return run(command, cwd)
        report = Path(command[command.index("--report-path") + 1])
        entries = [{"RuleID": RULE, "Fingerprint": each} for each in self.fingerprints]
        report.write_text(json.dumps(entries))
        return ProcessResult(10 if entries else 0, CHILD_OUTPUT, self.stderr)

    @property
    def scanned_range(self) -> str:
        (command,) = (each for each in self.calls if "--log-opts" in each)
        return command[command.index("--log-opts") + 1].split()[-1]


@pytest.fixture
def repo(tmp_path: Path) -> Repo:
    """One commit on master, with an empty exceptions file, and `origin/master` at it."""
    (tmp_path / "root").mkdir()
    (tmp_path / "tools").mkdir()
    (tmp_path / "tools" / "gitleaks").write_text("")
    made = Repo(tmp_path / "root")
    made.git("init", "--quiet", "--initial-branch", "master")
    made.write(EXCEPTIONS, "")
    made.commit()
    made.git("update-ref", "refs/remotes/origin/master", "HEAD")
    return made


Output = pytest.CaptureFixture[str]


def scan(repo: Repo, runner: FakeRunner, mode: str, *rest: str) -> int:
    return main([mode, str(repo.tools), *rest], root=repo.root, runner=runner, today=TODAY)


def test_a_full_run_with_no_findings_passes_and_reports_the_range(
    repo: Repo, capsys: Output
) -> None:
    runner = FakeRunner()

    assert scan(repo, runner, "full") == 0

    assert runner.scanned_range == "HEAD"
    assert capsys.readouterr().out.splitlines() == [
        "range: HEAD",
        "commits in range: 1",
        "merges in range whose own changes are not seen: 0",
    ]


def test_a_finding_fails_the_verdict_and_shows_only_rule_and_fingerprint(
    repo: Repo, capsys: Output
) -> None:
    assert scan(repo, FakeRunner(FINGERPRINT), "full") == 1

    out = capsys.readouterr().out
    assert f"FAIL gitleaks rule {RULE} at fingerprint {FINGERPRINT}: 1 of 1 not excused" in out
    assert CHILD_OUTPUT not in out


def test_a_gitleaks_failure_exits_2_without_what_the_child_printed(
    repo: Repo, capsys: Output
) -> None:
    assert scan(repo, FakeRunner(stderr=CHILD_OUTPUT), "full") == 2

    assert capsys.readouterr() == (
        "the scan could not be done: gitleaks failed: it wrote to stderr (exit code 0)\n",
        "",
    )


class ExplodingRunner(FakeRunner):
    def __call__(self, command: Sequence[str], cwd: Path) -> ProcessResult:
        raise RuntimeError(CHILD_OUTPUT)


def test_an_unexpected_exception_exits_2_and_prints_only_its_type(
    repo: Repo, capsys: Output
) -> None:
    assert scan(repo, ExplodingRunner(), "full") == 2

    assert capsys.readouterr() == ("the scan could not be done: RuntimeError\n", "")


@pytest.mark.parametrize(
    "argv",
    [
        [],
        ["full"],
        ["partial", "tools"],
        ["change", "tools", "push"],
        ["change", "tools", "push", "refs/heads/master", "extra"],
        ["--help"],
    ],
)
def test_bad_usage_returns_2_and_runs_nothing(
    repo: Repo, capsys: Output, argv: list[str]
) -> None:
    runner = FakeRunner()

    assert main(argv, root=repo.root, runner=runner, today=TODAY) == 2

    assert capsys.readouterr().out == (
        "usage: python -m scripts.security.scan <change|full> <tools dir> [<event> <ref>]\n"
    )
    assert runner.calls == []


def entry(
    expires: str, *, tool: str = "gitleaks", rule: str = RULE, **location: str
) -> str:
    fields = {"tool": tool, "rule": rule, "reason": "invented"}
    lines = [f"{name} = {json.dumps(value)}" for name, value in {**fields, **location}.items()]
    return "\n".join(["[[exception]]", *lines, f"expires = {expires}", ""])


def test_without_a_given_date_the_clock_says_an_old_entry_has_expired(
    repo: Repo, capsys: Output
) -> None:
    repo.write(EXCEPTIONS, entry("2000-01-01", fingerprint=FINGERPRINT))
    repo.commit()

    code = main(["full", str(repo.tools)], root=repo.root, runner=FakeRunner(FINGERPRINT))

    assert code == 1
    assert "FAIL expired entry 1" in capsys.readouterr().out


def test_a_missing_exceptions_file_at_head_exits_2(repo: Repo, capsys: Output) -> None:
    (repo.root / EXCEPTIONS).unlink()

    assert scan(repo, FakeRunner(), "full") == 2

    assert capsys.readouterr().out == "the scan could not be done: FileNotFoundError\n"


def test_a_refused_exceptions_file_at_head_exits_2_with_the_loaders_words(
    repo: Repo, capsys: Output
) -> None:
    repo.write(EXCEPTIONS, "[surprise]\n")

    assert scan(repo, FakeRunner(), "full") == 2

    assert capsys.readouterr().out == (
        "the scan could not be done: unknown top-level key; only `exception` is allowed\n"
    )

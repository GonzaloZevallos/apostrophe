"""`scripts/security/scan.py`, through its entry function: real git in a temporary repository, a
fake gitleaks, a fake Semgrep, a fake npm and a fixed date.

Every finding is invented: a commit id of one repeated digit, made-up rule, package and advisory
names."""

from __future__ import annotations

import json
import re
from collections.abc import Mapping, Sequence
from datetime import date
from pathlib import Path

import pytest

from scripts.security.exceptions import FingerprintLocation, load_exceptions
from scripts.security.process import ProcessResult, Runner, ToolFailureError, run
from scripts.security.samples import (
    AUDIT_PACKAGE,
    INSECURE,
    PIP_AUDIT_PACKAGE,
    PLACEHOLDER,
    PLANTED,
    RESOLVED,
    Core,
)
from scripts.security.scan import main

TODAY = date(2030, 1, 15)
RULE = "made-up-rule"
FINGERPRINT = f"{'1' * 40}:dir/a.txt:{RULE}:3"
# Stands for what a child might print: no output may carry it.
CHILD_OUTPUT = "what-the-child-printed"
EXCEPTIONS = "security-exceptions.toml"
PACKAGE = "made-up-package"
PYTHON_PACKAGE = "made-up-python-package"
ADVISORY = "GHSA-aaaa-bbbb-cccc"
# What `FakeRunner` says about a package: its advisory and the severity of it.
HIGH = (ADVISORY, "high")
# What the fake Semgrep takes for insecure, and the rule it reports it under.
INSECURE_CALL = "eval("
PY_RULE = "python.lang.security.audit.eval-detected"
TS_RULE = "javascript.browser.security.eval-detected"
# A file holding this is one the fake Semgrep cannot parse.
UNPARSABLE = "unparsable"


def semgrep_report(tree: Path, files: Sequence[str]) -> dict[str, object]:
    """Semgrep's report about `files` of `tree`: a result for every line with `INSECURE_CALL`,
    and a parse error for every file with `UNPARSABLE`."""
    results: list[object] = []
    errors: list[object] = []
    for name in files:
        text = (tree / name).read_text()
        rule = PY_RULE if name.endswith(".py") else TS_RULE
        results += [
            {"check_id": f"rules.{rule}", "path": name, "start": {"line": number}}
            for number, line in enumerate(text.split("\n"), 1)
            if INSECURE_CALL in line
        ]
        if UNPARSABLE in text:
            errors.append({"type": "PartialParsing", "path": name})
    return {"results": results, "errors": errors, "paths": {"scanned": list(files)}}


def npm_lock(*packages: str) -> str:
    installed = {f"node_modules/{each}": {"version": "1.0.0"} for each in packages}
    return json.dumps({"lockfileVersion": 3, "packages": {"": {}, **installed}})


def npm_report(cwd: Path, vulnerable: Mapping[str, tuple[str, str]]) -> tuple[set[str], str, int]:
    """The packages of the lock in `cwd`, npm's report about them and its exit code."""
    lock = json.loads((cwd / "package-lock.json").read_text())
    packages = {each.removeprefix("node_modules/") for each in lock["packages"] if each}
    vulnerabilities = {
        name: {
            "name": name,
            "via": [
                {
                    "name": name,
                    "url": f"https://github.com/advisories/{vulnerable[name][0]}",
                    "severity": vulnerable[name][1],
                }
            ],
        }
        for name in packages & set(vulnerable)
    }
    document = {
        "vulnerabilities": vulnerabilities,
        "metadata": {"dependencies": {"total": len(packages)}},
    }
    return packages, json.dumps(document), 1 if vulnerabilities else 0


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


def uv_lock(*packages: str) -> str:
    """What `FakeRunner` reads as a lock: its export is one pinned line for each package."""
    return "".join(f"# locked {each}\n" for each in (PYTHON_PACKAGE, *packages))


def pip_audit_report(
    requirements: Path, vulnerable: Mapping[str, tuple[str, str]]
) -> tuple[set[str], str, int]:
    """The packages of the file, pip-audit's report about them and its exit code."""
    lines = requirements.read_text().splitlines()
    pairs = dict(line.split()[0].split("==") for line in lines)
    dependencies = [
        {
            "name": name,
            "version": version,
            "vulns": [{"id": vulnerable[name][0]}] if name in vulnerable else [],
        }
        for name, version in pairs.items()
    ]
    code = 1 if set(pairs) & set(vulnerable) else 0
    return set(pairs), json.dumps({"dependencies": dependencies}), code


class FakeRunner:
    """Real git; for gitleaks, a report of `fingerprints` where the command says it goes; for
    Semgrep, `semgrep_report` of the files it is given; for npm, a report of the lock it is run
    on, and for `uv export` and pip-audit the same for the Python lock, where only the packages in
    `vulnerable` have an advisory. Any other command is an error."""

    def __init__(
        self,
        *fingerprints: str,
        stderr: str = "",
        vulnerable: Mapping[str, tuple[str, str]] | None = None,
    ) -> None:
        self.fingerprints = fingerprints
        self.stderr = stderr
        self.vulnerable = vulnerable or {}
        # The packages of each lock npm was run on, and of each file pip-audit was.
        self.audited: list[set[str]] = []
        self.python_audited: list[set[str]] = []
        self.caches: list[str] = []
        self.calls: list[list[str]] = []
        self.roots: list[Path] = []
        # The files of each Semgrep run.
        self.analysed: list[set[str]] = []

    def semgrep(self, command: Sequence[str], tree: Path) -> ProcessResult:
        files = command[command.index("../rules") + 1 :]
        self.analysed.append(set(files))
        (output,) = (each for each in command if each.startswith("--output="))
        report = Path(output.removeprefix("--output="))
        report.write_text(json.dumps(semgrep_report(tree, files)))
        return ProcessResult(0, CHILD_OUTPUT, CHILD_OUTPUT)

    def __call__(self, command: Sequence[str], cwd: Path) -> ProcessResult:
        self.calls.append(list(command))
        self.roots.append(cwd)
        if command[0] == "git":
            return run(command, cwd)
        if "../rules" in command:
            return self.semgrep(command, cwd)
        if list(command[:2]) == ["npm", "audit"]:
            packages, document, code = npm_report(cwd, self.vulnerable)
            self.audited.append(packages)
            return ProcessResult(code, document, CHILD_OUTPUT)
        if list(command[:2]) == ["uv", "export"]:
            locked = (cwd / "uv.lock").read_text().splitlines()
            exported = "".join(
                f"{line.split()[-1]}==1.0 --hash=sha256:{'0' * 64}\n" for line in locked
            )
            return ProcessResult(0, exported, CHILD_OUTPUT)
        if Path(command[0]).name == "pip-audit":
            requirements = Path(command[command.index("-r") + 1])
            packages, document, code = pip_audit_report(requirements, self.vulnerable)
            self.python_audited.append(packages)
            self.caches.append(command[command.index("--cache-dir") + 1])
            return ProcessResult(code, document, CHILD_OUTPUT)
        assert Path(command[0]).name == "gitleaks", "a command no test answers"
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
    pip_audit = tmp_path / "tools" / "pip-audit" / "bin" / "pip-audit"
    pip_audit.parent.mkdir(parents=True)
    pip_audit.write_text("")
    for name in ("semgrep-env/bin/semgrep", "semgrep-rules/made-up.yaml"):
        file = tmp_path / "tools" / name
        file.parent.mkdir(parents=True, exist_ok=True)
        file.write_text("")
    made = Repo(tmp_path / "root")
    made.git("init", "--quiet", "--initial-branch", "master")
    made.write(EXCEPTIONS, "")
    made.write("uv.lock", uv_lock())
    made.write("pyproject.toml", "[project]\n")
    made.write("web/package.json", "{}\n")
    made.write("web/package-lock.json", npm_lock(PACKAGE))
    made.commit()
    made.git("update-ref", "refs/remotes/origin/master", "HEAD")
    return made


Output = pytest.CaptureFixture[str]


def passing_sample(core: Core, runner: Runner, today: date) -> None:
    """A self-check that passed, for the tests about the real scan."""


def passing_audit_sample(tools_dir: Path, runner: Runner, today: date) -> None:
    """An audit self-check that passed, for the tests about the real scan."""


def scan(repo: Repo, runner: FakeRunner, mode: str, *rest: str) -> int:
    return main(
        [mode, str(repo.tools), *rest],
        root=repo.root,
        runner=runner,
        today=TODAY,
        sample=passing_sample,
        audit_sample=passing_audit_sample,
    )


AUDITED = "dependency audits (npm and Python): ran"
NOT_AUDITED = "dependency audits (npm and Python): did not run"


def test_a_full_run_with_no_findings_passes_and_reports_the_range(
    repo: Repo, capsys: Output
) -> None:
    runner = FakeRunner()

    assert scan(repo, runner, "full") == 0

    assert runner.scanned_range == "HEAD"
    assert capsys.readouterr().out.splitlines() == [
        "range: HEAD",
        "commits in range: 1",
        "merges in range, resolutions scanned: 0",
        AUDITED,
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
def test_bad_usage_returns_2_and_runs_nothing(repo: Repo, capsys: Output, argv: list[str]) -> None:
    runner = FakeRunner()

    assert main(argv, root=repo.root, runner=runner, today=TODAY) == 2

    assert capsys.readouterr().out == (
        "usage: python -m scripts.security.scan <change|full> <tools dir> [<event> <ref>]\n"
    )
    assert runner.calls == []


def entry(expires: str, *, tool: str = "gitleaks", rule: str = RULE, **location: str) -> str:
    fields = {"tool": tool, "rule": rule, "reason": "invented"}
    lines = [f"{name} = {json.dumps(value)}" for name, value in {**fields, **location}.items()]
    return "\n".join(["[[exception]]", *lines, f"expires = {expires}", ""])


def test_without_a_given_date_the_clock_says_an_old_entry_has_expired(
    repo: Repo, capsys: Output
) -> None:
    repo.write(EXCEPTIONS, entry("2000-01-01", fingerprint=FINGERPRINT))
    repo.commit()

    code = main(
        ["full", str(repo.tools)],
        root=repo.root,
        runner=FakeRunner(FINGERPRINT),
        sample=passing_sample,
        audit_sample=passing_audit_sample,
    )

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


def one_more_commit(repo: Repo) -> str:
    """The commit that was HEAD, after adding one unrelated file on top of it."""
    base = repo.git("rev-parse", "HEAD")
    repo.write("app/unrelated.txt", "nothing to do with the scan\n")
    repo.commit()
    return base


@pytest.mark.parametrize(
    "rest",
    [
        (),
        ("pull_request", "refs/pull/1/merge"),
        ("push", "refs/heads/master"),
        ("push", "refs/heads/agentic-ci/GH-1"),
        ("workflow_dispatch", "refs/heads/master"),
    ],
)
def test_a_change_run_scans_from_the_base_of_its_event(
    repo: Repo, capsys: Output, rest: tuple[str, ...]
) -> None:
    base = one_more_commit(repo)
    runner = FakeRunner()

    assert scan(repo, runner, "change", *rest) == 0

    assert runner.scanned_range == f"{base}..HEAD"
    assert capsys.readouterr().out.splitlines() == [
        f"range: {base}..HEAD",
        "commits in range: 1",
        "merges in range, resolutions scanned: 0",
        NOT_AUDITED,
    ]
    assert runner.audited == []


@pytest.mark.parametrize(
    ("rest", "command"),
    [
        ((), ["git", "merge-base", "origin/master", "HEAD"]),
        (("pull_request", "refs/pull/1/merge"), ["git", "rev-parse", "--verify", "HEAD^1"]),
        (("push", "refs/heads/master"), ["git", "rev-parse", "--verify", "HEAD^1"]),
        (
            ("push", "refs/heads/agentic-ci/GH-1"),
            ["git", "merge-base", "origin/master", "HEAD"],
        ),
    ],
)
def test_each_event_asks_git_for_its_own_base(
    repo: Repo, rest: tuple[str, ...], command: list[str]
) -> None:
    one_more_commit(repo)
    runner = FakeRunner()

    scan(repo, runner, "change", *rest)

    assert runner.calls[0] == command


UNRESOLVED = "the base was not resolved: the range is the whole history of HEAD"


@pytest.mark.parametrize(
    "rest",
    [
        ("schedule", "refs/heads/master"),
        ("push", "refs/heads/some-branch"),
        ("workflow_dispatch", "refs/heads/some-branch"),
    ],
)
def test_an_unknown_event_or_ref_leaves_the_base_unresolved(
    repo: Repo, capsys: Output, rest: tuple[str, ...]
) -> None:
    one_more_commit(repo)
    runner = FakeRunner()

    assert scan(repo, runner, "change", *rest) == 0

    assert runner.scanned_range == "HEAD"
    assert capsys.readouterr().out.splitlines()[:2] == [UNRESOLVED, "range: HEAD"]


@pytest.mark.parametrize("rest", [(), ("pull_request", "refs/pull/1/merge")])
def test_a_failed_base_command_leaves_the_base_unresolved(
    repo: Repo, capsys: Output, rest: tuple[str, ...]
) -> None:
    # One commit has no first parent, and without the ref there is nothing to merge-base with.
    repo.git("update-ref", "-d", "refs/remotes/origin/master")
    runner = FakeRunner()

    assert scan(repo, runner, "change", *rest) == 0

    assert runner.scanned_range == "HEAD"
    assert UNRESOLVED in capsys.readouterr().out


def test_a_full_run_resolves_no_base(repo: Repo, capsys: Output) -> None:
    one_more_commit(repo)
    runner = FakeRunner()

    assert scan(repo, runner, "full", "pull_request", "refs/pull/1/merge") == 0

    assert runner.scanned_range == "HEAD"
    assert not any("merge-base" in each or "--verify" in each for each in runner.calls)
    assert UNRESOLVED not in capsys.readouterr().out


def assert_range(repo: Repo, expected_base: str | None) -> None:
    """A `change` run scans from `expected_base`, or the whole history when it is None."""
    runner = FakeRunner()

    assert scan(repo, runner, "change") == 0

    assert runner.scanned_range == (f"{expected_base}..HEAD" if expected_base else "HEAD")


def start_change(repo: Repo) -> str:
    """Puts `origin/master` at HEAD, so what is committed next is the change."""
    repo.git("update-ref", "refs/remotes/origin/master", "HEAD")
    return repo.git("rev-parse", "HEAD")


@pytest.mark.parametrize(
    "path",
    [
        "scripts/security/anything.py",
        "scripts/security/nested/é name.py",
        "scripts/docs/ci-fetch.sh",
        "scripts/ci_changes.py",
    ],
)
def test_a_change_to_the_scan_itself_scans_the_whole_history(repo: Repo, path: str) -> None:
    start_change(repo)
    repo.write(path, "changed\n")
    repo.commit()

    assert_range(repo, None)


@pytest.mark.parametrize("path", ["scripts/securityx.py", "scripts/docs/ci-fetch.sh.bak"])
def test_an_unrelated_change_stays_on_the_narrow_range(repo: Repo, path: str) -> None:
    base = start_change(repo)
    repo.write(path, "changed\n")
    repo.commit()

    assert_range(repo, base)


def test_a_file_moved_out_of_the_scan_scans_the_whole_history(repo: Repo) -> None:
    repo.write("scripts/security/moved.py", "a line of the file\n" * 10)
    repo.commit()
    start_change(repo)
    repo.git("mv", "scripts/security/moved.py", "moved.py")
    repo.commit()

    assert_range(repo, None)


KEPT = entry("2030-06-01", fingerprint=FINGERPRINT)


@pytest.mark.parametrize(
    ("before", "after"),
    [(KEPT + KEPT, KEPT), ("", KEPT), (KEPT, "")],
    ids=["one of two identical removed", "added", "removed"],
)
def test_a_different_count_of_gitleaks_entries_scans_the_whole_history(
    repo: Repo, before: str, after: str
) -> None:
    repo.write(EXCEPTIONS, before)
    repo.commit()
    start_change(repo)
    repo.write(EXCEPTIONS, after)
    repo.commit()

    assert_range(repo, None)


def test_an_entry_of_another_tool_leaves_the_range_narrow(repo: Repo) -> None:
    base = start_change(repo)
    repo.write(EXCEPTIONS, entry("2030-06-01", tool="pip-audit", package="made-up"))
    repo.commit()

    assert_range(repo, base)


def test_no_exceptions_file_at_the_base_means_no_base_entries(repo: Repo) -> None:
    repo.git("rm", "--quiet", EXCEPTIONS)
    repo.commit()
    base = start_change(repo)
    repo.write(EXCEPTIONS, "")
    repo.commit()

    assert_range(repo, base)


def test_an_empty_range_passes_and_is_still_scanned(repo: Repo, capsys: Output) -> None:
    base = start_change(repo)

    assert_range(repo, base)

    assert "commits in range: 0" in capsys.readouterr().out


def test_an_entry_removed_with_its_finding_still_reported_fails(repo: Repo, capsys: Output) -> None:
    repo.write(EXCEPTIONS, KEPT)
    repo.commit()
    start_change(repo)
    repo.write(EXCEPTIONS, "")
    repo.commit()

    assert scan(repo, FakeRunner(FINGERPRINT), "change") == 1

    assert f"FAIL gitleaks rule {RULE}" in capsys.readouterr().out


def test_an_untouched_expired_entry_does_not_fail_a_change(repo: Repo, capsys: Output) -> None:
    repo.write(EXCEPTIONS, entry("2030-01-01", fingerprint=FINGERPRINT))
    repo.commit()
    start_change(repo)
    one_more_commit(repo)

    assert scan(repo, FakeRunner(), "change") == 0

    assert "notice, expired entry 1" in capsys.readouterr().out


def test_renames_reach_the_judge(repo: Repo, capsys: Output) -> None:
    def semgrep(path: str) -> str:
        return entry("2030-01-01", tool="semgrep", path=path, code="made_up()")

    repo.write("app/old.py", "a line of the file\n" * 10)
    repo.write(EXCEPTIONS, semgrep("app/old.py"))
    repo.commit()
    start_change(repo)
    repo.git("mv", "app/old.py", "app/new.py")
    repo.write(EXCEPTIONS, semgrep("app/new.py"))
    repo.commit()

    assert scan(repo, FakeRunner(), "change") == 0

    assert "notice, expired entry 1" in capsys.readouterr().out


class BrokenGit(FakeRunner):
    """Every git command holding `word` fails, printing what no output may carry."""

    def __init__(self, word: str, stdout: str = CHILD_OUTPUT, exit_code: int = 128) -> None:
        super().__init__()
        self.word, self.stdout, self.exit_code = word, stdout, exit_code

    def __call__(self, command: Sequence[str], cwd: Path) -> ProcessResult:
        if self.word in command:
            return ProcessResult(self.exit_code, self.stdout, CHILD_OUTPUT)
        return super().__call__(command, cwd)


@pytest.mark.parametrize(
    ("word", "step"),
    [
        ("--is-shallow-repository", "could not tell whether the repository is shallow"),
        ("--count", "could not count the commits"),
        ("--merges", "could not count the merges"),
        ("ls-tree", "could not list the exceptions file at the base"),
        ("cat-file", "could not read the exceptions file at the base"),
        ("--diff-filter=R", "could not list the renames"),
        ("--no-renames", "could not list the changed paths"),
    ],
)
def test_a_failed_git_command_is_never_an_empty_answer(
    repo: Repo, capsys: Output, word: str, step: str
) -> None:
    one_more_commit(repo)
    # Or the base would already be HEAD.
    repo.git("update-ref", "refs/remotes/origin/master", "HEAD^1")
    runner = BrokenGit(word)

    assert scan(repo, runner, "change") == 2

    assert capsys.readouterr() == (
        f"the scan could not be done: git failed: {step} (exit code 128)\n",
        "",
    )
    assert not any("--log-opts" in each for each in runner.calls)


@pytest.mark.parametrize("answer", ["true\n", "", "false\ntrue\n"])
def test_only_a_plain_false_says_the_repository_is_not_shallow(
    repo: Repo, capsys: Output, answer: str
) -> None:
    assert scan(repo, BrokenGit("--is-shallow-repository", answer, 0), "full") == 2

    assert capsys.readouterr().out == (
        "the scan could not be done: git failed: the repository is shallow, or would not say\n"
    )


def test_a_shallow_clone_exits_2(repo: Repo, capsys: Output) -> None:
    one_more_commit(repo)
    clone = repo.root.parent / "clone"
    repo.git("clone", "--quiet", "--depth", "1", repo.root.as_uri(), str(clone))
    runner = FakeRunner()

    code = main(
        ["full", str(repo.tools)],
        root=clone,
        runner=runner,
        today=TODAY,
        sample=passing_sample,
        audit_sample=passing_audit_sample,
    )

    assert code == 2

    assert "the repository is shallow" in capsys.readouterr().out


@pytest.mark.parametrize(
    ("content", "problem"),
    [
        (b"[surprise]\n", "unknown top-level key; only `exception` is allowed"),
        (b"# \xff\n", "the file at the base is not UTF-8 text"),
    ],
)
def test_a_base_file_that_cannot_be_trusted_exits_2(
    repo: Repo, capsys: Output, content: bytes, problem: str
) -> None:
    repo.write(EXCEPTIONS, content)
    repo.commit()
    start_change(repo)
    repo.write(EXCEPTIONS, "")
    repo.commit()

    assert scan(repo, FakeRunner(), "change") == 2

    assert capsys.readouterr().out == f"the scan could not be done: {problem}\n"


def test_merges_in_range_are_counted(repo: Repo, capsys: Output) -> None:
    repo.git("checkout", "--quiet", "-b", "side")
    repo.write("side.txt", "side\n")
    repo.commit()
    repo.git("checkout", "--quiet", "master")
    repo.git("merge", "--quiet", "--no-ff", "--message", "a merge", "side")

    assert scan(repo, FakeRunner(), "change") == 0

    out = capsys.readouterr().out
    assert "commits in range: 2" in out
    assert "merges in range, resolutions scanned: 1" in out


@pytest.mark.parametrize(
    ("raised", "said"),
    [
        (ToolFailureError("self-check", "made up"), "self-check failed: made up"),
        (RuntimeError(CHILD_OUTPUT), "RuntimeError"),
    ],
    ids=["failed", "crashed"],
)
def test_a_self_check_that_does_not_pass_exits_2_before_anything_runs_on_the_root(
    repo: Repo, capsys: Output, raised: Exception, said: str
) -> None:
    def sample(core: Core, runner: Runner, today: date) -> None:
        raise raised

    runner = FakeRunner()

    argv = ["change", str(repo.tools)]
    assert main(argv, root=repo.root, runner=runner, today=TODAY, sample=sample) == 2

    assert capsys.readouterr() == (f"the scan could not be done: {said}\n", "")
    assert runner.calls == []


def test_the_default_self_check_is_the_real_one_and_a_blind_gitleaks_does_not_pass_it(
    repo: Repo, capsys: Output
) -> None:
    runner = FakeRunner()

    assert main(["full", str(repo.tools)], root=repo.root, runner=runner, today=TODAY) == 2

    out = capsys.readouterr().out
    assert "the planted key in plain.txt was not caught over " in out
    scanned = [
        root for call, root in zip(runner.calls, runner.roots, strict=True) if "--log-opts" in call
    ]
    assert scanned
    assert repo.root.resolve() not in {each.resolve() for each in runner.roots}


class SeeingRunner(FakeRunner):
    """A gitleaks that reports the samples' keys, and nothing in `real_root`, which is clean. The
    runs over the sample of insecure code, which holds no key, are kept apart."""

    def __init__(self, real_root: Path) -> None:
        super().__init__()
        self.real_root = real_root.resolve()
        self.ranges: list[tuple[bool, str]] = []
        self.code_ranges: list[tuple[bool, str]] = []

    def __call__(self, command: Sequence[str], cwd: Path) -> ProcessResult:
        if Path(command[0]).name != "gitleaks":
            return super().__call__(command, cwd)
        if cwd.name == "tree":
            found = self._in_the_tree(cwd)
        else:
            on_sample = cwd.resolve() != self.real_root
            log_range = command[command.index("--log-opts") + 1].split()[-1]
            of_code = (cwd / INSECURE[0].path).exists()
            (self.code_ranges if of_code else self.ranges).append((on_sample, log_range))
            found = self._in_the_commits(cwd, log_range) if on_sample else []
        entries = [{"RuleID": each.split(":")[-2], "Fingerprint": each} for each in found]
        Path(command[command.index("--report-path") + 1]).write_text(json.dumps(entries))
        return ProcessResult(10 if entries else 0, "", "")

    def _in_the_tree(self, tree: Path) -> list[str]:
        return [
            f"{'5' * 40}:{each.relative_to(tree).as_posix()}:{RESOLVED.rule}:{number}"
            for each in tree.rglob(RESOLVED.path)
            for number, line in enumerate(each.read_text().split("\n"), 1)
            if "gh" + "p_" in line
        ]

    def _in_the_commits(self, root: Path, log_range: str) -> list[str]:
        if (root / PLANTED[0].path).exists():
            commit = run(["git", "rev-parse", "HEAD"], root).stdout.strip()
            return [f"{commit}:{each.path}:{each.rule}:{each.line}" for each in PLANTED]
        # The excused placeholder, which only the whole history holds.
        if log_range == "HEAD" and (root / PLACEHOLDER.path).exists():
            (excused,) = load_exceptions((root / EXCEPTIONS).read_text())
            assert isinstance(excused.location, FingerprintLocation)
            return [excused.location.fingerprint]
        return []


def test_the_real_root_is_scanned_once_the_default_self_check_has_passed(
    repo: Repo, capsys: Output
) -> None:
    runner = SeeingRunner(repo.root)
    runner.vulnerable = dict.fromkeys((AUDIT_PACKAGE, PIP_AUDIT_PACKAGE), (ADVISORY, "critical"))

    assert main(["full", str(repo.tools)], root=repo.root, runner=runner, today=TODAY) == 0

    (*samples, real) = runner.ranges
    assert len(samples) == 6
    for narrow, history in zip(samples[::2], samples[1::2], strict=True):
        assert narrow[0] and re.fullmatch(r"[0-9a-f]{40}\.\.HEAD", narrow[1])
        assert history == (True, "HEAD")
    assert real == (False, "HEAD")
    # The sample of insecure code, in both modes; the root here holds no source file.
    assert [on_sample for on_sample, _ in runner.code_ranges] == [True, True]
    assert runner.analysed == [{each.path for each in INSECURE}] * 2
    assert runner.audited == [{AUDIT_PACKAGE}, {PACKAGE}]
    assert runner.python_audited == [{PIP_AUDIT_PACKAGE}, {PYTHON_PACKAGE}]
    assert capsys.readouterr().out.splitlines()[0] == "range: HEAD"


@pytest.mark.parametrize(
    ("path", "content"),
    [
        ("uv.lock", uv_lock("another")),
        ("pyproject.toml", "[project]\nname = 'made-up'\n"),
        ("web/package.json", '{"private": true}\n'),
        ("web/package-lock.json", npm_lock(PACKAGE, "another")),
        ("scripts/security/anything.py", "changed\n"),
        ("scripts/ci_changes.py", "changed\n"),
        ("scripts/docs/ci-fetch.sh", "changed\n"),
    ],
)
def test_a_change_to_a_dependency_file_or_to_the_scan_audits_head_and_base(
    repo: Repo, capsys: Output, path: str, content: str
) -> None:
    start_change(repo)
    repo.write(path, content)
    repo.commit()
    runner = FakeRunner()

    assert scan(repo, runner, "change") == 0

    assert len(runner.audited) == 2
    assert capsys.readouterr().out.splitlines()[-1] == AUDITED


@pytest.mark.parametrize(
    "path", ["web/src/package.json", "package-lock.json", "web/uv.lock", "app/pyproject.toml"]
)
def test_a_file_that_only_looks_like_a_dependency_file_audits_nothing(
    repo: Repo, path: str
) -> None:
    start_change(repo)
    repo.write(path, "changed\n")
    repo.commit()
    runner = FakeRunner()

    assert scan(repo, runner, "change") == 0

    assert runner.audited == runner.python_audited == []
    assert not any(each[0] in ("npm", "uv") for each in runner.calls)


def excused(*, tool: str = "npm-audit", reason: str = "invented", package: str = PACKAGE) -> str:
    made = entry("2030-06-01", tool=tool, rule=ADVISORY, package=package)
    return made.replace('"invented"', json.dumps(reason))


@pytest.mark.parametrize(
    ("before", "after"),
    [
        ("", excused(tool="pip-audit")),
        (excused(), excused(reason="another reason")),
        (excused(tool="pip-audit"), excused(tool="pip-audit", package="another")),
        (excused() + excused(), excused()),
    ],
    ids=["added", "edited, the same total", "another package", "one of two identical removed"],
)
def test_a_change_to_the_audit_entries_themselves_audits(
    repo: Repo, before: str, after: str
) -> None:
    repo.write(EXCEPTIONS, before)
    repo.commit()
    start_change(repo)
    repo.write(EXCEPTIONS, after)
    repo.commit()
    runner = FakeRunner()

    assert scan(repo, runner, "change") == 0

    assert len(runner.audited) == 2


@pytest.mark.parametrize(
    ("before", "after"),
    [
        (excused(), excused() + KEPT),
        (excused() + excused(tool="pip-audit"), excused(tool="pip-audit") + excused()),
    ],
    ids=["a gitleaks entry added", "the audit entries reordered"],
)
def test_entries_that_leave_the_audit_entries_alone_audit_nothing(
    repo: Repo, before: str, after: str
) -> None:
    repo.write(EXCEPTIONS, before)
    repo.commit()
    start_change(repo)
    repo.write(EXCEPTIONS, after)
    repo.commit()
    runner = FakeRunner()

    assert scan(repo, runner, "change") == 0

    assert runner.audited == []


def add_package(repo: Repo, name: str) -> None:
    """A change on top of `origin/master` that adds `name` to the npm lock."""
    start_change(repo)
    repo.write("web/package-lock.json", npm_lock(PACKAGE, name))
    repo.commit()


def test_an_advisory_at_the_base_and_at_head_is_forgiven_in_a_change(
    repo: Repo, capsys: Output
) -> None:
    add_package(repo, "another")
    runner = FakeRunner(vulnerable={PACKAGE: HIGH})

    assert scan(repo, runner, "change") == 0

    assert runner.audited == [{PACKAGE, "another"}, {PACKAGE}]
    assert capsys.readouterr().out.splitlines()[0] == (
        f"forgiven, already at the base: npm-audit rule {ADVISORY} at package {PACKAGE}: "
        "1 of 1 not excused"
    )


@pytest.mark.parametrize("severity", ["high", "critical"])
def test_an_advisory_only_at_head_fails_the_change(
    repo: Repo, capsys: Output, severity: str
) -> None:
    add_package(repo, "another")

    assert scan(repo, FakeRunner(vulnerable={"another": (ADVISORY, severity)}), "change") == 1

    failed = f"FAIL npm-audit rule {ADVISORY} at package another: 1 of 1 not excused"
    assert failed in capsys.readouterr().out.splitlines()


def test_a_full_run_audits_head_only_and_reports_every_advisory(repo: Repo, capsys: Output) -> None:
    runner = FakeRunner(vulnerable={PACKAGE: HIGH})

    assert scan(repo, runner, "full") == 1

    assert runner.audited == [{PACKAGE}]
    assert f"FAIL npm-audit rule {ADVISORY}" in capsys.readouterr().out


def test_a_lower_severity_is_printed_and_passes(repo: Repo, capsys: Output) -> None:
    assert scan(repo, FakeRunner(vulnerable={PACKAGE: (ADVISORY, "moderate")}), "full") == 0

    assert f"print only: npm-audit rule {ADVISORY}" in capsys.readouterr().out


def test_with_no_base_every_audit_finding_is_new_and_the_line_says_so(
    repo: Repo, capsys: Output
) -> None:
    one_more_commit(repo)
    runner = FakeRunner(vulnerable={PACKAGE: HIGH})

    assert scan(repo, runner, "change", "schedule", "refs/heads/master") == 1

    out = capsys.readouterr().out.splitlines()
    assert runner.audited == [{PACKAGE}]
    assert out[-1] == f"{AUDITED}; with no base, every audit finding counts as new"
    assert out[0].startswith("FAIL npm-audit ")


def test_removing_an_audit_entry_that_is_still_needed_fails_the_change(
    repo: Repo, capsys: Output
) -> None:
    repo.write(EXCEPTIONS, excused())
    repo.commit()
    start_change(repo)
    repo.write(EXCEPTIONS, "")
    repo.commit()

    assert scan(repo, FakeRunner(vulnerable={PACKAGE: HIGH}), "change") == 1

    assert f"FAIL npm-audit rule {ADVISORY}" in capsys.readouterr().out


@pytest.mark.parametrize("name", ["web/package.json", "web/package-lock.json"])
def test_with_a_file_missing_at_the_base_nothing_is_forgiven(repo: Repo, name: str) -> None:
    content = (repo.root / name).read_text()
    repo.git("rm", "--quiet", name)
    repo.commit()
    start_change(repo)
    repo.write(name, content)
    repo.commit()
    runner = FakeRunner(vulnerable={PACKAGE: HIGH})

    assert scan(repo, runner, "change") == 1

    assert runner.audited == [{PACKAGE}]


def test_a_missing_lock_at_head_exits_2_and_is_never_skipped(repo: Repo, capsys: Output) -> None:
    repo.git("rm", "--quiet", "web/package-lock.json")
    repo.commit()

    assert scan(repo, FakeRunner(), "full") == 2

    assert capsys.readouterr().out == (
        "the scan could not be done: npm-audit failed: a dependency file is missing at HEAD\n"
    )


class UnreachableRegistry(FakeRunner):
    """npm as it answers when the service cannot be asked."""

    def __call__(self, command: Sequence[str], cwd: Path) -> ProcessResult:
        if command[0] == "npm":
            document = {"message": CHILD_OUTPUT, "error": {"summary": "", "detail": ""}}
            return ProcessResult(1, json.dumps(document), CHILD_OUTPUT)
        return super().__call__(command, cwd)


def test_a_service_failure_exits_2_without_what_npm_printed(repo: Repo, capsys: Output) -> None:
    assert scan(repo, UnreachableRegistry(), "full") == 2

    assert capsys.readouterr() == (
        "the scan could not be done: npm-audit failed: the report holds an error (exit code 1)\n",
        "",
    )


def test_an_audit_self_check_that_does_not_pass_exits_2_before_the_real_scan(
    repo: Repo, capsys: Output
) -> None:
    dates: list[date] = []

    def blind(tools_dir: Path, runner: Runner, today: date) -> None:
        dates.append(today)
        raise ToolFailureError("self-check", "made up")

    runner = FakeRunner()
    code = main(
        ["full", str(repo.tools)],
        root=repo.root,
        runner=runner,
        today=TODAY,
        sample=passing_sample,
        audit_sample=blind,
    )

    assert code == 2
    assert capsys.readouterr().out == "the scan could not be done: self-check failed: made up\n"
    assert dates == [TODAY]
    assert runner.audited == []
    assert not any("--log-opts" in each for each in runner.calls)


def test_the_audit_self_check_does_not_run_when_the_audits_do_not(repo: Repo) -> None:
    one_more_commit(repo)

    def unwanted(tools_dir: Path, runner: Runner, today: date) -> None:
        raise ToolFailureError("self-check", "it ran")

    code = main(
        ["change", str(repo.tools), "pull_request", "refs/pull/1/merge"],
        root=repo.root,
        runner=FakeRunner(),
        today=TODAY,
        sample=passing_sample,
        audit_sample=unwanted,
    )

    assert code == 0


def add_python_package(repo: Repo, name: str) -> None:
    """A change on top of `origin/master` that adds `name` to the Python lock."""
    start_change(repo)
    repo.write("uv.lock", uv_lock(name))
    repo.commit()


def test_a_python_advisory_only_at_head_fails_the_change(repo: Repo, capsys: Output) -> None:
    add_python_package(repo, "another")
    runner = FakeRunner(vulnerable={"another": HIGH, PYTHON_PACKAGE: HIGH})

    assert scan(repo, runner, "change") == 1

    out = capsys.readouterr().out.splitlines()
    assert f"FAIL pip-audit rule {ADVISORY} at package another: 1 of 1 not excused" in out
    assert (
        f"forgiven, already at the base: pip-audit rule {ADVISORY} at package {PYTHON_PACKAGE}: "
        "1 of 1 not excused" in out
    )
    assert runner.python_audited == [{PYTHON_PACKAGE, "another"}, {PYTHON_PACKAGE}]
    # HEAD and the base share one cache, gone with the run.
    (cache,) = set(runner.caches)
    assert not Path(cache).exists()


def test_removing_a_pip_audit_entry_that_is_still_needed_fails_the_change(
    repo: Repo, capsys: Output
) -> None:
    repo.write(EXCEPTIONS, excused(tool="pip-audit", package=PYTHON_PACKAGE))
    repo.commit()
    start_change(repo)
    repo.write(EXCEPTIONS, "")
    repo.commit()

    assert scan(repo, FakeRunner(vulnerable={PYTHON_PACKAGE: HIGH}), "change") == 1

    assert f"FAIL pip-audit rule {ADVISORY}" in capsys.readouterr().out


class UnreachableService(FakeRunner):
    """pip-audit as it answers when PyPI cannot be asked: exit 1 and no report."""

    def __call__(self, command: Sequence[str], cwd: Path) -> ProcessResult:
        if Path(command[0]).name == "pip-audit":
            return ProcessResult(1, "", CHILD_OUTPUT)
        return super().__call__(command, cwd)


def test_a_pypi_failure_exits_2_without_what_pip_audit_printed(repo: Repo, capsys: Output) -> None:
    assert scan(repo, UnreachableService(), "full") == 2

    assert capsys.readouterr() == (
        "the scan could not be done: pip-audit failed: the report is not JSON (exit code 1)\n",
        "",
    )


def test_a_missing_pip_audit_binary_exits_2(repo: Repo, capsys: Output) -> None:
    (repo.tools / "pip-audit" / "bin" / "pip-audit").unlink()

    assert scan(repo, FakeRunner(), "full") == 2

    assert capsys.readouterr().out == (
        "the scan could not be done: pip-audit failed: no binary in the tools directory, "
        "install it with scripts/security/install.sh\n"
    )


# An insecure line with a made-up name in it, which no output may carry.
INSECURE_LINE = "eval(what_the_code_says)"


def semgrep_failure(path: str, rule: str, line: int) -> str:
    return f"FAIL semgrep rule {rule} at path {path} lines {line}: 1 of 1 not excused"


def test_an_insecure_line_fails_and_the_output_shows_path_line_and_rule_but_no_code(
    repo: Repo, capsys: Output
) -> None:
    repo.write("app/bad.py", f"x = 1\n{INSECURE_LINE}\n")
    repo.write("web/src/bad.ts", f"{INSECURE_LINE};\n")
    repo.commit()

    assert scan(repo, FakeRunner(), "full") == 1

    out = capsys.readouterr().out
    assert semgrep_failure("app/bad.py", PY_RULE, 2) in out.splitlines()
    assert semgrep_failure("web/src/bad.ts", TS_RULE, 1) in out.splitlines()
    assert "what_the_code_says" not in out


def change_with_debt(repo: Repo, path: str = "app/debt.py") -> None:
    """An insecure line already at the base of a change."""
    repo.write(path, f"{INSECURE_LINE}\n" + "a_line_of_the_file = 1\n" * 10)
    repo.commit()
    start_change(repo)


def test_existing_debt_is_forgiven_in_a_change_of_the_file_that_holds_it(
    repo: Repo, capsys: Output
) -> None:
    change_with_debt(repo)
    repo.write("app/debt.py", f"{INSECURE_LINE}\nanother = 2\n")
    repo.write("web/src/untouched.ts", "nothing\n")
    repo.commit()
    runner = FakeRunner()

    assert scan(repo, runner, "change") == 0

    assert runner.analysed == [{"app/debt.py", "web/src/untouched.ts"}, {"app/debt.py"}]
    assert capsys.readouterr().out.splitlines()[0] == (
        f"forgiven, already at the base: semgrep rule {PY_RULE} at path app/debt.py lines 1: "
        "1 of 1 not excused"
    )


def test_an_unchanged_file_is_not_analysed_in_a_change(repo: Repo) -> None:
    change_with_debt(repo)
    repo.write("app/other.py", "x = 1\n")
    repo.commit()
    runner = FakeRunner()

    assert scan(repo, runner, "change") == 0

    assert runner.analysed == [{"app/other.py"}]


def test_a_renamed_file_keeps_its_debt_forgiven_under_its_new_name(
    repo: Repo, capsys: Output
) -> None:
    change_with_debt(repo)
    repo.git("mv", "app/debt.py", "app/moved.py")
    repo.commit()
    runner = FakeRunner()

    assert scan(repo, runner, "change") == 0

    assert runner.analysed == [{"app/moved.py"}, {"app/debt.py"}]
    assert "forgiven, already at the base: " in capsys.readouterr().out


@pytest.mark.parametrize(
    "path",
    ["scripts/security/anything.py", "scripts/ci_changes.py", "scripts/docs/ci-fetch.sh"],
)
def test_a_change_to_the_scan_analyses_everything_and_forgives_nothing(
    repo: Repo, capsys: Output, path: str
) -> None:
    change_with_debt(repo)
    repo.write(path, "changed\n")
    repo.commit()

    assert_whole_analysis(repo, capsys, "change")


@pytest.mark.parametrize(
    ("before", "after"),
    [("", excused()), (excused(), ""), (excused() + KEPT, KEPT + excused())],
    ids=["an entry of another tool added", "removed", "reordered"],
)
def test_any_change_to_the_exceptions_file_analyses_everything(
    repo: Repo, capsys: Output, before: str, after: str
) -> None:
    repo.write(EXCEPTIONS, before)
    change_with_debt(repo)
    repo.write(EXCEPTIONS, after)
    repo.commit()

    assert_whole_analysis(repo, capsys, "change")


@pytest.mark.parametrize("mode", ["full", "change"])
def test_a_full_run_and_one_with_no_base_analyse_everything(
    repo: Repo, capsys: Output, mode: str
) -> None:
    change_with_debt(repo)
    one_more_commit(repo)

    assert_whole_analysis(repo, capsys, mode, "schedule", "refs/heads/master")


def assert_whole_analysis(repo: Repo, capsys: Output, *arguments: str) -> None:
    """The run analyses every source file of HEAD and nothing of the base, so debt fails."""
    runner = FakeRunner()

    assert scan(repo, runner, *arguments) == 1

    (analysed,) = runner.analysed
    assert "app/debt.py" in analysed
    assert semgrep_failure("app/debt.py", PY_RULE, 1) in capsys.readouterr().out.splitlines()


# The one path that `static_analysis.py` lets parse only in part.
PARTIAL = "web/src/api/paymentMethods.ts"


def lines_about_unread_files(out: str) -> list[str]:
    return [each for each in out.splitlines() if each.startswith("not ")]


def test_a_file_unreadable_at_the_base_and_clean_at_head_passes_and_is_printed(
    repo: Repo, capsys: Output
) -> None:
    repo.write("app/broken.py", f"{UNPARSABLE}\n{INSECURE_LINE}\n")
    repo.commit()
    start_change(repo)
    repo.write("app/broken.py", "x = 1\n")
    repo.commit()

    assert scan(repo, FakeRunner(), "change") == 0

    assert lines_about_unread_files(capsys.readouterr().out) == ["not read at base: app/broken.py"]


def test_a_file_unreadable_at_the_base_forgives_nothing_of_it_at_head(
    repo: Repo, capsys: Output
) -> None:
    repo.write("app/broken.py", f"{UNPARSABLE}\n{INSECURE_LINE}\n")
    repo.commit()
    start_change(repo)
    repo.write("app/broken.py", f"{INSECURE_LINE}\n")
    repo.commit()

    assert scan(repo, FakeRunner(), "change") == 1

    out = capsys.readouterr().out
    assert semgrep_failure("app/broken.py", PY_RULE, 1) in out.splitlines()
    assert "not read at base: app/broken.py" in out.splitlines()


@pytest.mark.parametrize("mode", ["full", "change"])
def test_a_file_not_fully_read_at_head_is_printed_on_every_run(
    repo: Repo, capsys: Output, mode: str
) -> None:
    start_change(repo)
    repo.write(PARTIAL, f"{UNPARSABLE}\n")
    repo.commit()

    assert scan(repo, FakeRunner(), mode) == 0

    assert lines_about_unread_files(capsys.readouterr().out) == [f"not fully read: {PARTIAL}"]


@pytest.mark.parametrize(
    "added",
    [excused(), entry("2030-06-01", tool="semgrep", path="app/debt.py", code=INSECURE_LINE)],
    ids=["an npm audit entry", "a semgrep entry"],
)
def test_widening_semgrep_for_the_exceptions_file_leaves_the_gitleaks_range_narrow(
    repo: Repo, added: str
) -> None:
    change_with_debt(repo)
    base = repo.git("rev-parse", "HEAD")
    repo.write(EXCEPTIONS, added)
    repo.commit()
    runner = FakeRunner()

    scan(repo, runner, "change")

    assert runner.scanned_range == f"{base}..HEAD"
    assert runner.analysed == [{"app/debt.py"}]


def test_removing_a_semgrep_entry_that_is_still_needed_fails_the_change(
    repo: Repo, capsys: Output
) -> None:
    needed = entry(
        "2030-06-01", tool="semgrep", rule=PY_RULE, path="app/debt.py", code=INSECURE_LINE
    )
    repo.write(EXCEPTIONS, needed)
    change_with_debt(repo)

    assert scan(repo, FakeRunner(), "change") == 0

    repo.write(EXCEPTIONS, "")
    repo.commit()
    assert scan(repo, FakeRunner(), "change") == 1
    assert semgrep_failure("app/debt.py", PY_RULE, 1) in capsys.readouterr().out.splitlines()


class BrokenSemgrep(FakeRunner):
    """A Semgrep that exits with `exit_code` and writes `document` as its report, or none."""

    def __init__(self, exit_code: int, document: str | None) -> None:
        super().__init__()
        self.exit_code, self.document = exit_code, document

    def semgrep(self, command: Sequence[str], tree: Path) -> ProcessResult:
        if self.document is not None:
            (output,) = (each for each in command if each.startswith("--output="))
            Path(output.removeprefix("--output=")).write_text(self.document)
        return ProcessResult(self.exit_code, CHILD_OUTPUT, CHILD_OUTPUT)


RULE_DID_NOT_LOAD = json.dumps(
    {
        "results": [],
        "errors": [{"type": "Rule parse error", "message": CHILD_OUTPUT}],
        "paths": {"scanned": ["app/a.py"]},
    }
)


@pytest.mark.parametrize(
    ("exit_code", "document", "said"),
    [
        (2, None, "unexpected exit status (exit code 2)"),
        (0, RULE_DID_NOT_LOAD, "the report holds an error that is not a parse error"),
        (0, CHILD_OUTPUT, "the report is missing or unreadable"),
    ],
    ids=["a crash", "a rule that does not load", "unreadable output"],
)
def test_a_semgrep_that_cannot_be_trusted_exits_2_with_its_own_message(
    repo: Repo, capsys: Output, exit_code: int, document: str | None, said: str
) -> None:
    repo.write("app/a.py", "x = 1\n")
    repo.commit()

    assert scan(repo, BrokenSemgrep(exit_code, document), "full") == 2

    assert capsys.readouterr() == (f"the scan could not be done: semgrep failed: {said}\n", "")

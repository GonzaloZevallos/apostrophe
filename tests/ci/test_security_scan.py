"""`scripts/security/scan.py`, through its entry function: real git in a temporary repository, a
fake gitleaks and a fixed date.

Every finding is invented: a commit id of one repeated digit, a made-up rule name."""

from __future__ import annotations

import json
import re
from collections.abc import Sequence
from datetime import date
from pathlib import Path

import pytest

from scripts.security.exceptions import FingerprintLocation, load_exceptions
from scripts.security.process import ProcessResult, Runner, ToolFailureError, run
from scripts.security.samples import PLACEHOLDER, PLANTED, RESOLVED, Core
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
        self.roots: list[Path] = []

    def __call__(self, command: Sequence[str], cwd: Path) -> ProcessResult:
        self.calls.append(list(command))
        self.roots.append(cwd)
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


def passing_sample(core: Core, runner: Runner, today: date) -> None:
    """A self-check that passed, for the tests about the real scan."""


def scan(repo: Repo, runner: FakeRunner, mode: str, *rest: str) -> int:
    argv = [mode, str(repo.tools), *rest]
    return main(argv, root=repo.root, runner=runner, today=TODAY, sample=passing_sample)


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
    ]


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

    argv = ["full", str(repo.tools)]
    assert main(argv, root=clone, runner=runner, today=TODAY, sample=passing_sample) == 2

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
    """A gitleaks that reports the samples' keys, and nothing in `real_root`, which is clean."""

    def __init__(self, real_root: Path) -> None:
        super().__init__()
        self.real_root = real_root.resolve()
        self.ranges: list[tuple[bool, str]] = []

    def __call__(self, command: Sequence[str], cwd: Path) -> ProcessResult:
        if Path(command[0]).name != "gitleaks":
            return super().__call__(command, cwd)
        if cwd.name == "tree":
            found = self._in_the_tree(cwd)
        else:
            on_sample = cwd.resolve() != self.real_root
            log_range = command[command.index("--log-opts") + 1].split()[-1]
            self.ranges.append((on_sample, log_range))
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

    assert main(["full", str(repo.tools)], root=repo.root, runner=runner, today=TODAY) == 0

    (*samples, real) = runner.ranges
    assert len(samples) == 6
    for narrow, history in zip(samples[::2], samples[1::2], strict=True):
        assert narrow[0] and re.fullmatch(r"[0-9a-f]{40}\.\.HEAD", narrow[1])
        assert history == (True, "HEAD")
    assert real == (False, "HEAD")
    assert capsys.readouterr().out.splitlines()[0] == "range: HEAD"

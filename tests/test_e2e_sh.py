"""`web/scripts/e2e.sh` as a command (GH-2033): what it runs, prints and returns.

`npx` and `git` are fakes. `uv` is a fake that forwards to this interpreter in the directory it was
called from, so `plan` and `verify` are the real ones of `scripts/ci_e2e.py`. The script runs in
`tmp/web`, never in the real `web/`, where it would delete old runs, and `tmp/scripts` links to the
real `scripts/`: `python -m scripts.ci_e2e` resolves only if the script did `cd ..`.
"""

from __future__ import annotations

import json
import os
import signal
import subprocess
import sys
from collections.abc import Sequence
from dataclasses import dataclass, field
from pathlib import Path

import pytest

REPO_ROOT = Path(__file__).resolve().parents[1]
SCRIPT = REPO_ROOT / "web" / "scripts" / "e2e.sh"

# The spec files of the fake suite, one test each, titled as the file.
FILES = ("one", "two")

FAKE_NPX = """
import json, os, signal, sys
from pathlib import Path

fake = Path(os.environ["FAKE_DIR"])
args = sys.argv[1:]
with (fake / "npx.log").open("a") as log:
    log.write(json.dumps(args) + "\\n")
if args[:2] != ["playwright", "test"]:
    sys.exit(0)
if "--list" in args:
    if name := os.environ.get("FAKE_SIGNAL"):
        os.kill(os.getppid(), getattr(signal, name))
    print((fake / "listing.json").read_text())
    sys.exit(int(os.environ.get("FAKE_LIST_STATUS", "0")))
print("Running 2 tests using 3 workers", flush=True)
for arg in args:
    if arg.startswith("--test-list="):
        (fake / "test-list").write_text(Path(arg.partition("=")[2]).read_text())
output = Path(os.environ["PLAYWRIGHT_OUTPUT_DIR"])
output.mkdir(parents=True)
(output / "results.json").write_text((fake / "results.json").read_text())
(output / "junit.xml").write_text(
    '<testsuite><testcase classname="one.spec.ts" name="one"><failure/></testcase></testsuite>'
)
sys.exit(int(os.environ.get("FAKE_RUN_STATUS", "0")))
"""

FAKE_UV = """
import json, os, sys
from pathlib import Path

args = sys.argv[1:]
with (Path(os.environ["FAKE_DIR"]) / "uv.log").open("a") as log:
    log.write(json.dumps([os.getcwd(), *args]) + "\\n")
if args[:3] != ["run", "--no-project", "python"]:
    sys.exit(f"fake uv: unexpected arguments {args}")
os.execv(sys.executable, [sys.executable, *args[3:]])
"""

FAKE_GIT = """
print("abc1234")
"""


def _report(files: Sequence[str], *, ran: bool, errors: Sequence[str] = ()) -> str:
    """A JSON report of Playwright: the listing, or the results of a run of `files`."""
    suites = []
    for name in files:
        file = f"{name}.spec.ts"
        entry = {
            "projectName": "secure-origin",
            "expectedStatus": "passed",
            "results": [{"status": "passed"}] if ran else [],
        }
        spec = {"title": name, "file": file, "tests": [entry]}
        suites.append({"title": file, "file": file, "specs": [spec]})
    return json.dumps({"suites": suites, "errors": [{"message": text} for text in errors]})


@dataclass
class Run:
    status: int
    stdout: str
    stderr: str
    npx: list[list[str]] = field(default_factory=list)
    uv: list[list[str]] = field(default_factory=list)
    """The working directory, then the arguments."""


def _default_signals() -> None:
    """A shell cannot trap a signal ignored when it started, as `INT` is in a background job."""
    for number in (signal.SIGINT, signal.SIGTERM, signal.SIGHUP):
        signal.signal(number, signal.SIG_DFL)


class Harness:
    def __init__(self, root: Path) -> None:
        self.root = root.resolve()
        self.web = self.root / "web"
        self.web.mkdir()
        (self.root / "scripts").symlink_to(REPO_ROOT / "scripts")
        self.scratch = self.root / "scratch"
        self.scratch.mkdir()
        self.fake = self.root / "fake"
        self.bin = self.fake / "bin"
        self.bin.mkdir(parents=True)
        for name, source in (("npx", FAKE_NPX), ("uv", FAKE_UV), ("git", FAKE_GIT)):
            program = self.bin / name
            program.write_text(f"#!{sys.executable}\n{source}")
            program.chmod(0o755)
        self.listing(_report(FILES, ran=False))
        self.results(_report(FILES, ran=True))

    def listing(self, text: str) -> None:
        (self.fake / "listing.json").write_text(text)

    def results(self, text: str) -> None:
        (self.fake / "results.json").write_text(text)

    def run(self, *args: str, **env: str) -> Run:
        environment = {
            "PATH": f"{self.bin}{os.pathsep}{os.environ['PATH']}",
            "TMPDIR": str(self.scratch),
            "FAKE_DIR": str(self.fake),
            **env,
        }
        done = subprocess.run(
            ["sh", str(SCRIPT), *args],
            cwd=self.web,
            env=environment,
            capture_output=True,
            text=True,
            timeout=60,
            preexec_fn=_default_signals,
        )
        return Run(done.returncode, done.stdout, done.stderr, self._log("npx"), self._log("uv"))

    def _log(self, name: str) -> list[list[str]]:
        log = self.fake / f"{name}.log"
        if not log.exists():
            return []
        return [json.loads(line) for line in log.read_text().splitlines()]


@pytest.fixture
def harness(tmp_path: Path) -> Harness:
    return Harness(tmp_path)


def _test_runs(run: Run) -> list[list[str]]:
    """The calls of `npx` that run tests: neither the build nor the listing."""
    return [call for call in run.npx if call[:2] == ["playwright", "test"] and "--list" not in call]


# A relative `TMPDIR` makes `mktemp` answer with a relative path.
@pytest.mark.parametrize("tmpdir", ["absolute", "relative"])
def test_a_green_shard_runs_its_test_list_and_is_verified(harness: Harness, tmpdir: str) -> None:
    env = {"TMPDIR": "../scratch"} if tmpdir == "relative" else {}

    run = harness.run("--shard=1/1", **env)

    assert run.status == 0, run.stderr
    ((*command, flag),) = _test_runs(run)
    assert command == ["playwright", "test"]
    option, _, test_list = flag.partition("=")
    assert option == "--test-list" and Path(test_list).is_absolute()
    assert (harness.fake / "test-list").read_text().splitlines() == [
        "[secure-origin] › one.spec.ts",
        "[secure-origin] › two.spec.ts",
    ]
    lines = run.stdout.splitlines()
    assert lines.index("e2e: shard 1 of 1") < lines.index("Running 2 tests using 3 workers")
    verify = run.uv[-1]
    assert verify[0] == str(harness.root)
    assert "verify" in verify and all(Path(path).is_absolute() for path in verify[-2:])
    assert list(harness.scratch.iterdir()) == []


def test_without_shard_playwright_gets_the_arguments_and_nothing_else_runs(
    harness: Harness,
) -> None:
    args = ["--only-changed=abc", "e2e/a b.spec.ts", "--grep=it's $HOME"]

    run = harness.run(*args)

    assert run.status == 0, run.stderr
    assert run.npx == [["vite", "build"], ["playwright", "test", *args]]
    assert run.uv == []
    assert "e2e: shard" not in run.stdout
    assert list(harness.scratch.iterdir()) == []


def test_with_shard_the_other_arguments_shape_the_listing_alone(harness: Harness) -> None:
    run = harness.run("e2e/one spec.ts", "--shard=1/1", "--grep=it's $HOME")

    assert run.status == 0, run.stderr
    listing = ["playwright", "test", "--list", "--reporter=json"]
    assert [*listing, "e2e/one spec.ts", "--grep=it's $HOME"] in run.npx
    ((_, _, flag),) = _test_runs(run)
    assert flag.startswith("--test-list=")


def test_a_shard_that_did_not_run_a_test_it_owed_is_red(harness: Harness) -> None:
    harness.results(_report(["one"], ran=True))

    run = harness.run("--shard=1/1")

    assert run.status == 1
    assert "ci_e2e: missing: [secure-origin] › two.spec.ts › two" in run.stderr


@pytest.mark.parametrize(
    ("flag", "errors", "refusal"),
    [
        ("--shard=1/1", ["boom"], "ci_e2e: listing: boom"),
        ("--shard=5/4", [], "ci_e2e: --shard must be N/M with N from 1 to M: '5/4'"),
        ("--shard=", [], "ci_e2e: --shard must be N/M with N from 1 to M: ''"),
    ],
)
def test_a_refused_plan_is_red_and_runs_no_test(
    harness: Harness, flag: str, errors: list[str], refusal: str
) -> None:
    harness.listing(_report(FILES, ran=False, errors=errors))

    run = harness.run(flag)

    assert run.status == 1
    assert refusal in run.stderr
    assert _test_runs(run) == []
    assert "e2e: shard" not in run.stdout
    assert list(harness.scratch.iterdir()) == []


@pytest.mark.parametrize("errors", [[], ["boom"]])
def test_a_failed_listing_is_red_and_runs_no_test(harness: Harness, errors: list[str]) -> None:
    harness.listing(_report(FILES, ran=False, errors=errors))

    run = harness.run("--shard=1/1", FAKE_LIST_STATUS="3")

    assert run.status == 3
    assert "e2e: the listing failed" in run.stderr
    assert all(f"ci_e2e: listing: {text}" in run.stderr for text in errors)
    assert _test_runs(run) == []
    assert list(harness.scratch.iterdir()) == []


@pytest.mark.parametrize("args", [["--shard", "1/1"], ["--shard=1/2", "--shard=2/2"]])
def test_a_bare_or_a_second_shard_flag_is_refused_before_the_build(
    harness: Harness, args: list[str]
) -> None:
    run = harness.run(*args)

    assert run.status == 1
    assert "e2e: the shard is given once, as --shard=N/M" in run.stderr
    assert run.npx == []


@pytest.mark.parametrize("args", [[], ["--shard=1/1"]])
def test_a_failed_run_keeps_its_status_and_names_what_failed(
    harness: Harness, args: list[str]
) -> None:
    run = harness.run(*args, FAKE_RUN_STATUS="3")

    assert run.status == 3
    lines = run.stdout.splitlines()
    assert lines[-3:-1] == ["e2e: failed:", "one.spec.ts › one"]
    assert lines[-1].startswith("e2e: traces in test-results/abc1234-")
    assert not any("verify" in call for call in run.uv)


@pytest.mark.parametrize(("name", "status"), [("SIGINT", 130), ("SIGTERM", 143), ("SIGHUP", 129)])
def test_a_signal_ends_the_script_before_the_next_command(
    harness: Harness, name: str, status: int
) -> None:
    run = harness.run("--shard=1/1", FAKE_SIGNAL=name)

    assert run.status == status
    assert run.uv == []
    assert _test_runs(run) == []
    assert list(harness.scratch.iterdir()) == []

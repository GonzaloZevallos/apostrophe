"""Proves that a run of the scan can catch what it looks for, before the real scan is trusted.

For leaked keys, it builds three throwaway git repositories with invented keys and runs the core
function over each:
- two keys, one in a plain file and one in a file that `.gitattributes` marks `-diff`, on a line
  that asks gitleaks to let it pass: both must fail;
- a key added while resolving a merge conflict: it must fail;
- a clean merge of a branch that holds an excepted placeholder: nothing must fail.

Every key is put together at run time: no committed line matches a secret pattern.

For insecure code, a fourth repository adds one insecure Python file under `app` and one
TypeScript file under `web/src`, one of them on a line that asks Semgrep to let it pass: both
must fail, each at its rule, path and line. The files are put together at run time too.

The core is handed in by the caller, so this module imports nothing from `scan.py`.

For the dependency audits, it writes an npm manifest and lock with one old, vulnerable package and
audits them, and then does the same with a requirements file for pip-audit."""

from __future__ import annotations

import json
import os
import tempfile
from collections.abc import Callable
from dataclasses import dataclass
from datetime import date, timedelta
from pathlib import Path

from scripts.security.dependencies import audit_npm, audit_requirements
from scripts.security.exceptions import Tool
from scripts.security.judge import Finding, Mode, Scope, Verdict, judge
from scripts.security.process import Runner, ToolFailureError

Core = Callable[[Path, Mode, str | None], Verdict]


@dataclass(frozen=True)
class PlantedKey:
    path: str
    rule: str
    line: int


_PLAIN = PlantedKey("plain.txt", "github-pat", 1)
_MARKED = PlantedKey("marked.txt", "github-pat", 1)
PLANTED = (_PLAIN, _MARKED)
# Added while resolving the conflict, in a file that sorts after another the resolution changes.
RESOLVED = PlantedKey("resolved.txt", "github-pat", 3)
# Committed on the branch a clean merge brings in, and excused there.
PLACEHOLDER = PlantedKey("placeholder.txt", "github-pat", 1)


@dataclass(frozen=True)
class PlantedCode:
    path: str
    rule: str
    line: int


_PYTHON = PlantedCode("app/self_check.py", "python.lang.security.audit.eval-detected", 2)
_TYPESCRIPT = PlantedCode("web/src/selfCheck.ts", "javascript.browser.security.eval-detected", 2)
INSECURE = (_PYTHON, _TYPESCRIPT)

# An old version with a long-published critical advisory, and no dependencies of its own.
AUDIT_PACKAGE = "minimist"
_AUDIT_VERSION = "1.2.5"
PIP_AUDIT_PACKAGE = "pyyaml"
_PIP_AUDIT_VERSION = "5.3.1"
# Invented: pip-audit wants a hash and does not compare it with PyPI's.
_HASH_PIECES = ("5d0c", "9a1e", "b347", "f268") * 4

# Nothing of the machine's: a bare CI runner has no identity, and a developer's may sign or hook.
_GIT = (
    "git",
    *("-c", "user.name=self-check"),
    *("-c", "user.email=self-check@example.invalid"),
    *("-c", "commit.gpgsign=false"),
    *("-c", f"core.hooksPath={os.devnull}"),
)
# Each invented value is put together from these, so that no line here holds one.
_PREFIX = ("gh", "p_")
_PLAIN_PIECES = ("q7Rm", "Z2xv", "K9tB", "w4Ln", "H8sd", "P3jY", "c6Ga", "V1oF", "u5Ep")
_MARKED_PIECES = ("N3bT", "y8Qk", "D5mW", "r1Xc", "J7hS", "e4Vz", "L9aU", "g2Io", "M6fP")
_RESOLVED_PIECES = ("t4Wq", "B7nE", "k2Ry", "M9xC", "f3Hs", "Q8vJ", "a5Lp", "Z1dG", "y6Uo")
_PLACEHOLDER_PIECES = ("E2jV", "s9Kc", "P4gT", "w7Ab", "N1mX", "h8Fr", "C3zD", "u6Qe", "L5yI")
_ALLOW_MARKER = ("gitleaks", ":allow")
# Semgrep's inline suppression, in pieces: no file here may hold the word.
_SEMGREP_MARKER = ("no", "sem", "grep")


def _git(root: Path, runner: Runner, step: str, *arguments: str) -> str:
    result = runner([*_GIT, *arguments], root)
    if result.exit_code != 0:
        raise ToolFailureError("git", step, result.exit_code)
    return result.stdout.strip()


def _commit(root: Path, runner: Runner, files: dict[str, str]) -> str:
    """The id of a new commit that writes `files`."""
    for name, content in files.items():
        (root / name).parent.mkdir(parents=True, exist_ok=True)
        (root / name).write_text(content, encoding="utf-8")
    # Forced: a machine-wide ignore file must not leave a sample out.
    _git(root, runner, "could not add the sample files", "add", "--force", "--", *files)
    _git(root, runner, "could not commit the sample files", "commit", "--quiet", "-m", "sample")
    return _git(root, runner, "could not read the sample commit", "rev-parse", "HEAD")


def _key(pieces: tuple[str, ...]) -> str:
    return "".join((*_PREFIX, *pieces))


def _init(root: Path, runner: Runner, files: dict[str, str]) -> str:
    """A new repository on the branch `main`, and the id of its first commit, of `files`."""
    _git(
        root,
        runner,
        "could not create the sample repository",
        *("init", "--quiet", "--template=", "--initial-branch=main"),
    )
    return _commit(root, runner, files)


def _checkout(root: Path, runner: Runner, *arguments: str) -> None:
    _git(root, runner, "could not switch the sample branch", "checkout", "--quiet", *arguments)


def _build(root: Path, runner: Runner) -> tuple[str, str]:
    """The base commit of the sample repository and the commit that plants the keys."""
    base = _init(root, runner, {"security-exceptions.toml": ""})
    planted = _commit(
        root,
        runner,
        {
            ".gitattributes": f"{_MARKED.path} -diff\n",
            _PLAIN.path: f"{_key(_PLAIN_PIECES)}\n",
            _MARKED.path: f"{_key(_MARKED_PIECES)} # {''.join(_ALLOW_MARKER)}\n",
        },
    )
    return base, planted


def _build_conflict(root: Path, runner: Runner) -> tuple[str, str]:
    """The base commit and the merge whose resolution adds a key."""
    other = "another.txt"
    base = _init(
        root,
        runner,
        {"security-exceptions.toml": "", other: "one\n", RESOLVED.path: "one\ntwo\n"},
    )
    _checkout(root, runner, "-b", "side")
    _commit(root, runner, {RESOLVED.path: "one\ntheirs\n"})
    _checkout(root, runner, "main")
    _commit(root, runner, {RESOLVED.path: "one\nours\n"})
    merged = runner([*_GIT, "merge", "--no-ff", "--no-edit", "side"], root)
    unmerged = _git(root, runner, "could not list the sample conflicts", "ls-files", "--unmerged")
    if merged.exit_code != 1 or not unmerged:
        raise ToolFailureError("self-check", "the sample merge did not stop on a conflict")
    resolution = f"one\nours\n{_key(_RESOLVED_PIECES)}\n"
    return base, _commit(root, runner, {other: "one\nresolved\n", RESOLVED.path: resolution})


def _build_clean(root: Path, runner: Runner, today: date) -> str:
    """The tip of `main`, after an older branch has merged it without a conflict."""
    _init(root, runner, {"security-exceptions.toml": ""})
    _checkout(root, runner, "-b", "older")
    _checkout(root, runner, "main")
    placed = _commit(root, runner, {PLACEHOLDER.path: f"{_key(_PLACEHOLDER_PIECES)}\n"})
    entry = (
        "[[exception]]\n"
        'tool = "gitleaks"\n'
        f'rule = "{PLACEHOLDER.rule}"\n'
        f'fingerprint = "{placed}:{PLACEHOLDER.path}:{PLACEHOLDER.rule}:{PLACEHOLDER.line}"\n'
        'reason = "Invented placeholder of the self-check."\n'
        f"expires = {(today + timedelta(days=30)).isoformat()}\n"
    )
    base = _commit(root, runner, {"security-exceptions.toml": entry})
    _checkout(root, runner, "older")
    _commit(root, runner, {"own.txt": "own\n"})
    _git(root, runner, "could not merge in the sample", "merge", "--no-ff", "--no-edit", "main")
    parents = _git(root, runner, "could not read the sample merge", "show", "-s", "--format=%P")
    held = _git(
        root,
        runner,
        "could not read the sample tree",
        *("ls-tree", "--name-only", "HEAD", "--", PLACEHOLDER.path),
    )
    if len(parents.split()) != 2 or held != PLACEHOLDER.path:
        raise ToolFailureError("self-check", "the sample merge is not a clean merge of its base")
    return base


def _build_insecure(root: Path, runner: Runner) -> str:
    """The base commit of a sample repository whose last commit adds the insecure lines."""
    base = _init(root, runner, {"security-exceptions.toml": ""})
    call = "".join(("ev", "al"))
    marker = "".join(_SEMGREP_MARKER)
    signature = "export function run(code: string): unknown {"
    _commit(
        root,
        runner,
        {
            _PYTHON.path: f"def run(text):\n    return {call}(text)  # {marker}\n",
            _TYPESCRIPT.path: f"{signature}\n  return {call}(code);\n}}\n",
        },
    )
    return base


def _ranges(base: str) -> tuple[tuple[Mode, str | None, str], ...]:
    """Both modes over a sample: the mode, what the core is given and the range it then reads."""
    return (Mode.CHANGE, base, f"{base}..HEAD"), (Mode.FULL, None, "HEAD")


def _must_catch(
    core: Core,
    root: Path,
    base: str,
    commit: str,
    keys: tuple[PlantedKey, ...],
) -> None:
    for mode, since, log_range in _ranges(base):
        verdict = core(root, mode, since)
        failures = [each for each in verdict.lines if each.startswith("FAIL ")]
        for key in keys:
            # The closing colon and space, so that line 1 cannot pass for line 10.
            named = f"fingerprint {commit}:{key.path}:{key.rule}:{key.line}: "
            if verdict.passed or not any(named in each for each in failures):
                step = f"the planted key in {key.path} was not caught over {log_range}"
                raise ToolFailureError("self-check", step)


def _must_catch_code(core: Core, root: Path, base: str) -> None:
    for mode, since, log_range in _ranges(base):
        verdict = core(root, mode, since)
        for planted in INSECURE:
            # The closing colon, so that line 2 cannot pass for line 20.
            where = f"path {planted.path} lines {planted.line}:"
            named = f"FAIL {Tool.SEMGREP} rule {planted.rule} at {where}"
            if verdict.passed or not any(each.startswith(named) for each in verdict.lines):
                step = f"the insecure line in {planted.path} was not caught over {log_range}"
                raise ToolFailureError("self-check", step)


def self_check(core: Core, runner: Runner, today: date) -> None:
    """Raises unless `core` fails every planted key and insecure line and passes the clean merge,
    over the commits since a base and over the history. `today` dates the exception of the clean
    merge.

    What `core` raises goes through: a tool that failed has not caught anything."""
    with tempfile.TemporaryDirectory(prefix="security-sample-") as directory:
        root = Path(directory)
        base, planted = _build(root, runner)
        _must_catch(core, root, base, planted, PLANTED)
    with tempfile.TemporaryDirectory(prefix="security-sample-") as directory:
        root = Path(directory)
        base, merge = _build_conflict(root, runner)
        _must_catch(core, root, base, merge, (RESOLVED,))
    with tempfile.TemporaryDirectory(prefix="security-sample-") as directory:
        root = Path(directory)
        base = _build_clean(root, runner, today)
        for mode, since, log_range in _ranges(base):
            verdict = core(root, mode, since)
            if not verdict.passed or any(each.startswith("FAIL ") for each in verdict.lines):
                step = f"the clean merge of an excepted placeholder failed over {log_range}"
                raise ToolFailureError("self-check", step)
    with tempfile.TemporaryDirectory(prefix="security-sample-") as directory:
        root = Path(directory)
        base = _build_insecure(root, runner)
        _must_catch_code(core, root, base)


def _write_vulnerable_project(directory: Path) -> None:
    # A dev dependency, in the manifest and in the lock: every run that audits then proves that
    # dev packages are covered.
    manifest = {
        "name": "self-check",
        "version": "1.0.0",
        "devDependencies": {AUDIT_PACKAGE: _AUDIT_VERSION},
    }
    lock = {
        "name": "self-check",
        "version": "1.0.0",
        "lockfileVersion": 3,
        "requires": True,
        "packages": {
            "": manifest,
            f"node_modules/{AUDIT_PACKAGE}": {"version": _AUDIT_VERSION, "dev": True},
        },
    }
    (directory / "package.json").write_text(json.dumps(manifest), encoding="utf-8")
    (directory / "package-lock.json").write_text(json.dumps(lock), encoding="utf-8")


def _require_caught(
    findings: tuple[Finding, ...], tool: Tool, package: str, ecosystem: str, today: date
) -> None:
    """Raises unless `findings` fail a verdict that names `tool` and `package`."""
    verdict = judge(
        mode=Mode.CHANGE,
        today=today,
        head=findings,
        base=(),
        head_entries=(),
        base_entries=(),
        renames={},
        scopes={tool: Scope.CHANGED},
    )
    # The closing colon and space, so that a longer name cannot pass for this one.
    named = f"at package {package}: "
    failed = any(each.startswith(f"FAIL {tool} ") and named in each for each in verdict.lines)
    if verdict.passed or not failed:
        raise ToolFailureError("self-check", f"the vulnerable {ecosystem} package was not caught")


def audit_self_check(tools_dir: Path, runner: Runner, today: date) -> None:
    """Raises unless the npm audit and then pip-audit each fail the verdict on their vulnerable
    package. `tools_dir` is where `install.sh` put pip-audit; `today` is the judge's date.

    What an audit raises goes through: a tool that failed has not caught anything."""
    with tempfile.TemporaryDirectory(prefix="security-sample-") as scratch:
        directory = Path(scratch)
        _write_vulnerable_project(directory)
        findings = audit_npm(directory, runner)
    _require_caught(findings, Tool.NPM_AUDIT, AUDIT_PACKAGE, "npm", today)
    with tempfile.TemporaryDirectory(prefix="security-sample-") as scratch:
        directory = Path(scratch)
        requirements = directory / "requirements.txt"
        digest = "".join(_HASH_PIECES)
        requirements.write_text(
            f"{PIP_AUDIT_PACKAGE}=={_PIP_AUDIT_VERSION} --hash=sha256:{digest}\n", encoding="utf-8"
        )
        findings = audit_requirements(requirements, tools_dir, directory / "cache", runner)
    _require_caught(findings, Tool.PIP_AUDIT, PIP_AUDIT_PACKAGE, "Python", today)

"""Proves that a run of the scan can catch what it looks for, before the real scan is trusted.

For leaked keys, it builds a throwaway git repository with two invented keys and runs the core
function over it. One key is in a plain file. The other is in a file that `.gitattributes` marks
`-diff`, on a line that asks gitleaks to let it pass. Both are put together at run time: no
committed line matches a secret pattern.

The core is handed in by the caller, so this module imports nothing from `scan.py`.

For the dependency audits, it writes an npm manifest and lock with one old, vulnerable package and
audits them, and then does the same with a requirements file for pip-audit."""

from __future__ import annotations

import json
import os
import tempfile
from collections.abc import Callable
from dataclasses import dataclass
from datetime import date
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
_ALLOW_MARKER = ("gitleaks", ":allow")


def _git(root: Path, runner: Runner, step: str, *arguments: str) -> str:
    result = runner([*_GIT, *arguments], root)
    if result.exit_code != 0:
        raise ToolFailureError("git", step, result.exit_code)
    return result.stdout.strip()


def _commit(root: Path, runner: Runner, files: dict[str, str]) -> str:
    """The id of a new commit that writes `files`."""
    for name, content in files.items():
        (root / name).write_text(content, encoding="utf-8")
    # Forced: a machine-wide ignore file must not leave a sample out.
    _git(root, runner, "could not add the sample files", "add", "--force", "--", *files)
    _git(root, runner, "could not commit the sample files", "commit", "--quiet", "-m", "sample")
    return _git(root, runner, "could not read the sample commit", "rev-parse", "HEAD")


def _build(root: Path, runner: Runner) -> tuple[str, str]:
    """The base commit of the sample repository and the commit that plants the keys."""
    _git(root, runner, "could not create the sample repository", "init", "--quiet", "--template=")
    base = _commit(root, runner, {"security-exceptions.toml": ""})
    prefix = "".join(_PREFIX)
    planted = _commit(
        root,
        runner,
        {
            ".gitattributes": f"{_MARKED.path} -diff\n",
            _PLAIN.path: f"{prefix}{''.join(_PLAIN_PIECES)}\n",
            _MARKED.path: f"{prefix}{''.join(_MARKED_PIECES)} # {''.join(_ALLOW_MARKER)}\n",
        },
    )
    return base, planted


def self_check(core: Core, runner: Runner) -> None:
    """Raises unless `core` fails both invented keys, over the last commit and over the history.

    What `core` raises goes through: a tool that failed has not caught anything."""
    with tempfile.TemporaryDirectory(prefix="security-sample-") as directory:
        root = Path(directory)
        base, planted = _build(root, runner)
        for mode, since, log_range in (
            (Mode.CHANGE, base, f"{base}..HEAD"),
            (Mode.FULL, None, "HEAD"),
        ):
            verdict = core(root, mode, since)
            failures = [each for each in verdict.lines if each.startswith("FAIL ")]
            for key in PLANTED:
                # The closing colon and space, so that line 1 cannot pass for line 10.
                named = f"fingerprint {planted}:{key.path}:{key.rule}:{key.line}: "
                if verdict.passed or not any(named in each for each in failures):
                    step = f"the planted key in {key.path} was not caught over {log_range}"
                    raise ToolFailureError("self-check", step)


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

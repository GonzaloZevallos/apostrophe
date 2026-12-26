"""How the security scripts start another program: with the inherited settings of git, gitleaks,
npm, uv and pip removed, and with failures that never carry what the program printed."""

from __future__ import annotations

import os
import subprocess
from collections.abc import Mapping, Sequence
from dataclasses import dataclass, field
from pathlib import Path
from typing import Protocol


@dataclass(frozen=True)
class ProcessResult:
    exit_code: int
    # Out of the `repr`: the output can quote what was scanned.
    stdout: str = field(repr=False)
    stderr: str = field(repr=False)


class Runner(Protocol):
    def __call__(self, command: Sequence[str], cwd: Path) -> ProcessResult: ...


class ToolFailureError(Exception):
    """A tool could not do its job. The message is our own text, never the tool's output."""

    def __init__(self, tool: str, step: str, exit_code: int | None = None) -> None:
        code = "" if exit_code is None else f" (exit code {exit_code})"
        super().__init__(f"{tool} failed: {step}{code}")


# These only say where files live, so dropping them would change nothing but the time it takes.
# npm reads its settings in any letter case.
_KEPT_NPM = "npm_config_cache"
_KEPT_UV = frozenset({"UV_CACHE_DIR", "UV_PYTHON_INSTALL_DIR"})


def _is_inherited_setting(name: str) -> bool:
    """Whether `name` could change what git reads or what a scanner covers, asks or reports."""
    if name.lower().startswith("npm_config_"):
        return name.lower() != _KEPT_NPM
    return name.startswith(("GIT_", "GITLEAKS_", "UV_", "PIP_")) and name not in _KEPT_UV


def cleaned_environment(inherited: Mapping[str, str]) -> dict[str, str]:
    """`inherited` with nothing left that changes what git reads or what a scanner reports.

    `merge.regen.driver`, the merge driver `.gitattributes` names, is pinned to git's plain text
    merge: the scan of merges redoes each merge, and a clone's own driver would change what it
    reports. Another custom driver needs a pin of its own, and the other settings of a
    repository's `.git/config` still apply."""
    """`inherited` with nothing left that changes what git reads or what a scanner reports."""
    kept = {name: value for name, value in inherited.items() if not _is_inherited_setting(name)}
    return {
        **kept,
        "GIT_CONFIG_GLOBAL": os.devnull,
        "GIT_CONFIG_NOSYSTEM": "1",
        "GIT_NO_REPLACE_OBJECTS": "1",
        "GIT_CONFIG_COUNT": "1",
        "GIT_CONFIG_KEY_0": "merge.regen.driver",
        "GIT_CONFIG_VALUE_0": "git merge-file %A %O %B",
        "npm_config_userconfig": os.devnull,
        # Not the same path: npm refuses to load one file twice.
        "npm_config_globalconfig": f"{os.devnull}/npmrc",
    }


def git_output(root: Path, runner: Runner, step: str, *arguments: str) -> str:
    """What git printed. A git command that failed is a tool failure, never an empty answer."""
    result = runner(["git", *arguments], root)
    if result.exit_code != 0:
        raise ToolFailureError("git", step, result.exit_code)
    return result.stdout


def run(command: Sequence[str], cwd: Path) -> ProcessResult:
    """The real `Runner`."""
    try:
        completed = subprocess.run(
            list(command),
            cwd=cwd,
            env=cleaned_environment(os.environ),
            capture_output=True,
            check=False,
        )
    except OSError:
        # Raised outside this block, so our error holds no reference to this one.
        pass
    else:
        return ProcessResult(
            completed.returncode,
            completed.stdout.decode("utf-8", errors="replace"),
            completed.stderr.decode("utf-8", errors="replace"),
        )
    raise ToolFailureError(Path(command[0]).name, "could not start")

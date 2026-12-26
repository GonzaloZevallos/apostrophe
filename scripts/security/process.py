"""How the security scripts start another program: with git's and gitleaks's inherited settings
removed, and with failures that never carry what the program printed."""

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


def cleaned_environment(inherited: Mapping[str, str]) -> dict[str, str]:
    """`inherited` with nothing left that changes what git reads or what gitleaks reports.

    `merge.regen.driver`, the merge driver `.gitattributes` names, is pinned to git's plain text
    merge: the scan of merges redoes each merge, and a clone's own driver would change what it
    reports. Another custom driver needs a pin of its own, and the other settings of a
    repository's `.git/config` still apply."""
    kept = {
        name: value
        for name, value in inherited.items()
        if not name.startswith(("GIT_", "GITLEAKS_"))
    }
    return {
        **kept,
        "GIT_CONFIG_GLOBAL": os.devnull,
        "GIT_CONFIG_NOSYSTEM": "1",
        "GIT_NO_REPLACE_OBJECTS": "1",
        "GIT_CONFIG_COUNT": "1",
        "GIT_CONFIG_KEY_0": "merge.regen.driver",
        "GIT_CONFIG_VALUE_0": "git merge-file %A %O %B",
    }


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

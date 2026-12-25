"""`scripts/list-errors.sh` and the module it runs, as processes: the executable bit, the
arguments and `.env` it hands on, and what the interpreter's exit flush adds.

The script runs as a copy inside its own temporary root with a stub `uv`, and the module
with an environment built from scratch, so no real `.env` or record is ever read.
"""

import os
import shutil
import subprocess
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[2]
SCRIPT = ROOT / "scripts" / "list-errors.sh"
# Stands in for `uv`: records what it was run with, and one variable `.env` sets.
STUB_UV = """#!/bin/sh
printf '%s\\n' "$@" > "$HOME/arguments"
printf '%s\\n' "$FROM_DOT_ENV" > "$HOME/variable"
"""
COMMAND = ["run", "--no-project", "python", "-m", "app.error_records.adapters.cli"]


def test_the_script_is_executable() -> None:
    assert os.access(SCRIPT, os.X_OK)


@pytest.mark.parametrize("arguments", [[], ["--one", "two words"]], ids=["none", "two"])
def test_the_script_hands_its_arguments_and_dot_env_to_the_module(
    tmp_path: Path, arguments: list[str]
) -> None:
    root, stubs = tmp_path / "checkout", tmp_path / "stubs"
    (root / "scripts").mkdir(parents=True)
    stubs.mkdir()
    (stubs / "uv").write_text(STUB_UV, encoding="ascii")
    (stubs / "uv").chmod(0o755)
    (root / ".env").write_text("FROM_DOT_ENV=seen\n", encoding="ascii")
    script = shutil.copy(SCRIPT, root / "scripts" / SCRIPT.name)

    done = subprocess.run(
        [str(script), *arguments],
        cwd=tmp_path,
        env={"PATH": os.pathsep.join([str(stubs), os.defpath]), "HOME": str(tmp_path)},
        capture_output=True,
        text=True,
        timeout=30,
    )

    assert (done.returncode, done.stderr) == (0, "")
    assert (tmp_path / "arguments").read_text().splitlines() == COMMAND + arguments
    assert (tmp_path / "variable").read_text() == "seen\n"


def run_help(tmp_path: Path, stdout: int) -> subprocess.CompletedProcess[str]:
    return subprocess.run(
        [sys.executable, "-m", "app.error_records.adapters.cli", "--help"],
        cwd=ROOT,
        env={
            "APOSTROPHE_SECRET_KEY": "cli-secret",
            "APOSTROPHE_ERROR_RECORDS_DIR": str(tmp_path / "records"),
            "HOME": str(tmp_path),
            "COLUMNS": "500",
        },
        stdout=stdout,
        stderr=subprocess.PIPE,
        text=True,
        timeout=60,
    )


def test_the_module_prints_its_help(tmp_path: Path) -> None:
    done = run_help(tmp_path, subprocess.PIPE)

    assert (done.returncode, done.stderr) == (0, "")
    assert done.stdout.startswith("usage: list-errors.sh")
    assert "list recorded errors, grouped by kind and place" in done.stdout


def test_a_closed_pipe_leaves_nothing_to_the_exit_flush(tmp_path: Path) -> None:
    read_end, write_end = os.pipe()
    os.close(read_end)
    try:
        done = run_help(tmp_path, write_end)
    finally:
        os.close(write_end)

    assert (done.returncode, done.stderr) == (0, "")

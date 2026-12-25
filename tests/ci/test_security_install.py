"""`scripts/security/install.sh`, run as a process: its two refusals, neither needing the network."""

from __future__ import annotations

import os
import subprocess
from pathlib import Path

SCRIPT = Path(__file__).resolve().parents[2] / "scripts" / "security" / "install.sh"


def _install(
    cwd: Path, *arguments: str, path_first: Path | None = None
) -> subprocess.CompletedProcess[str]:
    env = dict(os.environ)
    if path_first is not None:
        env["PATH"] = f"{path_first}{os.pathsep}{env['PATH']}"
    return subprocess.run(
        [str(SCRIPT), *arguments],
        cwd=cwd,
        env=env,
        capture_output=True,
        text=True,
        check=False,
        timeout=60,
    )


def test_a_missing_target_directory_is_refused(tmp_path: Path) -> None:
    result = _install(tmp_path)

    assert result.returncode != 0
    assert "install.sh needs one argument: the target directory" in result.stderr
    assert list(tmp_path.iterdir()) == []


def test_another_platform_is_refused_before_anything_is_created(tmp_path: Path) -> None:
    fake = tmp_path / "fake"
    fake.mkdir()
    uname = fake / "uname"
    uname.write_text('#!/bin/sh\ncase "$1" in -s) echo Darwin ;; -m) echo arm64 ;; esac\n')
    uname.chmod(0o755)

    result = _install(tmp_path, "tools", path_first=fake)

    assert result.returncode != 0
    assert "only Linux x86-64 is supported, found Darwin arm64" in result.stderr
    assert not (tmp_path / "tools").exists()

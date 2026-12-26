"""`scripts/security/install.sh`, run as a process, and the tool project it syncs. Nothing here
needs the network."""

from __future__ import annotations

import os
import subprocess
import tomllib
from pathlib import Path
from typing import Any

SCRIPT = Path(__file__).resolve().parents[2] / "scripts" / "security" / "install.sh"
TOOL_PROJECT = SCRIPT.parent / "tools" / "pip-audit"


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


def _fake(directory: Path, name: str, script: str) -> None:
    directory.mkdir(exist_ok=True)
    (directory / name).write_text(f"#!/bin/sh\n{script}\n")
    (directory / name).chmod(0o755)


def test_pip_audit_is_synced_frozen_into_the_target_before_any_download(tmp_path: Path) -> None:
    fake, record = tmp_path / "fake", tmp_path / "record"
    _fake(fake, "uname", 'case "$1" in -s) echo Linux ;; -m) echo x86_64 ;; esac')
    _fake(fake, "uv", f'printf "%s\\n" "$UV_PROJECT_ENVIRONMENT" "$@" > "{record}"\nexit 7')

    result = _install(tmp_path, "tools", path_first=fake)

    # The exit status of the fake `uv`: the script stopped there, so it downloaded nothing.
    assert result.returncode == 7
    environment, *arguments = record.read_text().splitlines()
    assert environment == str(tmp_path / "tools" / "pip-audit")
    assert arguments[:2] == ["sync", "--frozen"]
    assert arguments[2] == "--project" and len(arguments) == 4
    assert (tmp_path / arguments[3]).resolve() == TOOL_PROJECT


def _toml(name: str) -> dict[str, Any]:
    return tomllib.loads((TOOL_PROJECT / name).read_text(encoding="utf-8"))


def test_the_tool_project_pins_one_pip_audit_and_its_lock_agrees() -> None:
    project, lock = _toml("pyproject.toml"), _toml("uv.lock")

    (requirement,) = project["project"]["dependencies"]
    name, _, version = requirement.partition("==")
    assert name == "pip-audit" and version.replace(".", "").isdigit()
    assert "build-system" not in project
    packages = {each["name"]: each for each in lock["package"]}
    assert packages["pip-audit"]["version"] == version
    assert packages[project["project"]["name"]]["metadata"]["requires-dist"] == [
        {"name": name, "specifier": f"=={version}"}
    ]

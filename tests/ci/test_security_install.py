"""`scripts/security/install.sh`, run as a process, with no network: its two refusals, and what it
does when the Semgrep rules cannot be fetched or lack a listed directory."""

from __future__ import annotations

import os
import re
import subprocess
from pathlib import Path

SCRIPT = Path(__file__).resolve().parents[2] / "scripts" / "security" / "install.sh"


def _install(
    cwd: Path, *arguments: str, path_first: Path | None = None, retry_delay: str | None = None
) -> subprocess.CompletedProcess[str]:
    env = dict(os.environ)
    if retry_delay is not None:
        env["CI_FETCH_RETRY_DELAY"] = retry_delay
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


def _fake_tools(root: Path, *, git_exit: int) -> tuple[Path, Path]:
    """A directory with a `git` that exits `git_exit` and a `curl` and a `uv` that fail, so no
    real one can reach the network, and the log where each call of the three is written."""
    fake = root / "fake"
    fake.mkdir()
    log = root / "calls.log"
    for name, status in (("git", git_exit), ("curl", 1), ("uv", 1)):
        tool = fake / name
        tool.write_text(f'#!/bin/sh\necho "{name} $*" >> "{log}"\nexit {status}\n')
        tool.chmod(0o755)
    return fake, log


def _nothing_published(target: Path) -> bool:
    return (
        not (target / "semgrep-rules").exists() and not (target / ".semgrep-rules.partial").exists()
    )


def test_a_rules_fetch_that_keeps_failing_is_retried_then_blamed_on_the_infrastructure(
    tmp_path: Path,
) -> None:
    fake, log = _fake_tools(tmp_path, git_exit=1)

    result = _install(tmp_path, "tools", path_first=fake, retry_delay="0")

    assert result.returncode != 0
    calls = log.read_text().splitlines()
    assert [call.split()[0] for call in calls] == ["git", "git", "git"]
    assert re.search(
        r"^::error title=CI infrastructure::.*Semgrep rules.*\b[0-9a-f]{40}\b",
        result.stderr,
        re.MULTILINE,
    )
    assert _nothing_published(tmp_path / "tools")


def test_a_listed_rules_directory_that_is_missing_fails_the_install(tmp_path: Path) -> None:
    fake, log = _fake_tools(tmp_path, git_exit=0)

    result = _install(tmp_path, "tools", path_first=fake, retry_delay="0")

    assert result.returncode != 0
    calls = log.read_text().splitlines()
    assert sum("fetch" in call.split() for call in calls) == 1
    assert [call.split()[0] for call in calls if not call.startswith("git ")] == []
    assert re.search(r"\b(?:python|javascript|typescript)/(?:[\w.-]+/)*security\b", result.stderr)
    assert "CI infrastructure" not in result.stderr
    assert _nothing_published(tmp_path / "tools")

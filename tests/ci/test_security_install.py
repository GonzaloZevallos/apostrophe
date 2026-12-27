"""`scripts/security/install.sh`, run as a process, and the pip-audit project it syncs, with no
network: its two refusals, the pip-audit sync, and what it does when the Semgrep rules cannot be
fetched or lack a listed directory."""

from __future__ import annotations

import os
import re
import subprocess
import tomllib
from pathlib import Path
from typing import Any

SCRIPT = Path(__file__).resolve().parents[2] / "scripts" / "security" / "install.sh"
TOOL_PROJECT = SCRIPT.parent / "tools" / "pip-audit"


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


def _fake(directory: Path, name: str, script: str) -> None:
    (directory / name).write_text(f"#!/bin/sh\n{script}\n")
    (directory / name).chmod(0o755)


def _listed(name: str) -> list[str]:
    """The entries of the bash array `name` of the script."""
    listed = re.search(rf"^{name}=\(\n(.*?)^\)", SCRIPT.read_text(), re.M | re.S)
    assert listed is not None
    return listed[1].split()


def _fake_checkout(fake: Path, rule_files: list[str]) -> None:
    """A fake Linux x86-64 whose `git` checks out one made-up rule file for each listed directory,
    and `rule_files`."""
    checkout = (
        'while [ "$1" != -C ]; do shift; done\n'
        'if [ "$3" = checkout ]; then\n'
        f"  for each in {' '.join(_listed('RULE_DIRECTORIES'))}; do\n"
        '    mkdir -p "$2/$each" && : > "$2/$each/made-up.yaml"\n'
        "  done\n"
        f"  for each in {' '.join(rule_files)}; do\n"
        '    mkdir -p "$2/${each%/*}" && : > "$2/$each"\n'
        "  done\n"
        "fi"
    )
    _fake(fake, "git", checkout)
    _fake(fake, "uname", 'case "$1" in -s) echo Linux ;; -m) echo x86_64 ;; esac')


def test_a_removed_rule_file_that_is_not_at_the_commit_fails_the_install(tmp_path: Path) -> None:
    fake, log = _fake_tools(tmp_path, git_exit=0)
    stale, *present = _listed("REMOVED_RULE_FILES")
    _fake_checkout(fake, present)

    result = _install(tmp_path, "tools", path_first=fake, retry_delay="0")

    assert result.returncode != 0
    assert stale in result.stderr
    assert "a file listed in REMOVED_RULE_FILES is not among the rules" in result.stderr
    # Neither `uv` nor `curl` was reached.
    assert not log.exists()
    assert _nothing_published(tmp_path / "tools")


def test_the_removed_rule_files_are_not_published(tmp_path: Path) -> None:
    fake, _ = _fake_tools(tmp_path, git_exit=0)
    removed = _listed("REMOVED_RULE_FILES")
    _fake_checkout(fake, removed)
    # Every later step succeeds, so the install reaches the publication of the rules.
    for name in ("uv", "curl", "sha256sum", "tar"):
        _fake(fake, name, "exit 0")

    result = _install(tmp_path, "tools", path_first=fake, retry_delay="0")

    assert result.returncode == 0, result.stderr
    rules = tmp_path / "tools" / "semgrep-rules"
    published = {path.relative_to(rules).as_posix() for path in rules.rglob("*") if path.is_file()}
    assert published == {f"{each}/made-up.yaml" for each in _listed("RULE_DIRECTORIES")}


def test_pip_audit_is_synced_frozen_into_the_target_before_the_gitleaks_download(
    tmp_path: Path,
) -> None:
    fake, log = _fake_tools(tmp_path, git_exit=0)
    record = tmp_path / "record"
    # The rules come before any `uv`, so this `git` checks out every file the script needs.
    _fake_checkout(fake, _listed("REMOVED_RULE_FILES"))
    _fake(fake, "uv", f'printf "%s\\n" "$UV_PROJECT_ENVIRONMENT" "$@" > "{record}"\nexit 7')

    result = _install(tmp_path, "tools", path_first=fake, retry_delay="0")

    # The exit status of the fake `uv`: the script stopped there, and `curl` was never called.
    assert result.returncode == 7
    assert not log.exists()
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

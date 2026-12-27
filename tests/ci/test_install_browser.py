"""`scripts/ci/install-browser.sh`, run as a process with a fake `npx` and a fake `sudo` first on
`PATH`. The fake `sudo` only records its arguments and never runs them, so no real process can be
killed; a test reads the exit code, the output and the recorded calls."""

from __future__ import annotations

import os
import subprocess
from dataclasses import dataclass
from pathlib import Path

import pytest

SCRIPT = Path(__file__).resolve().parents[2] / "scripts" / "ci" / "install-browser.sh"
NPX = "npx --prefix web playwright install --with-deps chromium"


@dataclass(frozen=True)
class Outcome:
    code: int
    output: str
    calls: list[str]


def _install(
    root: Path,
    *,
    npx: str = "exit 0",
    sudo_exit: int = 0,
    limit: str | None = "30s",
    actions: str | None = "true",
) -> Outcome:
    """Runs the script; `npx` is the shell body of the fake, where `$attempt` is its call number."""
    fake = root / "fake"
    fake.mkdir()
    log = root / "calls.log"
    log.touch()
    for name, body in (
        ("npx", f'attempt=$(grep -c "^npx " "{log}")\n{npx}'),
        ("sudo", f"exit {sudo_exit}"),
    ):
        tool = fake / name
        tool.write_text(f'#!/bin/sh\necho "{name} $*" >> "{log}"\n{body}\n')
        tool.chmod(0o755)

    env = {**os.environ, "PATH": f"{fake}{os.pathsep}{os.environ['PATH']}"}
    for name, value in (
        ("GITHUB_ACTIONS", actions),
        ("INSTALL_BROWSER_LIMIT", limit),
        ("INSTALL_BROWSER_PAUSE", "0"),
    ):
        env.pop(name, None)
        if value is not None:
            env[name] = value
    done = subprocess.run(
        [str(SCRIPT)],
        cwd=root,
        env=env,
        capture_output=True,
        text=True,
        check=False,
        timeout=60,
    )
    return Outcome(done.returncode, done.stdout + done.stderr, log.read_text().splitlines())


def test_a_first_time_success_installs_once_and_cleans_nothing(tmp_path: Path) -> None:
    outcome = _install(tmp_path)

    assert outcome.code == 0, outcome.output
    assert outcome.calls == [NPX]
    assert "attempt 1 of 3, limit 30s" in outcome.output


def test_the_default_limit_of_an_attempt_is_180_seconds(tmp_path: Path) -> None:
    outcome = _install(tmp_path, limit=None)

    assert outcome.code == 0, outcome.output
    assert "attempt 1 of 3, limit 180s" in outcome.output


PKILL_APT = "sudo pkill -KILL -x apt-get"
PKILL_DPKG = "sudo pkill -KILL -x dpkg"
CONFIGURE = "sudo timeout --kill-after=5s 30s dpkg --configure -a"
CLEANUP = [PKILL_APT, PKILL_DPKG, CONFIGURE]


def test_a_hung_attempt_is_stopped_cleaned_up_after_and_retried(tmp_path: Path) -> None:
    outcome = _install(tmp_path, npx='if [ "$attempt" -eq 1 ]; then sleep 40; fi', limit="1s")

    assert outcome.code == 0, outcome.output
    assert outcome.calls == [NPX, *CLEANUP, NPX]
    assert "attempt 2 of 3, limit 1s" in outcome.output


def test_an_attempt_that_fails_without_hanging_is_retried_too(tmp_path: Path) -> None:
    outcome = _install(tmp_path, npx='[ "$attempt" -gt 1 ]')

    assert outcome.code == 0, outcome.output
    assert outcome.calls == [NPX, *CLEANUP, NPX]


def test_three_failed_attempts_fail_the_step_and_say_so(tmp_path: Path) -> None:
    outcome = _install(tmp_path, npx="exit 7")

    assert outcome.code == 1, outcome.output
    assert outcome.calls == [NPX, *CLEANUP] * 3
    assert (
        "::error title=CI infrastructure::could not install Chromium after 3 attempts"
        in outcome.output
    )


def test_a_failing_cleanup_is_reported_and_does_not_stop_the_retry(tmp_path: Path) -> None:
    outcome = _install(tmp_path, npx='[ "$attempt" -gt 1 ]', sudo_exit=2)

    assert outcome.code == 0, outcome.output
    assert outcome.calls == [NPX, *CLEANUP, NPX]
    assert "cleanup: could not kill apt-get (exit 2)" in outcome.output
    assert "cleanup: dpkg --configure -a failed (exit 2)" in outcome.output


@pytest.mark.parametrize("actions", [None, "", "false", "1"])
def test_it_refuses_to_run_outside_github_actions(tmp_path: Path, actions: str | None) -> None:
    outcome = _install(tmp_path, actions=actions)

    assert outcome.code != 0
    assert "install-browser.sh runs only in GitHub Actions" in outcome.output
    assert outcome.calls == []

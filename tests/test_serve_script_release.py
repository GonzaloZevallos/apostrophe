"""`scripts/serve.sh` hands the app the commit of the checkout it starts, as
`APOSTROPHE_RELEASE`.

Each case runs a copy of the script inside its own temporary directory, with a stub
`uv` in place of the server and an environment built from scratch: nothing is served,
and the real checkout's `.env` and repository are never read.
"""

from __future__ import annotations

import os
import shutil
import subprocess
from pathlib import Path

import pytest

SERVE_SCRIPT = Path(__file__).resolve().parents[1] / "scripts" / "serve.sh"
BY_HAND = "a" * 40
ELSEWHERE = "b" * 40
UNSET = "unset"
# Stands in for `uv`: prints what the server would have been started with.
STUB_UV = """#!/bin/sh
if [ -n "${APOSTROPHE_RELEASE+x}" ]; then
  echo "set:$APOSTROPHE_RELEASE"
else
  echo unset
fi
"""


def _tool(name: str) -> str:
    found = shutil.which(name)
    assert found is not None, f"{name} is not installed"
    return found


def _stub_directory(tmp_path: Path) -> Path:
    stubs = tmp_path / "stubs"
    stubs.mkdir(exist_ok=True)
    (stubs / "uv").write_text(STUB_UV, encoding="ascii")
    (stubs / "uv").chmod(0o755)
    return stubs


def _env(tmp_path: Path) -> dict[str, str]:
    directories = [str(_stub_directory(tmp_path)), str(Path(_tool("git")).parent), os.defpath]
    return {
        "PATH": os.pathsep.join(directories),
        "HOME": str(tmp_path),
        "GIT_CONFIG_GLOBAL": "/dev/null",
        "GIT_CONFIG_SYSTEM": "/dev/null",
        "GIT_CONFIG_NOSYSTEM": "1",
    }


def _env_without_git(tmp_path: Path) -> dict[str, str]:
    """A `PATH` of one directory: the stub `uv` and the one tool the script needs."""
    stubs = _stub_directory(tmp_path)
    (stubs / "dirname").symlink_to(_tool("dirname"))
    return {"PATH": str(stubs), "HOME": str(tmp_path)}


def _git(tmp_path: Path, directory: Path, *arguments: str) -> str:
    settings = ["-c", "user.name=t", "-c", "user.email=t@example.invalid"]
    settings += ["-c", "commit.gpgsign=false"]
    done = subprocess.run(
        [_tool("git"), *settings, *arguments],
        cwd=directory,
        env=_env(tmp_path),
        capture_output=True,
        text=True,
        check=True,
    )
    return done.stdout.strip()


def _commit(tmp_path: Path, directory: Path, message: str) -> str:
    _git(tmp_path, directory, "commit", "--quiet", "--allow-empty", "-m", message)
    return _git(tmp_path, directory, "rev-parse", "HEAD")


def _repository(tmp_path: Path, directory: Path, message: str) -> str:
    """A repository on branch `main` with one commit, which is returned."""
    directory.mkdir(parents=True, exist_ok=True)
    _git(tmp_path, directory, "init", "--quiet", "--initial-branch=main")
    return _commit(tmp_path, directory, message)


def _serve(root: Path, env: dict[str, str]) -> str:
    """Runs a copy of `serve.sh` as `root`'s own and returns what the stub `uv` saw."""
    (root / "scripts").mkdir(parents=True, exist_ok=True)
    script = shutil.copy(SERVE_SCRIPT, root / "scripts" / "serve.sh")
    done = subprocess.run(
        [_tool("bash"), str(script)],
        cwd=root.parent,
        env=env,
        capture_output=True,
        text=True,
        timeout=30,
    )
    assert (done.returncode, done.stderr) == (0, "")
    return done.stdout.strip()


def test_git_wins_over_a_value_in_dot_env(tmp_path: Path) -> None:
    root = tmp_path / "checkout"
    commit = _repository(tmp_path, root, "the running code")
    (root / ".env").write_text(f"APOSTROPHE_RELEASE={BY_HAND}\n", encoding="ascii")

    assert _serve(root, _env(tmp_path)) == f"set:{commit}"


def test_git_wins_over_a_value_in_the_environment(tmp_path: Path) -> None:
    root = tmp_path / "checkout"
    commit = _repository(tmp_path, root, "the running code")

    assert _serve(root, _env(tmp_path) | {"APOSTROPHE_RELEASE": BY_HAND}) == f"set:{commit}"


def test_a_linked_worktree_gives_its_own_commit(tmp_path: Path) -> None:
    main = tmp_path / "main"
    _repository(tmp_path, main, "the main checkout")
    root = tmp_path / "linked"
    _git(tmp_path, main, "worktree", "add", "--quiet", "-b", "side", str(root))
    commit = _commit(tmp_path, root, "only in the linked worktree")
    assert (root / ".git").is_file()

    assert _serve(root, _env(tmp_path)) == f"set:{commit}"


@pytest.mark.parametrize(
    "dot_git",
    [None, {}, {"HEAD": "not a ref\n"}],
    ids=["no-dot-git", "empty-dot-git", "broken-dot-git"],
)
def test_a_parent_repository_is_never_asked(
    tmp_path: Path, dot_git: dict[str, str] | None
) -> None:
    _repository(tmp_path, tmp_path / "parent", "somebody else's code")
    root = tmp_path / "parent" / "checkout"
    root.mkdir()
    if dot_git is not None:
        (root / ".git").mkdir()
        for name, text in dot_git.items():
            (root / ".git" / name).write_text(text, encoding="ascii")

    assert _serve(root, _env(tmp_path) | {"APOSTROPHE_RELEASE": BY_HAND}) == f"set:{BY_HAND}"


def test_an_inherited_git_dir_does_not_point_at_another_repository(tmp_path: Path) -> None:
    other = tmp_path / "other"
    _repository(tmp_path, other, "another repository")
    root = tmp_path / "checkout"
    commit = _repository(tmp_path, root, "the running code")

    assert _serve(root, _env(tmp_path) | {"GIT_DIR": str(other / ".git")}) == f"set:{commit}"


def test_an_inherited_git_common_dir_does_not_point_at_another_repository(
    tmp_path: Path,
) -> None:
    other = tmp_path / "other"
    _repository(tmp_path, other, "another repository")
    _git(tmp_path, other, "branch", "side")
    main = tmp_path / "main"
    _repository(tmp_path, main, "the main checkout")
    # A linked worktree keeps its branch in the common directory, so an inherited one
    # would answer with the other repository's branch of the same name.
    root = tmp_path / "linked"
    _git(tmp_path, main, "worktree", "add", "--quiet", "-b", "side", str(root))
    commit = _commit(tmp_path, root, "the running code")

    env = _env(tmp_path) | {"GIT_COMMON_DIR": str(other / ".git")}

    assert _serve(root, env) == f"set:{commit}"


def test_an_inherited_git_common_dir_does_not_hide_this_repository(tmp_path: Path) -> None:
    root = tmp_path / "checkout"
    commit = _repository(tmp_path, root, "the running code")
    env = _env(tmp_path) | {"GIT_COMMON_DIR": str(tmp_path / "not-a-repository")}

    assert _serve(root, env) == f"set:{commit}"


def test_a_repository_with_no_commits_leaves_the_value_set_by_hand(tmp_path: Path) -> None:
    root = tmp_path / "checkout"
    root.mkdir()
    _git(tmp_path, root, "init", "--quiet")
    (root / ".env").write_text(f"APOSTROPHE_RELEASE={ELSEWHERE}\n", encoding="ascii")

    assert _serve(root, _env(tmp_path)) == f"set:{ELSEWHERE}"


def test_without_git_the_value_set_by_hand_is_kept(tmp_path: Path) -> None:
    env = _env_without_git(tmp_path) | {"APOSTROPHE_RELEASE": BY_HAND}

    assert _serve(tmp_path / "checkout", env) == f"set:{BY_HAND}"


def test_without_git_and_without_a_value_the_variable_stays_unset(tmp_path: Path) -> None:
    assert _serve(tmp_path / "checkout", _env_without_git(tmp_path)) == UNSET

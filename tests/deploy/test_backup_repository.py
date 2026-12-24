"""`scripts/backup_repository.py` at its own seams: the three operations of
`BackupRepository` against a bare repository under `tmp_path`, and `ssh_command`. No test
uses the network or a real key.
"""

from __future__ import annotations

import os
import shlex
import subprocess
import time
from pathlib import Path

import pytest

from scripts.backup_repository import (
    BackupRepository,
    OperationFailed,
    TooLarge,
    Unreachable,
    ssh_command,
)

ROOT = Path(__file__).resolve().parents[2]
_FAILED = "error: git did not confirm the change to the backups repository"


def _git(repo: Path, *args: str) -> str:
    """The test's own look at a repository, apart from the module under test."""
    return subprocess.run(
        ["git", "--git-dir", str(repo), *args], check=True, capture_output=True, text=True
    ).stdout


@pytest.fixture
def remote(tmp_path: Path) -> Path:
    path = tmp_path / "remote.git"
    subprocess.run(["git", "init", "--bare", "--quiet", str(path)], check=True)
    return path


def _repository(url: Path, timeout: float = 30) -> BackupRepository:
    return BackupRepository(str(url), url.parent / "no key", timeout)


# --- list_heads -------------------------------------------------------------------


def test_an_empty_repository_lists_nothing(remote: Path) -> None:
    assert _repository(remote).list_heads() == ""


def test_a_missing_remote_is_unreachable_and_never_an_empty_listing(tmp_path: Path) -> None:
    repository = _repository(tmp_path / "absent.git")

    with pytest.raises(Unreachable) as raised:
        repository.list_heads()

    _assert_says_only(raised.value, "error: the backups repository could not be listed")


def _assert_says_only(error: Exception, message: str) -> None:
    assert str(error) == message
    assert (error.__cause__, error.__context__) == (None, None)


# --- push -------------------------------------------------------------------------

NAME = "backup-20261001T040000Z-30.db.age"
OTHER = "backup-20261002T040000Z-31.db.age"
CONTENT = b"age-encryption.org/v1\n\x00\xff\r\nsealed"


def _copy(directory: Path, name: str, content: bytes = CONTENT) -> Path:
    directory.mkdir(exist_ok=True)
    path = directory / name
    path.write_bytes(content)
    return path


def test_a_push_adds_one_branch_with_one_parentless_commit_and_one_file(
    remote: Path, tmp_path: Path
) -> None:
    _repository(remote).push(_copy(tmp_path / "copies", NAME))

    assert _git(remote, "for-each-ref", "--format=%(refname)") == f"refs/heads/{NAME}\n"
    assert len(_git(remote, "rev-list", "--parents", NAME).split()) == 1
    assert _git(remote, "ls-tree", "-r", "--name-only", NAME) == f"{NAME}\n"
    stored = subprocess.run(
        ["git", "--git-dir", str(remote), "cat-file", "blob", f"{NAME}:{NAME}"],
        check=True,
        capture_output=True,
    ).stdout
    assert stored == CONTENT


def test_repeating_a_push_later_sends_the_same_commit_and_changes_nothing(
    remote: Path, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    repository = _repository(remote)
    path = _copy(tmp_path / "copies", NAME)
    repository.push(path)
    first = repository.list_heads()

    # A commit's time has a one-second resolution.
    time.sleep(1.1)
    monkeypatch.setenv("GIT_AUTHOR_DATE", "2030-01-01T00:00:00+0000")
    monkeypatch.setenv("GIT_COMMITTER_DATE", "2031-01-01T00:00:00+0000")
    repository.push(path)

    assert repository.list_heads() == first
    assert first.endswith(f"\trefs/heads/{NAME}\n")


def test_a_branch_with_other_content_is_not_overwritten(remote: Path, tmp_path: Path) -> None:
    repository = _repository(remote)
    repository.push(_copy(tmp_path / "first", NAME))
    before = repository.list_heads()

    with pytest.raises(OperationFailed) as raised:
        repository.push(_copy(tmp_path / "second", NAME, b"other content"))

    assert repository.list_heads() == before
    _assert_says_only(raised.value, _FAILED)


def test_a_copy_of_exactly_the_limit_is_pushed(remote: Path, tmp_path: Path) -> None:
    _repository(remote).push(_copy(tmp_path / "copies", NAME, b"1234"), max_bytes=4)

    assert _repository(remote).list_heads() != ""


def test_a_copy_one_byte_over_the_limit_pushes_nothing(remote: Path, tmp_path: Path) -> None:
    with pytest.raises(TooLarge) as raised:
        _repository(remote).push(_copy(tmp_path / "copies", NAME, b"12345"), max_bytes=4)

    assert _repository(remote).list_heads() == ""
    _assert_says_only(raised.value, "error: the copy is larger than the size limit")


def test_the_default_limit_is_ninety_megabytes(remote: Path, tmp_path: Path) -> None:
    path = _copy(tmp_path / "copies", NAME, b"")
    os.truncate(path, 94371840 + 1)  # sparse: nothing is written

    with pytest.raises(TooLarge):
        _repository(remote).push(path)


def test_a_missing_file_is_a_failed_operation(remote: Path, tmp_path: Path) -> None:
    with pytest.raises(OperationFailed) as raised:
        _repository(remote).push(tmp_path / NAME)

    _assert_says_only(raised.value, _FAILED)


def test_a_push_to_a_missing_remote_fails_without_naming_it(tmp_path: Path) -> None:
    repository = _repository(tmp_path / "absent.git")

    with pytest.raises(OperationFailed) as raised:
        repository.push(_copy(tmp_path / "copies", NAME))

    _assert_says_only(raised.value, _FAILED)
    assert str(tmp_path) not in repr(repository)


# --- delete -----------------------------------------------------------------------

THIRD = "backup-20261003T040000Z-32.db.age"


def _with_copies(remote: Path, directory: Path, *names: str) -> BackupRepository:
    repository = _repository(remote)
    for name in names:
        repository.push(_copy(directory, name, name.encode()))
    return repository


def _heads(remote: Path) -> list[str]:
    return _git(remote, "for-each-ref", "--format=%(refname:short)").split()


def test_delete_removes_exactly_the_named_branches(remote: Path, tmp_path: Path) -> None:
    repository = _with_copies(remote, tmp_path / "copies", NAME, OTHER, THIRD)

    repository.delete([NAME, THIRD, NAME])

    assert _heads(remote) == [OTHER]


def test_deleting_a_missing_branch_deletes_nothing(remote: Path, tmp_path: Path) -> None:
    repository = _with_copies(remote, tmp_path / "copies", NAME)

    with pytest.raises(OperationFailed) as raised:
        repository.delete([NAME, OTHER])

    assert _heads(remote) == [NAME]
    _assert_says_only(raised.value, _FAILED)


def test_a_branch_the_remote_refuses_to_delete_keeps_the_others(
    remote: Path, tmp_path: Path
) -> None:
    repository = _with_copies(remote, tmp_path / "copies", NAME, OTHER)
    hook = remote / "hooks" / "update"
    hook.parent.mkdir(exist_ok=True)
    hook.write_text(f'#!/bin/sh\\n[ "$1" != "refs/heads/{OTHER}" ]\\n')
    hook.chmod(0o755)

    with pytest.raises(OperationFailed):
        repository.delete([NAME, OTHER])

    assert _heads(remote) == [NAME, OTHER]


@pytest.mark.parametrize("name", ["", f"refs/heads/{OTHER}"])
def test_a_name_git_would_not_refuse_is_refused_before_anything_is_deleted(
    remote: Path, tmp_path: Path, name: str
) -> None:
    repository = _with_copies(remote, tmp_path / "copies", NAME)

    with pytest.raises(OperationFailed) as raised:
        repository.delete([NAME, name])

    assert _heads(remote) == [NAME]
    _assert_says_only(raised.value, _FAILED)


# --- ssh_command ------------------------------------------------------------------


def test_the_ssh_command_pins_the_key_and_the_known_hosts(tmp_path: Path) -> None:
    identity = tmp_path / "a dir" / "deploy identity"

    assert shlex.split(ssh_command(identity)) == [
        "ssh",
        "-F",
        "/dev/null",
        "-i",
        str(identity),
        "-o",
        "BatchMode=yes",
        "-o",
        "ConnectTimeout=10",
        "-o",
        "IdentitiesOnly=yes",
        "-o",
        "StrictHostKeyChecking=yes",
        "-o",
        # The inner quotes keep one path: ssh splits this value on spaces again.
        f'UserKnownHostsFile="{ROOT / "deploy" / "github_known_hosts"}"',
        "-o",
        "GlobalKnownHostsFile=/dev/null",
    ]


def test_the_ssh_command_makes_a_relative_path_absolute() -> None:
    assert shlex.split(ssh_command(Path("identity")))[4] == str(Path.cwd() / "identity")

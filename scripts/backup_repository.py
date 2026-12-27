"""Talks to the private repository that holds the daily backup copies, where every copy
is its own branch.

Callers never see the temporary repository git works in, git's environment or its output.
The module installs no signal handlers: a caller that wants the cleanup to run on SIGTERM
or SIGHUP turns them into exceptions. The timeout applies to each git call, and one
operation makes several.

Standard library only: no import from `app`.
"""

from __future__ import annotations

import contextlib
import os
import shlex
import signal
import subprocess
import tempfile
from collections.abc import Collection, Iterator
from dataclasses import dataclass, field
from pathlib import Path

REMOTE_URL = "git@github.com:GonzaloZevallos/apostrophe-backups.git"

_KNOWN_HOSTS = Path(__file__).resolve().parent.parent / "deploy" / "github_known_hosts"
_MAX_BYTES = 94371840  # 90 MB
# Fixed, so that a commit depends only on the file's name and bytes.
_IDENTITY = {
    f"GIT_{role}_{key}": value
    for role in ("AUTHOR", "COMMITTER")
    for key, value in (
        ("NAME", "backup"),
        ("EMAIL", "backup@localhost"),
        ("DATE", "2000-01-01T00:00:00+0000"),
    )
}
# What a failed git call, or the work around it, can raise.
_FAILURES = (OSError, ValueError, subprocess.SubprocessError)


class Unreachable(Exception):
    """A listing did not complete."""

    def __init__(self) -> None:
        super().__init__("error: the backups repository could not be listed")


def ssh_command(key_path: Path) -> str:
    """The `GIT_SSH_COMMAND` that offers only this key and trusts only the pinned host
    keys, whatever the user's and the system's ssh configuration say."""
    arguments = ["ssh", "-F", "/dev/null", "-i", str(key_path.absolute())]
    for option in (
        "BatchMode=yes",
        "ConnectTimeout=10",
        "IdentitiesOnly=yes",
        "StrictHostKeyChecking=yes",
        # ssh splits this value on spaces after the shell has: the inner quotes stay.
        f'UserKnownHostsFile="{_KNOWN_HOSTS}"',
        "GlobalKnownHostsFile=/dev/null",
    ):
        arguments += ["-o", option]
    return shlex.join(arguments)


class TooLarge(Exception):
    """A copy is over the size limit, and nothing was sent."""

    def __init__(self) -> None:
        super().__init__("error: the copy is larger than the size limit")


class OperationFailed(Exception):
    """git did not confirm a push or a deletion."""

    def __init__(self) -> None:
        super().__init__("error: git did not confirm the change to the backups repository")


@dataclass(frozen=True)
class BackupRepository:
    url: str = field(repr=False)
    key_path: Path = field(repr=False)
    timeout: float = field(repr=False)  # seconds, for each git call

    def list_heads(self) -> str:
        """The text of `git ls-remote --heads`, `""` for an empty repository."""
        try:
            with self._workspace() as workspace:
                listing = self._git(
                    workspace, "ls-remote", "--heads", "--", self.url, capture=True
                )
            return listing.decode("utf-8", errors="replace")
        except _FAILURES:
            pass
        # Raised outside the `except`, so no git error stays chained to it.
        raise Unreachable

    def push(self, path: Path, max_bytes: int = _MAX_BYTES) -> None:
        """Pushes the file as a branch of its own name: one commit with no parent, holding
        only that file, never forced. The same name and bytes always make the same commit,
        so repeating a push is safe."""
        try:
            path = path.absolute()  # symlinks unresolved: the branch is the name given
            if path.stat().st_size > max_bytes:
                raise TooLarge
            with self._workspace() as workspace:
                blob = self._object(
                    workspace, "hash-object", "-w", "--no-filters", "--", str(path)
                )
                entry = b"100644 blob " + blob.encode() + b"\t" + os.fsencode(path.name) + b"\0"
                tree = self._object(workspace, "mktree", "-z", data=entry)
                commit = self._object(workspace, "commit-tree", "-m", path.name, tree)
                refspec = f"{commit}:refs/heads/{path.name}"
                self._git(workspace, "push", "--", self.url, refspec)
            return
        except _FAILURES:
            pass
        raise OperationFailed

    def delete(self, names: Collection[str]) -> None:
        """Deletes exactly these branches, all or none. An empty set runs nothing."""
        unique = sorted(set(names))
        if not unique:
            return
        # git reads an empty name as the refspec `:`, and only warns about a missing
        # `refs/...` one while it deletes the others.
        if all(name and not name.startswith("refs/") for name in unique):
            try:
                with self._workspace() as workspace:
                    self._git(
                        workspace, "push", "--atomic", "--delete", "--", self.url, *unique
                    )
                return
            except _FAILURES:
                pass
        raise OperationFailed

    @contextlib.contextmanager
    def _workspace(self) -> Iterator[Path]:
        """An empty bare repository in a 0700 directory, removed on the way out."""
        with tempfile.TemporaryDirectory() as directory:
            workspace = Path(directory)
            self._git(workspace, "init", "--bare", "--quiet", "--template=")
            yield workspace

    def _object(self, workspace: Path, *args: str, data: bytes | None = None) -> str:
        """Runs a git command that writes one object, and returns its id."""
        return self._git(workspace, *args, data=data, capture=True).decode("ascii").strip()

    def _git(
        self, workspace: Path, *args: str, data: bytes | None = None, capture: bool = False
    ) -> bytes:
        """The one way git is run: its stdout when `capture`, else `b""`, or one of
        `_FAILURES`."""
        environment = {
            "PATH": os.environ.get("PATH", os.defpath),
            "GIT_DIR": str(workspace),
            "GIT_CONFIG_GLOBAL": os.devnull,
            "GIT_CONFIG_NOSYSTEM": "1",
            "GIT_ATTR_NOSYSTEM": "1",
            "GIT_TERMINAL_PROMPT": "0",
            "GIT_DEFAULT_HASH": "sha1",
            "GIT_SSH_COMMAND": ssh_command(self.key_path),
            **_IDENTITY,
        }
        # Its own process group, so that the `ssh` it starts can be killed with it.
        with subprocess.Popen(
            ["git", *args],
            cwd=workspace,
            env=environment,
            stdin=subprocess.DEVNULL if data is None else subprocess.PIPE,
            stdout=subprocess.PIPE if capture else subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
            start_new_session=True,
        ) as process:
            try:
                output, _ = process.communicate(data, timeout=self.timeout)
            except BaseException:
                with contextlib.suppress(ProcessLookupError):
                    os.killpg(process.pid, signal.SIGKILL)
                process.wait()
                raise
        if process.returncode != 0:
            raise subprocess.CalledProcessError(process.returncode, "git")
        return output if capture else b""

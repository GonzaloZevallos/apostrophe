"""Reads the text of `git log --merges --remerge-diff --unified=0` into the lines that the merges
added: what a committed merge holds that git's automatic merge of its parents does not.

The text is read strictly. A line that is not recognised raises: a merge read in part must never
pass for a merge with nothing in it. No message quotes the text, which can hold a secret."""

from __future__ import annotations

import re
from dataclasses import dataclass, field

from scripts.security.process import ToolFailureError

# What the log command passes to `--format`, so that each merge's text starts with its id.
FORMAT = "merge %H"

_MERGE = re.compile(r"merge ([0-9a-f]{40})")
_HUNK = re.compile(r"@@ -\d+(?:,(\d+))? \+(\d+)(?:,(\d+))? @@.*", re.DOTALL)
# The other header lines git writes between `diff --git` and the first hunk of a file.
_HEADERS = (
    "--- ",
    "index ",
    "old mode ",
    "new mode ",
    "deleted file mode ",
    "new file mode ",
    "similarity index ",
    "dissimilarity index ",
    "rename from ",
    "rename to ",
    "copy from ",
    "copy to ",
    # A conflict or a warning of the automatic merge, such as `remerge CONFLICT (content): ...`.
    "remerge ",
    "\\ ",
)


@dataclass(frozen=True)
class AddedLine:
    commit: str
    path: str
    # In the file as the merge committed it.
    line: int
    text: str = field(repr=False)


def _failure(problem: str) -> ToolFailureError:
    return ToolFailureError("git", f"the merge log {problem}")


def _path(header: str) -> str | None:
    """The path a `+++ ` line names, or None for a file the merge does not have."""
    name = header.removeprefix("+++ ")
    if name == "/dev/null":
        return None
    if name.startswith('"'):
        raise _failure("names a path git quotes")
    # Git ends a name that holds a space with a tab.
    name = name.removesuffix("\t")
    if not name.startswith("b/"):
        raise _failure("holds text the scan does not recognise")
    path = name.removeprefix("b/")
    # The runner replaces what is not UTF-8, so the name would not be the file's.
    if "\ufffd" in path:
        raise _failure("names a path that is not UTF-8")
    if any(part in ("", ".", "..") for part in path.split("/")):
        raise _failure("names a path that cannot be a file of the repository")
    return path


def added_lines(log: str) -> tuple[AddedLine, ...]:
    """Every line added in `log`, in its order."""
    added: list[AddedLine] = []
    commit: str | None = None
    path: str | None = None
    # What the current hunk still holds, by the counts of its `@@` line, and its next line number.
    old = new = number = 0
    # Not `splitlines`, which would also split a content line at a form feed or a lone return.
    for line in log.split("\n"):
        if old or new:
            if line.startswith("+") and new and commit is not None and path is not None:
                added.append(AddedLine(commit, path, number, line[1:]))
                number, new = number + 1, new - 1
            elif line.startswith("-") and old:
                old -= 1
            elif line.startswith(" ") and old and new:
                number, old, new = number + 1, old - 1, new - 1
            elif not line.startswith("\\ "):
                raise _failure("holds a hunk that does not match its counts")
            continue
        if not line:
            continue
        if merge := _MERGE.fullmatch(line):
            commit, path = merge[1], None
        elif commit is None:
            raise _failure("holds text the scan does not recognise")
        elif line.startswith("diff --git "):
            path = None
        elif line.startswith("+++ "):
            path = _path(line)
        elif hunk := _HUNK.fullmatch(line):
            old, number = int(hunk[1] or 1), int(hunk[2])
            new = int(hunk[3] or 1)
            if new and path is None:
                raise _failure("holds added lines of no file")
        elif not line.startswith(_HEADERS):
            raise _failure("holds text the scan does not recognise")
    if old or new:
        raise _failure("ends inside a hunk")
    return tuple(added)

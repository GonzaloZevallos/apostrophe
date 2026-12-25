"""The only way to excuse a security finding is an entry in `security-exceptions.toml`
(CODING_STANDARDS.md section 8): no tracked file suppresses one in the scanner's own way.

The marker words are built at run time, so that no scanner reads them here as real."""

from __future__ import annotations

import os
import re
import subprocess
from collections.abc import Mapping
from pathlib import Path

import pytest

REPO_ROOT = Path(__file__).resolve().parents[2]
_SHORT = "no" + "sem"
_SEMGREP = _SHORT + "grep"
_GITLEAKS = "gitleaks" + ":allow"


_IGNORE_FILES = (".gitleaksignore", ".semgrepignore", ".gitleaks.toml")
_SCANNED_FOLDERS = ("app/", "scripts/", "deploy/", "web/src/", "web/scripts/")
# The first marker as a whole word, short form included; the second anywhere.
_MARKERS = re.compile(rf"\b{_SHORT}(?:grep)?\b|{re.escape(_GITLEAKS)}".encode(), re.IGNORECASE)


def find_native_ignores(root: Path) -> list[str]:
    """Each tracked file of the repository at `root` that suppresses a finding natively."""
    listed = subprocess.run(
        ["git", "ls-files", "-z"], cwd=root, capture_output=True, check=True
    ).stdout
    found = []
    for name in (os.fsdecode(raw) for raw in listed.split(b"\0") if raw):
        if name.rsplit("/", 1)[-1] in _IGNORE_FILES:
            found.append(f"{name}: native ignore file")
        # Compared as strings: `tests/test_ci_changes.py` reads paths built in tests.
        elif name.startswith(_SCANNED_FOLDERS):
            path = root / name
            # A file deleted and not yet staged is still listed.
            if path.is_file() and _MARKERS.search(path.read_bytes()):
                found.append(f"{name}: inline suppression")
    return found


def _tracked(root: Path, files: Mapping[str, bytes]) -> Path:
    """A repository under `root` that tracks `files`."""
    subprocess.run(["git", "init", "-q"], cwd=root, check=True)
    for name, content in files.items():
        (root / name).parent.mkdir(parents=True, exist_ok=True)
        (root / name).write_bytes(content)
    subprocess.run(["git", "add", "-f", "--", *files], cwd=root, check=True)
    return root


@pytest.mark.parametrize(
    "name",
    [
        ".gitleaksignore",
        ".semgrepignore",
        ".gitleaks.toml",
        "deep/er/.gitleaksignore",
        "docs/.semgrepignore",
        "app/.gitleaks.toml",
    ],
)
def test_a_native_ignore_file_is_refused_at_any_depth(tmp_path: Path, name: str) -> None:
    root = _tracked(tmp_path, {name: b"", "app/fine.py": b"x = 1\n"})

    assert find_native_ignores(root) == [f"{name}: native ignore file"]


@pytest.mark.parametrize("folder", ["app", "scripts", "deploy", "web/src", "web/scripts"])
def test_a_marker_is_refused_under_each_scanned_folder(tmp_path: Path, folder: str) -> None:
    name = f"{folder}/bad.txt"
    root = _tracked(tmp_path, {name: f"run()  # {_SEMGREP}\n".encode()})

    assert find_native_ignores(root) == [f"{name}: inline suppression"]


@pytest.mark.parametrize(
    "line",
    [
        f"# {_SHORT}",
        f"// {_SHORT}: some-rule",
        f"# {_SEMGREP.upper()}:some-rule",
        f"# {_GITLEAKS}",
        f"x{_GITLEAKS.title()}ed",
    ],
)
def test_every_form_of_both_markers_is_refused(tmp_path: Path, line: str) -> None:
    root = _tracked(tmp_path, {"app/bad.py": line.encode()})

    assert find_native_ignores(root) == ["app/bad.py: inline suppression"]


def test_a_file_that_does_not_decode_is_still_searched(tmp_path: Path) -> None:
    root = _tracked(tmp_path, {"app/blob.bin": b"\xff\xfe " + _SEMGREP.encode()})

    assert find_native_ignores(root) == ["app/blob.bin: inline suppression"]


def test_ordinary_words_and_files_outside_the_scanned_folders_pass(tmp_path: Path) -> None:
    marker = f"# {_SEMGREP} {_GITLEAKS}".encode()
    root = _tracked(
        tmp_path,
        {
            "web/src/copy.ts": b"const noSeMuestra = 'x'\n",
            "docs/note.md": marker,
            "web/e2e/a.ts": marker,
            "application.py": marker,
        },
    )

    assert find_native_ignores(root) == []


def test_no_tracked_file_suppresses_a_finding() -> None:
    assert find_native_ignores(REPO_ROOT) == []

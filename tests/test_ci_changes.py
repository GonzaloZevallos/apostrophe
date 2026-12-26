"""`scripts/ci_changes.py` (GH-448, ADR-0064): the selection of suites from the changed paths, the
reader map, the diff command and the thin `main`, over a `tmp_path` tree and the real repository."""

from __future__ import annotations

import json
import os
import re
import subprocess
from collections.abc import Sequence
from pathlib import Path

import pytest

from scripts.affected import REPO_ROOT, CommandResult, Runner, run_command
from scripts.ci_areas import ALWAYS_DIRS, areas
from scripts.ci_changes import (
    DESIGN_LABEL_CHECK,
    MOBILE_PAIR,
    SELECTOR_INPUTS,
    Selection,
    base_argv,
    diff_argv,
    is_safe_path,
    main,
    paths_from_git,
    pytest_readers,
    render,
    select,
    unanchored_reads,
)

ROOT_LINE = "ROOT = Path(__file__).resolve().parents[1]\n"
ROOT_FROM_AREA = "ROOT = Path(__file__).resolve().parents[2]\n"
FALLBACK = ["uv.lock", "web/src/test-setup.ts", "scripts/ci_changes.py"]
MOBILE = sorted(MOBILE_PAIR)


def write(root: Path, relative: str, text: str = "") -> None:
    path = root / relative
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text, encoding="utf-8")


def make_tree(root: Path) -> Path:
    """Three areas (`sales` imports `catalog`), always tests, a helper, a screen map, two guards
    and a pytest of `pinned_catalog` that reads one screen data file."""
    stack = "affected_fallback:\n" + "".join(f"  - {glob}\n" for glob in FALLBACK)
    write(root, ".agentic/stack.yaml", "name: x\n" + stack + "design:\n  entry: a\n")
    for area in ("catalog", "sales", "pinned_catalog"):
        write(root, f"app/{area}/__init__.py")
    write(root, "app/catalog/data.py")
    write(root, "app/sales/service.py", "from app.catalog import data\n")
    write(root, "app/pinned_catalog/service.py")
    write(root, "app/main.py")
    for area in ("catalog", "sales", "pinned_catalog"):
        write(root, f"tests/{area}/test_{area}.py", "def test_one() -> None: ...\n")
    write(
        root,
        "tests/pinned_catalog/test_cases.py",
        "from pathlib import Path\n"
        + ROOT_FROM_AREA
        + "CASES = ROOT / 'web' / 'src' / 'screens' / 'cases.json'\n"
        + "def test_cases() -> None:\n    CASES.read_text()\n",
    )
    write(root, "tests/architecture/test_arch.py", "def test_arch() -> None: ...\n")
    write(root, "tests/test_top.py", "def test_top() -> None: ...\n")
    write(root, "tests/helper.py", "VALUE = 1\n")
    write(root, "web/src/screens/Foo.tsx")
    write(root, "web/src/screens/Foo.test.tsx")
    write(root, "web/src/screens/cases.json", "{}")
    write(root, "web/src/screens/notes.ts")
    write(root, "web/src/screens/clientes/Clientes.tsx")
    write(root, "web/src/screens/Unmapped.tsx")
    write(root, "web/src/App.tsx")
    write(root, "web/src/components/Icono.tsx")
    write(root, "web/src/guard.test.ts", "readFileSync('x')\n")
    write(root, "web/src/plain.test.ts", "expect(1)\n")
    write(root, "web/src/test-setup.ts")
    for spec in ("foo", "other", "mobile"):
        write(root, f"web/e2e/{spec}.spec.ts")
    write(root, "web/e2e/mobile.setup.ts")
    write(root, "web/e2e/helpers/seed.ts")
    screens = {"Foo": ["web/e2e/foo.spec.ts"], "clientes": [], "Unmapped2": []}
    write(root, "scripts/e2e_screen_specs.json", json.dumps(screens))
    return root


def selected(paths: Sequence[str] | None, root: Path) -> Selection:
    return select(paths, root)


def shards(selection: Selection) -> list[str]:
    return [entry["shard"] for entry in selection.pytest_matrix]


def dirs(selection: Selection) -> set[str]:
    found: set[str] = set()
    for entry in selection.pytest_matrix:
        if entry["shard"] != "always":
            found.update(p.removeprefix("tests/") for p in entry["paths"].split())
    return found


def everything(selection: Selection) -> bool:
    return (
        selection.pytest
        and selection.vitest
        and selection.e2e
        and selection.vitest_all
        and dirs(selection) == {"catalog", "sales", "pinned_catalog"}
        and sorted(selection.e2e_specs)
        == [
            "web/e2e/foo.spec.ts",
            "web/e2e/mobile.setup.ts",
            "web/e2e/mobile.spec.ts",
            "web/e2e/other.spec.ts",
        ]
    )


# --- the named acceptance rows ------------------------------------------------------------------


def test_one_screen_selects_vitest_and_its_specs_not_pytest(tmp_path: Path) -> None:
    root = make_tree(tmp_path)

    result = selected(["web/src/screens/Foo.tsx"], root)

    assert result.vitest and result.vitest_changed
    assert not result.pytest
    assert result.pytest_matrix == []
    assert result.e2e_specs == ["web/e2e/foo.spec.ts", *MOBILE]
    assert result.e2e_shards == 2
    assert result.vitest_files == ["src/guard.test.ts"]


def test_a_screen_data_file_read_by_a_pytest_selects_that_area(tmp_path: Path) -> None:
    root = make_tree(tmp_path)

    result = selected(["web/src/screens/cases.json"], root)

    assert shards(result) == ["always", "areas-1"]
    assert dirs(result) == {"pinned_catalog"}


def test_one_area_selects_its_closure_and_no_e2e(tmp_path: Path) -> None:
    root = make_tree(tmp_path)

    result = selected(["app/catalog/data.py"], root)

    assert dirs(result) == {"catalog", "sales"}
    assert not result.e2e and result.e2e_specs == [] and result.e2e_shards == 0
    assert not result.vitest


def test_a_fallback_path_selects_everything(tmp_path: Path) -> None:
    root = make_tree(tmp_path)

    assert everything(selected(["uv.lock"], root))
    assert everything(selected(["scripts/ci_changes.py", "web/src/App.tsx"], root))


def test_a_push_to_master_selects_everything(tmp_path: Path) -> None:
    root = make_tree(tmp_path)
    runner = FakeRunner(CommandResult(0, "web/src/App.tsx\n"))

    assert main(["push", MASTER_REF], runner, root=root) == 0

    assert runner.commands == []
    assert everything(selected(None, root))


# --- path cases ---------------------------------------------------------------------------------


@pytest.mark.parametrize(
    "path",
    ["foo/bar.xyz", "web/src/test-setup.ts", ".agentic/stack.yaml", "web/e2e/mobile.setup.ts"],
)
def test_a_path_that_matches_no_rule_or_is_a_selector_input_selects_everything(
    tmp_path: Path, path: str
) -> None:
    assert everything(selected([path], make_tree(tmp_path)))


def test_everything_is_selected_when_one_path_of_many_matches_no_rule(tmp_path: Path) -> None:
    root = make_tree(tmp_path)

    assert everything(selected(["docs/adr/x.md", "foo/bar.xyz"], root))


def test_a_stack_file_without_fallback_globs_selects_everything(tmp_path: Path) -> None:
    root = make_tree(tmp_path)
    write(root, ".agentic/stack.yaml", "name: x\n")

    assert everything(selected(["docs/adr/x.md"], root))


@pytest.mark.parametrize("path", ["docs/product/design-system/x.md", "scripts/design/screens.json"])
def test_a_design_path_gives_the_always_shard_and_the_mobile_pair(
    tmp_path: Path, path: str
) -> None:
    result = selected([path], make_tree(tmp_path))

    assert shards(result) == ["always"]
    assert result.e2e_specs == MOBILE
    assert result.e2e_shards == 1


@pytest.mark.parametrize("path", ["scripts/design/screens.json", "scripts/design/comparisons.mjs"])
def test_a_design_script_path_selects_the_screen_images_label_check_in_vitest(
    tmp_path: Path, path: str
) -> None:
    root = make_tree(tmp_path)
    for name in DESIGN_LABEL_CHECK:
        write(root, f"web/{name}")

    result = selected([path], root)

    assert result.vitest
    assert not result.vitest_changed
    assert set(DESIGN_LABEL_CHECK) <= set(result.vitest_files)


def test_a_design_script_path_drops_a_label_check_file_that_does_not_exist(
    tmp_path: Path,
) -> None:
    root = make_tree(tmp_path)

    result = selected(["scripts/design/screens.json"], root)

    assert not set(DESIGN_LABEL_CHECK) & set(result.vitest_files)


def test_every_file_the_design_label_check_names_exists_under_web() -> None:
    missing = [name for name in DESIGN_LABEL_CHECK if not (REPO_ROOT / "web" / name).is_file()]

    assert missing == [], f"the design label check names files that do not exist: {missing}"


@pytest.mark.parametrize(
    ("path", "guards"),
    [
        ("docs/adr/x.md", True),
        ("README.md", True),
        (".agentic/tasks/GH-1.md", True),
        ("deploy/x", False),
        ("scripts/docs/x.py", False),
        ("alembic.ini", False),
        ("render.yaml", False),
        ("scripts/other.py", False),
    ],
)
def test_a_docs_or_scripts_path_selects_the_always_shard_only(
    tmp_path: Path, path: str, guards: bool
) -> None:
    result = selected([path], make_tree(tmp_path))

    assert shards(result) == ["always"]
    assert result.e2e_specs == [] and not result.e2e
    assert result.vitest_files == (["src/guard.test.ts"] if guards else [])
    assert result.vitest is guards


def test_the_selected_guards_include_one_under_web_scripts(tmp_path: Path) -> None:
    root = make_tree(tmp_path)
    write(root, "web/scripts/i18n/limits.test.ts", "readFileSync('x')\n")

    result = selected(["README.md"], root)

    assert result.vitest_files == ["scripts/i18n/limits.test.ts", "src/guard.test.ts"]


def test_a_json_under_an_area_selects_the_closure_of_that_area(tmp_path: Path) -> None:
    root = make_tree(tmp_path)
    write(root, "app/catalog/seed.json", "{}")

    result = selected(["app/catalog/seed.json"], root)

    assert dirs(result) == {"catalog", "sales"}


def test_a_path_under_app_outside_any_area_selects_every_area_and_no_e2e(tmp_path: Path) -> None:
    result = selected(["app/main.py"], make_tree(tmp_path))

    assert dirs(result) == {"catalog", "sales", "pinned_catalog"}
    assert not result.e2e and not result.vitest


def test_a_test_directory_of_an_area_selects_that_area_only(tmp_path: Path) -> None:
    result = selected(["tests/catalog/test_catalog.py"], make_tree(tmp_path))

    assert dirs(result) == {"catalog"}


def test_an_always_test_selects_only_the_always_shard(tmp_path: Path) -> None:
    root = make_tree(tmp_path)

    assert shards(selected(["tests/architecture/test_arch.py"], root)) == ["always"]
    assert shards(selected(["tests/test_top.py"], root)) == ["always"]


def test_a_top_level_test_helper_selects_every_area(tmp_path: Path) -> None:
    result = selected(["tests/helper.py"], make_tree(tmp_path))

    assert dirs(result) == {"catalog", "sales", "pinned_catalog"}


def test_a_vitest_test_alone_selects_only_itself(tmp_path: Path) -> None:
    result = selected(["web/src/screens/Foo.test.tsx"], make_tree(tmp_path))

    assert result.vitest_files == ["src/screens/Foo.test.tsx"]
    assert result.vitest and not result.vitest_changed
    assert not result.e2e and not result.pytest


def test_a_screen_helper_or_an_unmapped_screen_selects_all_e2e(tmp_path: Path) -> None:
    root = make_tree(tmp_path)

    for path in ("web/src/screens/notes.ts", "web/src/screens/Unmapped.tsx"):
        assert len(selected([path], root).e2e_specs) == 4


def test_a_screen_with_no_spec_still_selects_the_mobile_pair(tmp_path: Path) -> None:
    result = selected(["web/src/screens/clientes/Clientes.tsx"], make_tree(tmp_path))

    assert result.e2e_specs == MOBILE


def test_any_other_web_src_path_selects_all_e2e_and_vitest_but_no_pytest(tmp_path: Path) -> None:
    result = selected(["web/src/App.tsx"], make_tree(tmp_path))

    assert len(result.e2e_specs) == 4 and result.e2e_shards == 3
    assert result.vitest and result.vitest_changed and not result.pytest


def test_an_e2e_spec_selects_itself_and_a_helper_selects_all_e2e(tmp_path: Path) -> None:
    root = make_tree(tmp_path)

    assert selected(["web/e2e/other.spec.ts"], root).e2e_specs == ["web/e2e/other.spec.ts"]
    assert len(selected(["web/e2e/helpers/seed.ts"], root).e2e_specs) == 4
    assert not selected(["web/e2e/other.spec.ts"], root).vitest


def test_a_public_asset_selects_all_vitest_and_all_e2e(tmp_path: Path) -> None:
    root = make_tree(tmp_path)
    write(root, "web/public/icon.svg")

    result = selected(["web/public/icon.svg"], root)

    assert result.vitest_all and result.vitest and len(result.e2e_specs) == 4


def test_a_screen_asset_with_no_reader_selects_no_pytest_and_a_removed_spec_nothing(
    tmp_path: Path,
) -> None:
    root = make_tree(tmp_path)

    assert not selected(["web/src/components/Icono.tsx"], root).pytest
    assert not selected(["web/e2e/gone.spec.ts"], root).e2e


def test_no_shard_is_ever_empty(tmp_path: Path) -> None:
    root = make_tree(tmp_path)

    for paths in (["docs/adr/x.md"], ["app/catalog/data.py"], ["web/src/App.tsx"], None):
        result = selected(paths, root)
        assert all(entry["paths"].strip() for entry in result.pytest_matrix)
        assert result.e2e_shards == min(4, sum(s.endswith(".spec.ts") for s in result.e2e_specs))


# --- the diff and git ---------------------------------------------------------------------------


PR_REF = "refs/pull/1/merge"
MASTER_REF = "refs/heads/master"
AGENTIC_REF = "refs/heads/agentic-ci/GH-1"
SHA = "a1b2c3d4" * 5
DIFF_FLAGS = ["git", "diff", "--name-only", "--no-renames"]


def test_the_merge_base_is_asked_only_for_a_push_to_an_agentic_ci_branch() -> None:
    assert base_argv("push", AGENTIC_REF) == ["git", "merge-base", "origin/master", "HEAD"]
    for event, ref in (
        ("pull_request", PR_REF),
        ("pull_request", AGENTIC_REF),
        ("push", MASTER_REF),
        ("push", "refs/heads/agentic-ci-x"),
        ("push", "refs/tags/agentic-ci/x"),
        ("push", "refs/heads/agentic-ci"),
        ("push", ""),
        ("workflow_dispatch", AGENTIC_REF),
        ("", ""),
    ):
        assert base_argv(event, ref) is None


def test_the_diff_starts_at_head_parent_for_a_pull_request_and_at_the_base_for_agentic_ci() -> None:
    assert diff_argv("pull_request", PR_REF, "") == [*DIFF_FLAGS, "HEAD^1", "HEAD"]
    assert diff_argv("push", AGENTIC_REF, SHA) == [*DIFF_FLAGS, SHA, "HEAD"]
    for event, ref, base in (
        ("push", AGENTIC_REF, ""),
        ("push", MASTER_REF, SHA),
        ("push", "refs/heads/agentic-ci-x", SHA),
        ("push", "refs/tags/agentic-ci/x", SHA),
        ("push", "", SHA),
        ("workflow_dispatch", AGENTIC_REF, SHA),
        ("merge_group", PR_REF, SHA),
        ("", "", ""),
    ):
        assert diff_argv(event, ref, base) is None


def test_a_git_failure_or_an_empty_diff_selects_everything(tmp_path: Path) -> None:
    root = make_tree(tmp_path)

    assert paths_from_git(128, "app/main.py\n") is None
    assert paths_from_git(0, "") is None
    assert paths_from_git(0, "\n") is None
    assert paths_from_git(0, "b.py\na.py\na.py\n") == ["a.py", "b.py"]
    assert everything(selected(paths_from_git(1, ""), root))


class FakeRunner:
    """Answers each call with the next result, and the last one again once they run out."""

    def __init__(self, *results: CommandResult) -> None:
        self.results = list(results)
        self.commands: list[list[str]] = []

    def __call__(
        self, command: Sequence[str], *, capture: bool, cwd: Path = REPO_ROOT
    ) -> CommandResult:
        self.commands.append(list(command))
        return self.results[min(len(self.commands), len(self.results)) - 1]


def outputs(lines: Sequence[str]) -> dict[str, str]:
    return {key: value for key, _, value in (line.partition("=") for line in lines)}


def run_main(
    event: str,
    result: CommandResult,
    root: Path,
    capsys: pytest.CaptureFixture[str],
    ref: str = "",
    *more: CommandResult,
) -> tuple[FakeRunner, dict[str, str]]:
    runner = FakeRunner(result, *more)
    assert main([event, ref], runner, root=root) == 0
    return runner, outputs(capsys.readouterr().out.splitlines())


def test_main_runs_the_diff_for_a_pull_request_and_prints_the_outputs(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    root = make_tree(tmp_path)

    runner, printed = run_main(
        "pull_request", CommandResult(0, "app/catalog/data.py\n"), root, capsys, PR_REF
    )

    assert runner.commands == [[*DIFF_FLAGS, "HEAD^1", "HEAD"]]
    assert printed["base_ref"] == "HEAD^1"
    assert printed["pytest"] == "true"
    assert printed["vitest"] == "false"
    assert printed["e2e"] == "false"
    assert printed["e2e_shards"] == "0"
    assert json.loads(printed["vitest_files"]) == []
    assert json.loads(printed["e2e_specs"]) == []
    matrix = json.loads(printed["pytest_matrix"])["include"]
    assert [entry["shard"] for entry in matrix] == ["always", "areas-1", "areas-2"]
    assert json.loads(printed["selection"]) == {
        "pytest": "true",
        "vitest": "false",
        "e2e": "false",
        "vitest_all": "false",
        "vitest_files": 0,
        "areas": ["catalog", "pinned_catalog", "sales"],
        "selected": ["catalog", "sales"],
    }


def test_a_suite_that_selects_nothing_prints_false_and_no_entries(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    root = make_tree(tmp_path)

    _, printed = run_main(
        "pull_request", CommandResult(0, "web/src/App.tsx\n"), root, capsys, PR_REF
    )

    assert printed["pytest"] == "false"
    assert json.loads(printed["pytest_matrix"]) == {"include": []}
    assert json.loads(printed["selection"])["selected"] == []


@pytest.mark.parametrize(
    "result",
    [CommandResult(128, ""), CommandResult(0, ""), CommandResult(0, "web/src/App.tsx\n")],
)
def test_main_selects_everything_when_the_diff_is_unusable_for_the_event(
    tmp_path: Path, capsys: pytest.CaptureFixture[str], result: CommandResult
) -> None:
    root = make_tree(tmp_path)
    expected = {**outputs(render(select(None, root))), "base_ref": ""}

    for event, ref in (
        ("workflow_dispatch", MASTER_REF),
        ("merge_group", MASTER_REF),
        ("something_new", ""),
        ("push", MASTER_REF),
        ("push", "refs/heads/agentic-ci-x"),
        ("push", "refs/tags/agentic-ci/x"),
        ("push", ""),
    ):
        runner, printed = run_main(event, result, root, capsys, ref)
        assert runner.commands == []
        assert printed == expected
    if result.returncode or not result.stdout:
        _, printed = run_main("pull_request", result, root, capsys, PR_REF)
        assert printed == expected


def test_an_agentic_ci_push_diffs_from_the_merge_base_and_prints_it_as_base_ref(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    root = make_tree(tmp_path)
    base = CommandResult(0, f"{SHA}\n")

    runner, printed = run_main(
        "push", base, root, capsys, AGENTIC_REF, CommandResult(0, "app/catalog/data.py\n")
    )

    assert runner.commands == [
        ["git", "merge-base", "origin/master", "HEAD"],
        [*DIFF_FLAGS, SHA, "HEAD"],
    ]
    assert printed["base_ref"] == SHA
    assert printed["selection"] == json.dumps(
        {
            "pytest": "true",
            "vitest": "false",
            "e2e": "false",
            "vitest_all": "false",
            "vitest_files": 0,
            "areas": ["catalog", "pinned_catalog", "sales"],
            "selected": ["catalog", "sales"],
        },
        separators=(",", ":"),
    )


@pytest.mark.parametrize(
    "merge_base",
    [
        CommandResult(1, f"{SHA}\n"),
        CommandResult(128, ""),
        CommandResult(0, ""),
        CommandResult(0, "\n"),
        CommandResult(0, f"{SHA}0\n"),
        CommandResult(0, f"{SHA[:-1]}\n"),
        CommandResult(0, "not-a-sha\n"),
        CommandResult(0, f"{SHA.upper()}\n"),
        CommandResult(0, f"--{SHA[2:]}\n"),
    ],
)
def test_an_agentic_ci_push_without_a_usable_merge_base_selects_everything(
    tmp_path: Path, capsys: pytest.CaptureFixture[str], merge_base: CommandResult
) -> None:
    root = make_tree(tmp_path)
    expected = {**outputs(render(select(None, root))), "base_ref": ""}

    runner, printed = run_main(
        "push", merge_base, root, capsys, AGENTIC_REF, CommandResult(0, "app/catalog/data.py\n")
    )

    assert runner.commands == [["git", "merge-base", "origin/master", "HEAD"]]
    assert printed == expected


@pytest.mark.parametrize(
    "diff", [CommandResult(128, ""), CommandResult(0, ""), CommandResult(0, "\n")]
)
def test_an_agentic_ci_push_with_an_unusable_diff_selects_everything_and_no_base_ref(
    tmp_path: Path, capsys: pytest.CaptureFixture[str], diff: CommandResult
) -> None:
    root = make_tree(tmp_path)
    expected = {**outputs(render(select(None, root))), "base_ref": ""}

    runner, printed = run_main(
        "push", CommandResult(0, f"{SHA}\n"), root, capsys, AGENTIC_REF, diff
    )

    assert len(runner.commands) == 2
    assert printed == expected


def test_a_missing_ref_argument_selects_everything_without_a_git_call(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    root = make_tree(tmp_path)
    runner = FakeRunner(CommandResult(0, f"{SHA}\n"))

    assert main(["push"], runner, root=root) == 0

    printed = outputs(capsys.readouterr().out.splitlines())
    assert runner.commands == []
    assert printed == {**outputs(render(select(None, root))), "base_ref": ""}


def test_a_pull_request_with_a_failed_diff_prints_no_base_ref(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    _, printed = run_main(
        "pull_request", CommandResult(128, ""), make_tree(tmp_path), capsys, PR_REF
    )

    assert printed["base_ref"] == ""
    assert printed["vitest_all"] == "true"


# --- one real git repository ---------------------------------------------------------------------

GIT_ENV = {
    "GIT_CONFIG_GLOBAL": "/dev/null",
    "GIT_CONFIG_SYSTEM": "/dev/null",
    "GIT_AUTHOR_DATE": "2026-01-01T00:00:00+00:00",
    "GIT_COMMITTER_DATE": "2026-01-01T00:00:00+00:00",
}
GIT_IDENTITY = ["-c", "user.name=t", "-c", "user.email=t@t", "-c", "commit.gpgsign=false"]


def git(root: Path, *args: str) -> str:
    done = subprocess.run(
        ["git", *GIT_IDENTITY, *args],
        cwd=root,
        env={**os.environ, **GIT_ENV},
        capture_output=True,
        text=True,
        check=True,
    )
    return done.stdout.strip()


def commit_touching(root: Path, relative: str, message: str) -> str:
    write(root, relative, f"# {message}\n")
    git(root, "add", relative)
    git(root, "commit", "-m", message)
    return git(root, "rev-parse", "HEAD")


class DiffSpy:
    """The real `run_command`, remembering the stdout of the diff it ran."""

    def __init__(self) -> None:
        self.diffs: list[str] = []

    def __call__(
        self, command: Sequence[str], *, capture: bool, cwd: Path = REPO_ROOT
    ) -> CommandResult:
        result = run_command(command, capture=capture, cwd=cwd)
        if "diff" in command:
            self.diffs.append(result.stdout)
        return result


def agentic_branch(root: Path) -> str:
    """A branch off master with two commits, one in `sales` and one in `pinned_catalog`; returns
    the fork commit."""
    make_tree(root)
    git(root, "init", "-b", "master")
    git(root, "add", ".")
    git(root, "commit", "-m", "fork")
    fork = git(root, "rev-parse", "HEAD")
    git(root, "switch", "-c", "agentic-ci/GH-1")
    commit_touching(root, "app/sales/service.py", "sales")
    commit_touching(root, "app/pinned_catalog/service.py", "pinned catalog")
    return fork


def selected_by_real_git(
    root: Path, spy: DiffSpy, capsys: pytest.CaptureFixture[str]
) -> dict[str, str]:
    run: Runner = spy
    assert main(["push", AGENTIC_REF], run, root=root) == 0
    return outputs(capsys.readouterr().out.splitlines())


def assert_both_commits_and_nothing_else(printed: dict[str, str], spy: DiffSpy, fork: str) -> None:
    matrix = json.loads(printed["pytest_matrix"])["include"]
    test_dirs = {
        path.removeprefix("tests/")
        for entry in matrix
        if entry["shard"] != "always"
        for path in entry["paths"].split()
    }
    assert test_dirs == {"sales", "pinned_catalog"}
    assert printed["base_ref"] == fork
    assert [set(diff.split()) for diff in spy.diffs] == [
        {"app/sales/service.py", "app/pinned_catalog/service.py"}
    ]


def test_a_real_agentic_ci_branch_selects_both_commits_not_just_the_last(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    fork = agentic_branch(tmp_path)
    git(tmp_path, "update-ref", "refs/remotes/origin/master", fork)
    spy = DiffSpy()

    printed = selected_by_real_git(tmp_path, spy, capsys)

    assert_both_commits_and_nothing_else(printed, spy, fork)


def test_a_real_agentic_ci_branch_ignores_what_master_gained_since_the_fork(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    fork = agentic_branch(tmp_path)
    branch = git(tmp_path, "rev-parse", "HEAD")
    git(tmp_path, "switch", "master")
    advanced = commit_touching(tmp_path, "app/catalog/data.py", "catalog on master")
    git(tmp_path, "update-ref", "refs/remotes/origin/master", advanced)
    git(tmp_path, "switch", "--detach", branch)
    spy = DiffSpy()

    printed = selected_by_real_git(tmp_path, spy, capsys)

    assert_both_commits_and_nothing_else(printed, spy, fork)


# --- e2e outputs, safe paths and the new selection keys ----------------------------------------


def rendered(paths: Sequence[str] | None, root: Path) -> dict[str, str]:
    return outputs(render(select(paths, root)))


@pytest.mark.parametrize(
    ("path", "expected"),
    [
        ("web/e2e/foo.spec.ts", True),
        ("tests/catalog", True),
        ("web/e2e/a-b.spec.ts", True),
        ("./x", True),
        ("-x.spec.ts", False),
        ("web/e2e/-x.spec.ts", True),
        ("web/e2e/x.spec.ts\n", False),
        ("web/e2e/a b.spec.ts", False),
        ("web/e2e/*.spec.ts", False),
        ("web/e2e/$(id).spec.ts", False),
        ("web/e2e/a;b.spec.ts", False),
        ("", False),
        ("web/e2e/a\nb.spec.ts", False),
    ],
)
def test_is_safe_path_accepts_plain_paths_and_rejects_the_rest(path: str, expected: bool) -> None:
    assert is_safe_path(path) is expected


def test_e2e_matrix_and_args_are_empty_when_e2e_is_false(tmp_path: Path) -> None:
    printed = rendered(["app/catalog/data.py"], make_tree(tmp_path))

    assert printed["e2e"] == "false"
    assert json.loads(printed["e2e_matrix"]) == []
    assert printed["e2e_args"] == ""


def test_one_spec_gives_a_one_shard_matrix_and_its_path_without_web(tmp_path: Path) -> None:
    printed = rendered(["web/e2e/other.spec.ts"], make_tree(tmp_path))

    assert json.loads(printed["e2e_matrix"]) == [1]
    assert printed["e2e_args"] == "e2e/other.spec.ts"


def test_the_setup_file_travels_with_the_mobile_spec_in_the_args(tmp_path: Path) -> None:
    printed = rendered(["web/src/screens/clientes/Clientes.tsx"], make_tree(tmp_path))

    assert printed["e2e_args"] == "e2e/mobile.setup.ts e2e/mobile.spec.ts"
    assert json.loads(printed["e2e_matrix"]) == [1]


def test_four_or_more_specs_give_a_matrix_capped_at_four_shards(tmp_path: Path) -> None:
    root = make_tree(tmp_path)
    for spec in ("a", "b", "c"):
        write(root, f"web/e2e/{spec}.spec.ts")
    write(
        root,
        "scripts/e2e_screen_specs.json",
        json.dumps({"Foo": [f"web/e2e/{n}.spec.ts" for n in ("a", "b", "c", "foo", "other")]}),
    )

    printed = rendered(["web/src/screens/Foo.tsx"], root)

    assert json.loads(printed["e2e_matrix"]) == [1, 2, 3, 4]
    assert printed["e2e_shards"] == "4"


def test_a_full_e2e_run_has_empty_args_so_playwright_runs_every_spec(tmp_path: Path) -> None:
    printed = rendered(["web/src/App.tsx"], make_tree(tmp_path))

    assert printed["e2e"] == "true"
    assert printed["e2e_args"] == ""
    assert json.loads(printed["e2e_matrix"]) == [1, 2, 3]
    assert rendered(None, make_tree(tmp_path / "again"))["e2e_args"] == ""


@pytest.mark.parametrize("name", ["-x.spec.ts", "a b.spec.ts", "*.spec.ts"])
def test_an_unsafe_spec_name_empties_the_e2e_args(tmp_path: Path, name: str) -> None:
    root = make_tree(tmp_path)
    write(root, f"web/e2e/{name}")

    printed = rendered([f"web/e2e/{name}"], root)

    assert printed["e2e"] == "true"
    assert printed["e2e_args"] == ""
    assert json.loads(printed["e2e_matrix"]) == [1]


def test_an_unsafe_tests_path_collapses_the_pytest_matrix_to_one_all_shard(
    tmp_path: Path,
) -> None:
    root = make_tree(tmp_path)
    write(root, "tests/test_a b.py", "def test_one() -> None: ...\n")

    printed = rendered(["tests/test_a b.py"], root)

    assert printed["pytest"] == "true"
    assert json.loads(printed["pytest_matrix"]) == {"include": [{"shard": "all", "paths": ""}]}
    chosen = json.loads(printed["selection"])
    assert chosen["selected"] == chosen["areas"] == ["catalog", "pinned_catalog", "sales"]


def test_safe_paths_keep_the_sharded_matrix(tmp_path: Path) -> None:
    printed = rendered(["app/catalog/data.py"], make_tree(tmp_path))

    matrix = json.loads(printed["pytest_matrix"])["include"]
    assert [entry["shard"] for entry in matrix] == ["always", "areas-1", "areas-2"]


def test_pytest_false_keeps_an_empty_matrix_rather_than_an_all_shard(tmp_path: Path) -> None:
    printed = rendered(["web/src/App.tsx"], make_tree(tmp_path))

    assert json.loads(printed["pytest_matrix"]) == {"include": []}


def test_the_selection_reports_vitest_all_and_the_count_of_vitest_files(tmp_path: Path) -> None:
    root = make_tree(tmp_path)

    partial = json.loads(rendered(["web/src/screens/Foo.tsx"], root)["selection"])
    full = json.loads(rendered(None, root)["selection"])

    assert partial["vitest_all"] == "false"
    assert partial["vitest_files"] == 1
    assert full["vitest_all"] == "true"
    assert isinstance(full["vitest_files"], int)


@pytest.mark.parametrize("event", ["push", "workflow_dispatch"])
def test_any_event_but_a_pull_request_sets_every_flag_true(
    tmp_path: Path, capsys: pytest.CaptureFixture[str], event: str
) -> None:
    root = make_tree(tmp_path)

    _, printed = run_main(event, CommandResult(0, "docs/adr/x.md\n"), root, capsys, MASTER_REF)

    assert [printed[flag] for flag in ("pytest", "vitest", "e2e", "vitest_all")] == ["true"] * 4
    assert printed["e2e_args"] == ""


# --- the reader map -----------------------------------------------------------------------------


def readers_of(
    root: Path, test_text: str, where: str = "tests/test_reader.py"
) -> dict[str, set[str]]:
    write(root, "web/src/x.txt", "x")
    write(root, "docs/y.md", "y")
    write(root, where, "from pathlib import Path\n" + ROOT_LINE + test_text)
    return {prefix: set(found) for prefix, found in pytest_readers(root).items()}


@pytest.mark.parametrize(
    ("text", "claimed"),
    [
        (
            "DATA = ROOT / 'web/src/x.txt'\ndef test_a() -> None:\n    DATA.read_text()\n",
            "web/src/x.txt",
        ),
        (
            "def test_a() -> None:\n    (ROOT / 'web' / 'src' / 'x.txt').read_text()\n",
            "web/src/x.txt",
        ),
        (
            "X = ROOT / 'web' / 'src' / 'x.txt'\ndef test_a() -> None:\n    X.read_text()\n",
            "web/src/x.txt",
        ),
        (
            "WEB = ROOT / 'web'\ndef test_a() -> None:\n    (WEB / 'src' / 'x.txt').read_text()\n",
            "web/src/x.txt",
        ),
        (
            "def test_a() -> None:\n    ROOT.joinpath('docs', 'y.md').read_text()\n",
            "docs/y.md",
        ),
        (
            "def test_a() -> None:\n    list(ROOT.glob('web/src/*.txt'))\n",
            "web/src",
        ),
        (
            "def test_a() -> None:\n    top = Path(__file__).parent.parent\n"
            "    (top / 'docs' / 'y.md').read_text()\n",
            "docs/y.md",
        ),
        (
            "from scripts.affected import REPO_ROOT\n"
            "def test_a() -> None:\n    (REPO_ROOT / 'web' / 'src' / 'x.txt').read_text()\n",
            "web/src/x.txt",
        ),
        (
            "from scripts.affected import WEB\n"
            "def test_a() -> None:\n    (WEB / 'src' / 'x.txt').read_text()\n",
            "web/src/x.txt",
        ),
        (
            "from tests.architecture.hexagon import REPO_ROOT as TOP\n"
            "def test_a() -> None:\n    (TOP / 'docs' / 'y.md').read_text()\n",
            "docs/y.md",
        ),
    ],
)
def test_an_anchored_read_claims_its_prefix_for_the_shard_of_its_test(
    tmp_path: Path, text: str, claimed: str
) -> None:
    assert readers_of(tmp_path, text) == {claimed: {"always"}}
    assert unanchored_reads(tmp_path) == []


@pytest.mark.parametrize(
    "text",
    [
        "FILES = ['web/src/x.txt', 'docs/y.md']\nOTHER = ('web/src/x.txt',)\n",
        "CASES = {'a': 'docs/y.md'}\n",
        "import pytest\n@pytest.mark.parametrize('p', ['web/src/x.txt'])\n"
        "def test_a(p: str) -> None: ...\n",
        "def test_a(tmp_path: Path) -> None:\n    (tmp_path / 'web' / 'src').mkdir(parents=True)\n",
        "def test_a(repo: Path) -> None:\n    (repo / 'docs' / 'y.md').read_text()\n",
        "def test_a() -> None:\n    for f in ROOT.rglob('*.py'):\n        (f / 'web').exists()\n",
        "def test_a() -> None:\n    (ROOT / 'tests' / 'web').exists()\n",
        "from elsewhere import REPO_ROOT\n"
        "def test_a() -> None:\n    (REPO_ROOT / 'web' / 'src').exists()\n",
        "from scripts.affected import REPO_ROOT\n"
        "def test_a() -> None:\n    list(REPO_ROOT.rglob('*.py'))\n",
        "def test_a() -> None:\n    (ROOT / 'web' / 'gone').read_text()\n",
        "ROOT = Path('/repo')\n"
        "def test_a() -> None:\n    assert str(ROOT / 'web/node_modules/.bin/x') == '/repo/web'\n",
    ],
)
def test_a_string_that_is_not_an_anchored_read_claims_nothing(tmp_path: Path, text: str) -> None:
    assert readers_of(tmp_path, text) == {}
    assert unanchored_reads(tmp_path) == []


def test_a_constant_defined_as_a_path_claims_only_where_it_is_read(tmp_path: Path) -> None:
    text = "WEB = ROOT / 'web'\nDOCS = ROOT / 'docs'\ndef test_a() -> None:\n    DOCS.iterdir()\n"

    assert readers_of(tmp_path, text) == {"docs": {"always"}}


def test_a_chain_from_an_origin_the_scan_cannot_place_is_reported_by_file(tmp_path: Path) -> None:
    text = "def test_a() -> None:\n    (Path('web') / 'src' / 'x.txt').read_text()\n"

    assert readers_of(tmp_path, text) == {}
    assert unanchored_reads(tmp_path) == ["tests/test_reader.py"]


def test_the_shard_of_a_claim_follows_the_directory_of_the_reading_test(tmp_path: Path) -> None:
    text = "def test_a() -> None:\n    (ROOT / 'web' / 'src' / 'x.txt').read_text()\n"
    for area in ("catalog", "sales"):
        write(tmp_path, f"app/{area}/__init__.py")
        write(tmp_path, f"tests/{area}/test_{area}.py")
    write(tmp_path, "tests/helper.py", "from pathlib import Path\n" + ROOT_LINE + text)
    nested = "from pathlib import Path\n" + ROOT_FROM_AREA + text
    write(tmp_path, "tests/catalog/test_c.py", nested)
    write(tmp_path, "tests/architecture/test_a.py", nested)
    write(tmp_path, "web/src/x.txt")

    assert pytest_readers(tmp_path) == {"web/src/x.txt": frozenset({"catalog", "sales", "always"})}


def test_a_nested_test_climbs_to_the_root_by_its_own_depth(tmp_path: Path) -> None:
    text = "def test_a() -> None:\n    (ROOT / 'docs' / 'y.md').read_text()\n"
    write(tmp_path, "docs/y.md")
    write(
        tmp_path,
        "tests/architecture/test_a.py",
        "from pathlib import Path\nROOT = Path(__file__).resolve().parents[2]\n" + text,
    )
    write(tmp_path, "tests/architecture/test_b.py", "from pathlib import Path\n" + ROOT_LINE + text)

    assert pytest_readers(tmp_path) == {"docs/y.md": frozenset({"always"})}


# --- the real repository ------------------------------------------------------------------------


def test_every_real_test_reads_web_and_docs_from_an_origin_the_scan_places() -> None:
    assert unanchored_reads(REPO_ROOT) == []


def test_the_real_reader_map_names_paths_that_exist() -> None:
    readers = pytest_readers(REPO_ROOT)

    assert readers
    assert all((REPO_ROOT / prefix).exists() for prefix in readers)
    assert readers["web/src/screens/telegramPreview.cases.json"] == {"pinned_catalog"}


def test_the_real_tree_selects_only_the_always_shard_for_a_screen_or_the_app_shell() -> None:
    # The screen-map guard (tests/test_e2e_screen_specs.py) reads web/src/screens through the
    # imported REPO_ROOT, so a screen change runs it; no area shard is added.
    for path in ("web/src/screens/Analisis.tsx", "web/src/App.tsx"):
        result = select([path], REPO_ROOT)
        assert shards(result) == ["always"]
        assert result.vitest and result.e2e


def test_the_real_tree_runs_pytest_in_the_always_shard_for_a_new_adr() -> None:
    # The staleness test reads docs/adr through REPO_ROOT / "docs" / "adr", so a new ADR file
    # (not yet in the tree at this base) still selects the reader.
    result = select(["docs/adr/20261112-x.md"], REPO_ROOT)

    assert result.pytest
    assert "always" in shards(result)


def test_the_screen_map_guard_is_a_reader_of_the_screens_and_the_specs() -> None:
    readers = pytest_readers(REPO_ROOT)

    assert "always" in readers["web/src/screens"]
    assert "always" in readers["web/e2e"]


def test_the_real_tree_selects_the_reader_of_a_screen_data_file() -> None:
    result = select(["web/src/screens/telegramPreview.cases.json"], REPO_ROOT)

    assert "pinned_catalog" in dirs(result)
    assert shards(result)[0] == "always"


def test_the_real_tree_selects_every_reader_of_the_api_fixtures() -> None:
    result = select(["web/src/api/fixtures/x.json"], REPO_ROOT)
    every = {
        a for a in areas(REPO_ROOT) if a not in ALWAYS_DIRS and (REPO_ROOT / "tests" / a).is_dir()
    }

    assert shards(result)[0] == "always"
    assert "results" in dirs(result)
    assert dirs(result) == every


def test_the_real_tree_selects_the_always_shard_for_a_component_read_by_a_pytest() -> None:
    result = select(["web/src/components/Icono.tsx"], REPO_ROOT)

    assert shards(result) == ["always"]


def test_the_real_tree_selects_everything_for_a_push_and_for_a_fallback_path() -> None:
    for paths in (None, ["uv.lock"], ["pyproject.toml"]):
        result = select(paths, REPO_ROOT)
        assert result.pytest and result.vitest and result.e2e and result.vitest_all
        assert shards(result)[0] == "always" and len(result.pytest_matrix) == 4


def test_every_selector_input_exists() -> None:
    assert all((REPO_ROOT / path).is_file() for path in SELECTOR_INPUTS)


# --- a manual dispatch of master's ci.yml at a head sha (GH-562, ADR-0067 addendum) -------------

REV_PARSE = ["git", "rev-parse", "HEAD"]
MERGE_BASE = ["git", "merge-base", "origin/master", "HEAD"]
HEAD_SHA = "0123456789abcdef" * 4
BASE_SHA = "f" * 40
_OBJECT_ID_FULL = re.compile(r"[0-9a-f]{40}|[0-9a-f]{64}")


class DispatchRunner:
    """Answers `rev-parse`, `merge-base` and `diff` by command, and records where each ran."""

    def __init__(
        self,
        *,
        head: CommandResult | None = None,
        base: CommandResult | None = None,
        diff: CommandResult | None = None,
    ) -> None:
        self.answers = {
            "rev-parse": head or CommandResult(0, f"{HEAD_SHA}\n"),
            "merge-base": base or CommandResult(0, f"{BASE_SHA}\n"),
            "diff": diff or CommandResult(0, "app/catalog/data.py\n"),
        }
        self.commands: list[list[str]] = []
        self.cwds: list[Path] = []

    def __call__(
        self, command: Sequence[str], *, capture: bool, cwd: Path = REPO_ROOT
    ) -> CommandResult:
        self.commands.append(list(command))
        self.cwds.append(cwd)
        return self.answers[command[1]]


def dispatch(
    runner: Runner, root: Path, capsys: pytest.CaptureFixture[str], sha: str = HEAD_SHA
) -> dict[str, str]:
    assert main(["workflow_dispatch", MASTER_REF, sha, str(root)], runner) == 0
    return outputs(capsys.readouterr().out.splitlines())


def test_a_dispatch_at_master_asks_for_the_merge_base_and_diffs_from_it() -> None:
    assert base_argv("workflow_dispatch", MASTER_REF) == MERGE_BASE
    assert diff_argv("workflow_dispatch", MASTER_REF, BASE_SHA) == [*DIFF_FLAGS, BASE_SHA, "HEAD"]
    assert diff_argv("workflow_dispatch", MASTER_REF, "") is None


def test_a_valid_dispatch_diffs_the_head_from_the_merge_base(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    root = make_tree(tmp_path)
    runner = DispatchRunner()

    printed = dispatch(runner, root, capsys)

    assert runner.commands == [REV_PARSE, MERGE_BASE, [*DIFF_FLAGS, BASE_SHA, "HEAD"]]
    assert printed["base_ref"] == BASE_SHA
    assert json.loads(printed["selection"])["selected"] == ["catalog", "sales"]
    assert printed["pytest"] == "true"
    assert printed["vitest"] == "false"


@pytest.mark.parametrize(
    ("label", "sha", "runner"),
    [
        ("empty sha", "", DispatchRunner()),
        ("short sha", HEAD_SHA[:7], DispatchRunner()),
        ("upper-case sha", HEAD_SHA.upper(), DispatchRunner()),
        ("option as sha", f"--{HEAD_SHA[2:]}", DispatchRunner()),
        ("head differs", HEAD_SHA, DispatchRunner(head=CommandResult(0, f"{BASE_SHA}\n"))),
        ("rev-parse fails", HEAD_SHA, DispatchRunner(head=CommandResult(128, ""))),
        ("merge-base fails", HEAD_SHA, DispatchRunner(base=CommandResult(1, f"{BASE_SHA}\n"))),
        ("merge-base not hex", HEAD_SHA, DispatchRunner(base=CommandResult(0, "origin\n"))),
        ("diff fails", HEAD_SHA, DispatchRunner(diff=CommandResult(128, ""))),
    ],
)
def test_a_dispatch_without_a_usable_head_selects_everything_with_no_base_ref(
    tmp_path: Path,
    capsys: pytest.CaptureFixture[str],
    label: str,
    sha: str,
    runner: DispatchRunner,
) -> None:
    root = make_tree(tmp_path)
    expected = {**outputs(render(select(None, root))), "base_ref": ""}

    printed = dispatch(runner, root, capsys, sha)

    assert printed == expected, label
    if not _OBJECT_ID_FULL.fullmatch(sha):
        assert runner.commands == [], label


def test_a_dispatch_at_another_ref_selects_everything_without_a_git_call(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    root = make_tree(tmp_path)
    runner = DispatchRunner()

    assert main(["workflow_dispatch", AGENTIC_REF, HEAD_SHA, str(root)], runner) == 0

    printed = outputs(capsys.readouterr().out.splitlines())
    assert runner.commands == []
    assert printed == {**outputs(render(select(None, root))), "base_ref": ""}


@pytest.mark.parametrize(
    ("event", "ref", "expected"),
    [("pull_request", PR_REF, [[*DIFF_FLAGS, "HEAD^1", "HEAD"]]), ("push", MASTER_REF, [])],
)
def test_push_and_pull_request_ignore_the_dispatch_arguments(
    tmp_path: Path,
    capsys: pytest.CaptureFixture[str],
    event: str,
    ref: str,
    expected: list[list[str]],
) -> None:
    root = make_tree(tmp_path)
    elsewhere = tmp_path / "elsewhere"
    runner = DispatchRunner(diff=CommandResult(0, "app/catalog/data.py\n"))

    assert main([event, ref, HEAD_SHA, str(elsewhere)], runner, root=root) == 0

    printed = outputs(capsys.readouterr().out.splitlines())
    assert runner.commands == expected
    assert runner.cwds == [root] * len(expected)
    assert not elsewhere.exists()
    plain = DispatchRunner(diff=CommandResult(0, "app/catalog/data.py\n"))
    assert main([event, ref], plain, root=root) == 0
    assert printed == outputs(capsys.readouterr().out.splitlines())


def test_a_dispatch_reads_only_the_head_tree_it_is_given(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    tree = make_tree(tmp_path / "head")
    write(tree, "app/extra/__init__.py")
    write(tree, "tests/extra/test_extra.py", "def test_extra() -> None: ...\n")
    write(tree, "web/src/headguard.test.ts", "readFileSync('x')\n")
    write(tree, "web/e2e/headonly.spec.ts")
    runner = DispatchRunner(diff=CommandResult(0, "uv.lock\n"))

    printed = dispatch(runner, tree, capsys)

    real = areas(REPO_ROOT)
    assert "extra" not in real
    assert not (REPO_ROOT / "web" / "e2e" / "headonly.spec.ts").exists()
    selection = json.loads(printed["selection"])
    assert selection["areas"] == ["catalog", "extra", "pinned_catalog", "sales"]
    assert selection["selected"] == ["catalog", "extra", "pinned_catalog", "sales"]
    assert "web/src/headguard.test.ts" not in printed["vitest_files"]
    assert "src/headguard.test.ts" in json.loads(printed["vitest_files"])
    assert "web/e2e/headonly.spec.ts" in json.loads(printed["e2e_specs"])
    assert "tests/extra" in printed["pytest_matrix"]
    assert json.loads(printed["e2e_matrix"]) == [1, 2, 3, 4]
    assert printed["base_ref"] == BASE_SHA
    assert runner.cwds == [tree, tree, tree]


# --- docs-only diffs keep reaching tests/docs (GH-742, the docs word check) ----------------------

DOCS_ONLY_PATHS = [
    "README.md",
    "CONTEXT.md",
    "docs/product/x.md",
    "docs/product/design-system/dominio.ts",
]


def assert_selects_pytest_with_the_always_set(printed: dict[str, str]) -> None:
    assert printed["pytest"] == "true"
    matrix = json.loads(printed["pytest_matrix"])["include"]
    always = [entry for entry in matrix if entry["shard"] == "always"]
    assert len(always) == 1
    assert "tests/docs" in always[0]["paths"].split()


@pytest.mark.parametrize("path", DOCS_ONLY_PATHS)
@pytest.mark.parametrize("event", ["pull_request", "agentic_ci_push", "master_dispatch"])
def test_a_docs_only_diff_selects_pytest_with_the_always_set_on_every_event(
    capsys: pytest.CaptureFixture[str], event: str, path: str
) -> None:
    """Pins existing behaviour so docs-only diffs keep reaching `tests/docs`, the word check."""
    diff = CommandResult(0, f"{path}\n")
    if event == "pull_request":
        _, printed = run_main(event, diff, REPO_ROOT, capsys, PR_REF)
    elif event == "agentic_ci_push":
        _, printed = run_main(
            "push", CommandResult(0, f"{SHA}\n"), REPO_ROOT, capsys, AGENTIC_REF, diff
        )
        assert printed["base_ref"] == SHA
    else:
        runner = DispatchRunner(diff=diff)
        printed = dispatch(runner, REPO_ROOT, capsys)
        assert printed["base_ref"] == BASE_SHA

    assert_selects_pytest_with_the_always_set(printed)

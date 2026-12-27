"""Every workflow action is pinned by commit and no workflow gains a permission unnoticed
(CODING_STANDARDS.md, section 8).

`workflow_problems` takes the workflow files as `{file name: text}` and returns what is wrong; the
real files and the refused samples go through it. There is no network call, so this cannot tell a
real SHA from an invented one: the `git ls-remote` lookup quoted when a pin is delivered, and the
head's own run, are that evidence."""

import re
from collections import Counter
from pathlib import Path
from typing import Any

import pytest
import yaml

WORKFLOWS = Path(__file__).resolve().parents[2] / ".github" / "workflows"

Files = dict[str, str]
Workflow = dict[Any, Any]

TOP_PERMISSIONS = {"contents": "read"}
# (file, job, scope). The grants found must equal this list: a stale entry is a problem too.
WRITE_GRANTS = {
    ("ci.yml", "regen", "contents"),
    ("ci.yml", "coverage", "pull-requests"),
    ("screen-images.yml", "push", "contents"),
}

PINNED_LINE = re.compile(
    r"^\s*(?:- )?uses: "
    r"(?P<value>(?P<action>[A-Za-z0-9-]+/[\w.-]+)(?:/[\w.-]+)*@(?P<sha>[0-9a-f]{40}))"
    r" # (?P<version>v\d+\.\d+\.\d+)$",
    re.MULTILINE,
)


def parse(text: str) -> Workflow | None:
    """The workflow, or None when the text is not a mapping whose jobs are mappings."""
    try:
        data = yaml.safe_load(text)
    except yaml.YAMLError:
        return None
    if not isinstance(data, dict) or not isinstance(data.get("jobs"), dict):
        return None
    return data if all(isinstance(job, dict) for job in data["jobs"].values()) else None


def parsed_uses(workflow: Workflow) -> list[str]:
    """The `uses` of every job (a reusable workflow) and of every step."""
    found = []
    for job in workflow["jobs"].values():
        for node in [job, *job.get("steps", [])]:
            if isinstance(node, dict) and "uses" in node:
                found.append(str(node["uses"]))
    return found


def pin_problems(files: Files, workflows: dict[str, Workflow]) -> list[str]:
    """Each `uses` is on a pinned line, and each action has one pin across all files.

    YAML drops comments, so the parsed values are compared with the values on the raw lines."""
    broken = []
    pins: dict[str, set[tuple[str, str]]] = {}
    for name, workflow in workflows.items():
        lines = list(PINNED_LINE.finditer(files[name]))
        parsed = Counter(parsed_uses(workflow))
        raw = Counter(line["value"] for line in lines)
        broken += [
            f"{name}: {value!r} is not on a `uses: owner/name@<40 hex> # vX.Y.Z` line"
            for value in (parsed - raw).elements()
        ]
        broken += [
            f"{name}: a pinned line names {value!r}, which is no step or job `uses`"
            for value in (raw - parsed).elements()
        ]
        for line in lines:
            pins.setdefault(line["action"], set()).add((line["sha"], line["version"]))
    broken += [
        f"{action} has {len(found)} pins: "
        + ", ".join(f"{sha} # {version}" for sha, version in sorted(found))
        for action, found in pins.items()
        if len(found) > 1
    ]
    return broken


def permission_problems(workflows: dict[str, Workflow]) -> list[str]:
    """The top level is `contents: read`, and the jobs write exactly what `WRITE_GRANTS` lists."""
    broken = []
    grants = set()
    for name, workflow in workflows.items():
        top = workflow.get("permissions")
        if top != TOP_PERMISSIONS:
            broken.append(f"{name}: top-level permissions are {top!r}, not contents: read")
        for job_name, job in workflow["jobs"].items():
            if "permissions" not in job:
                continue
            where = f"{name}/{job_name}"
            permissions = job["permissions"]
            if not isinstance(permissions, dict):
                broken.append(f"{where}: permissions are {permissions!r}, not a mapping")
                continue
            for scope, level in permissions.items():
                if level == "write":
                    grants.add((name, str(job_name), str(scope)))
                elif level not in ("read", "none"):
                    broken.append(f"{where}: {scope} is {level!r}, not read, none or write")
    broken += [
        f"{name}/{job}: unlisted write grant: {scope}"
        for name, job, scope in sorted(grants - WRITE_GRANTS)
    ]
    broken += [
        f"{name}/{job}: listed write grant is not there: {scope}"
        for name, job, scope in sorted(WRITE_GRANTS - grants)
    ]
    return broken


def workflow_problems(files: Files) -> list[str]:
    broken = []
    workflows = {}
    for name, text in files.items():
        workflow = parse(text)
        if workflow is None:
            broken.append(f"{name}: does not parse as a workflow mapping")
        else:
            workflows[name] = workflow
    return broken + pin_problems(files, workflows) + permission_problems(workflows)


# --- the real files ---


def real_files() -> Files:
    return {path.name: path.read_text() for path in sorted(WORKFLOWS.iterdir())}


def test_the_real_workflows_have_no_problems() -> None:
    files = real_files()
    assert {"ci.yml", "screen-images.yml", "screen-images-pr.yml"} <= set(files)
    assert workflow_problems(files) == []


# --- refused samples ---

SHA = "a" * 40
OTHER_SHA = "b" * 40
PINNED = f"actions/checkout@{SHA} # v1.2.3"


def good() -> Files:
    """Two files that hold the listed write grants and one pinned action."""
    top = "on: push\npermissions:\n  contents: read\njobs:\n"
    steps = f"    steps:\n      - uses: {PINNED}\n"
    return {
        "ci.yml": (
            f"{top}  regen:\n    permissions:\n      contents: write\n{steps}"
            "  coverage:\n    permissions:\n      contents: read\n"
            f"      pull-requests: write\n{steps}"
        ),
        "screen-images.yml": f"{top}  push:\n    permissions:\n      contents: write\n{steps}",
    }


def changed(name: str, old: str, new: str) -> Files:
    """The good files with the first `old` of one file replaced."""
    files = good()
    assert old in files[name]
    files[name] = files[name].replace(old, new, 1)
    return files


def not_pinned(value: str) -> str:
    return f"ci.yml: {value!r} is not on a `uses: owner/name@<40 hex> # vX.Y.Z` line"


def test_the_good_samples_have_no_problems() -> None:
    assert workflow_problems(good()) == []


@pytest.mark.parametrize(
    ("line", "value"),
    [
        ("actions/checkout@v7", "actions/checkout@v7"),
        ("actions/checkout@v7 # v7.0.1", "actions/checkout@v7"),
        ("actions/checkout@aaaaaaa # v1.2.3", "actions/checkout@aaaaaaa"),
        (f"actions/checkout@{SHA}", f"actions/checkout@{SHA}"),
        (f"actions/checkout@{SHA} # v1", f"actions/checkout@{SHA}"),
        ("./local", "./local"),
        ("docker://alpine:3", "docker://alpine:3"),
    ],
    ids=[
        "tag ref",
        "tag ref with a comment",
        "short SHA",
        "missing version comment",
        "major-only version comment",
        "local action",
        "docker image",
    ],
)
def test_a_uses_that_is_not_pinned_is_refused(line: str, value: str) -> None:
    assert workflow_problems(changed("ci.yml", PINNED, line)) == [not_pinned(value)]


@pytest.mark.parametrize(
    "step",
    [f"- {{uses: actions/checkout@{SHA}}} # v1.2.3", f'- "uses": {PINNED}'],
    ids=["flow style", "quoted key"],
)
def test_a_uses_that_cannot_be_read_on_its_line_is_refused(step: str) -> None:
    files = changed("ci.yml", f"- uses: {PINNED}", step)
    assert workflow_problems(files) == [not_pinned(f"actions/checkout@{SHA}")]


def test_a_reusable_workflow_named_by_a_tag_is_refused() -> None:
    files = good()
    files["ci.yml"] += "  reuse:\n    uses: owner/repo/.github/workflows/x.yml@v1\n"
    assert workflow_problems(files) == [not_pinned("owner/repo/.github/workflows/x.yml@v1")]


def test_pinned_looking_text_in_a_run_block_is_refused() -> None:
    files = good()
    files["ci.yml"] += f"      - run: |\n          uses: {PINNED}\n"
    assert workflow_problems(files) == [
        f"ci.yml: a pinned line names 'actions/checkout@{SHA}', which is no step or job `uses`"
    ]


@pytest.mark.parametrize(
    ("other", "pin"),
    [
        (f"actions/checkout@{OTHER_SHA} # v1.2.3", f"{OTHER_SHA} # v1.2.3"),
        (f"actions/checkout@{SHA} # v1.2.4", f"{SHA} # v1.2.4"),
    ],
    ids=["two SHAs", "two versions"],
)
def test_two_pins_for_one_action_are_refused(other: str, pin: str) -> None:
    files = changed("screen-images.yml", PINNED, other)
    found = ", ".join(sorted([f"{SHA} # v1.2.3", pin]))
    assert workflow_problems(files) == [f"actions/checkout has 2 pins: {found}"]


@pytest.mark.parametrize(
    "text",
    ["a: [", "- a list\n", "on: push\n", "jobs:\n  j: nothing\n"],
    ids=["broken YAML", "a list", "no jobs", "a job that is no mapping"],
)
def test_a_file_that_is_no_workflow_is_refused(text: str) -> None:
    files = good() | {"notes.txt": text}
    assert workflow_problems(files) == ["notes.txt: does not parse as a workflow mapping"]


TOP = "permissions:\n  contents: read\n"


@pytest.mark.parametrize(
    ("top", "found"),
    [
        ("", "None"),
        ("permissions: write-all\n", "'write-all'"),
        ("permissions:\n  contents: write\n", "{'contents': 'write'}"),
        (TOP + "  packages: read\n", "{'contents': 'read', 'packages': 'read'}"),
    ],
    ids=["missing", "write-all", "contents write", "an extra scope"],
)
def test_other_top_level_permissions_are_refused(top: str, found: str) -> None:
    assert workflow_problems(changed("ci.yml", TOP, top)) == [
        f"ci.yml: top-level permissions are {found}, not contents: read"
    ]


@pytest.mark.parametrize("value", ["write-all", "read-all", ""], ids=["write", "read", "null"])
def test_job_permissions_that_are_no_mapping_are_refused(value: str) -> None:
    files = good()
    files["ci.yml"] += f"  extra:\n    permissions: {value}\n"
    found = repr(value or None)
    assert workflow_problems(files) == [f"ci.yml/extra: permissions are {found}, not a mapping"]


def test_an_unlisted_write_grant_is_refused() -> None:
    files = good()
    files["ci.yml"] += "  extra:\n    permissions:\n      contents: write\n"
    assert workflow_problems(files) == ["ci.yml/extra: unlisted write grant: contents"]


def test_another_scope_on_a_listed_job_is_refused() -> None:
    files = changed(
        "ci.yml",
        "      pull-requests: write\n",
        "      pull-requests: write\n      packages: write\n",
    )
    assert workflow_problems(files) == ["ci.yml/coverage: unlisted write grant: packages"]


def test_coverage_writing_contents_is_refused() -> None:
    files = changed("ci.yml", "contents: read\n      pull", "contents: write\n      pull")
    assert workflow_problems(files) == ["ci.yml/coverage: unlisted write grant: contents"]


def test_a_listed_grant_that_is_no_longer_there_is_refused() -> None:
    files = changed("screen-images.yml", "      contents: write\n", "      contents: read\n")
    assert workflow_problems(files) == [
        "screen-images.yml/push: listed write grant is not there: contents"
    ]


def test_a_level_that_is_no_level_is_refused() -> None:
    files = good()
    files["ci.yml"] += "  extra:\n    permissions:\n      contents: admin\n"
    assert workflow_problems(files) == [
        "ci.yml/extra: contents is 'admin', not read, none or write"
    ]


def test_an_extra_read_scope_on_a_job_is_not_refused() -> None:
    files = good()
    files["ci.yml"] += "  extra:\n    permissions:\n      actions: read\n      checks: none\n"
    assert workflow_problems(files) == []

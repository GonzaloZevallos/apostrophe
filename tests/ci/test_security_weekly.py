"""The weekly scan of master (docs/adr, 20261225): `.github/workflows/security-weekly.yml` runs the
scan in `full` mode once a week or by hand, and nothing in it skips or swallows a failure.

`weekly_problems` takes the parsed workflow and returns what is wrong; the real file and the
refused samples go through it. Permissions and action pins belong to `test_workflow_pins.py`."""

import copy
import re
from pathlib import Path
from typing import Any

import pytest
import yaml

WEEKLY = Path(__file__).resolve().parents[2] / ".github" / "workflows" / "security-weekly.yml"

Workflow = dict[Any, Any]

INSTALL_RUN = 'bash scripts/security/install.sh "$RUNNER_TEMP/security-tools"'
SCAN_RUN = (
    'uv run --no-project python -m scripts.security.scan full "$RUNNER_TEMP/security-tools"'
)
# One minute past the hour that is not zero, one hour, any day of any month, one weekday.
WEEKLY_CRON = re.compile(r"([1-9]|[1-5][0-9]) ([0-9]|1[0-9]|2[0-3]) \* \* [0-6]")


def _trigger_problems(workflow: Workflow) -> list[str]:
    """YAML 1.1 reads the key `on` as the boolean `True`."""
    triggers = workflow.get(True) or workflow.get("on") or {}
    if set(triggers) != {"schedule", "workflow_dispatch"}:
        return ["the triggers are not exactly schedule and workflow_dispatch"]
    problems = []
    schedule = triggers["schedule"]
    if len(schedule) != 1 or not WEEKLY_CRON.fullmatch(str(schedule[0].get("cron"))):
        problems.append("the schedule is not one weekly cron away from the top of the hour")
    if triggers["workflow_dispatch"] is not None:
        problems.append("workflow_dispatch takes something")
    return problems


def weekly_problems(workflow: Workflow) -> list[str]:
    problems = _trigger_problems(workflow)
    jobs = list(workflow["jobs"].values())
    if len(jobs) != 1:
        return [*problems, f"there are {len(jobs)} jobs, not 1"]
    job = jobs[0]
    steps = job["steps"]
    for key in ("if", "continue-on-error"):
        if any(key in node for node in (job, *steps)):
            problems.append(f"the job carries `{key}` on the job or a step")
    checkouts = [
        step.get("with", {})
        for step in steps
        if str(step.get("uses", "")).startswith("actions/checkout@")
    ]
    if [(c.get("fetch-depth"), c.get("persist-credentials")) for c in checkouts] != [(0, False)]:
        problems.append("the checkout is not one with fetch-depth 0 and no kept credentials")
    if any("ref" in c for c in checkouts):
        problems.append("the checkout names a ref")
    runs = [str(step.get("run", "")).strip() for step in steps]
    if (
        runs.count(INSTALL_RUN) != 1
        or runs.count(SCAN_RUN) != 1
        or runs.index(INSTALL_RUN) > runs.index(SCAN_RUN)
    ):
        problems.append("the job does not run the installer once, then the full scan once")
    return problems


def real_workflow() -> Workflow:
    loaded: Workflow = yaml.safe_load(WEEKLY.read_text())
    return loaded


def test_the_real_weekly_workflow_has_no_problems() -> None:
    assert weekly_problems(real_workflow()) == []


# --- refused samples, each one break of the real file ---


def mutated() -> tuple[Workflow, Workflow, Workflow]:
    """A copy of the real workflow, its `on` mapping and its one job."""
    workflow = copy.deepcopy(real_workflow())
    (job,) = workflow["jobs"].values()
    return workflow, workflow[True], job


def step_running(job: Workflow, run: str) -> Workflow:
    found: Workflow = next(s for s in job["steps"] if str(s.get("run", "")).strip() == run)
    return found


@pytest.mark.parametrize(
    "cron",
    ["0 5 * * 1", "23 5 * * *", "23 5 * * 1,4", "23 */6 * * 1", "* 5 * * 1", "23 5 1 * *"],
    ids=["top of the hour", "daily", "twice a week", "several hours", "every minute", "monthly"],
)
def test_a_cron_that_is_not_weekly_and_off_peak_is_refused(cron: str) -> None:
    workflow, triggers, _ = mutated()
    triggers["schedule"] = [{"cron": cron}]
    assert weekly_problems(workflow) == [
        "the schedule is not one weekly cron away from the top of the hour"
    ]


def test_a_second_cron_is_refused() -> None:
    workflow, triggers, _ = mutated()
    triggers["schedule"] *= 2
    assert weekly_problems(workflow) == [
        "the schedule is not one weekly cron away from the top of the hour"
    ]


def test_another_trigger_or_a_missing_one_is_refused() -> None:
    message = ["the triggers are not exactly schedule and workflow_dispatch"]
    workflow, triggers, _ = mutated()
    triggers["pull_request"] = None
    assert weekly_problems(workflow) == message

    workflow, triggers, _ = mutated()
    del triggers["workflow_dispatch"]
    assert weekly_problems(workflow) == message


def test_a_dispatch_with_an_input_is_refused() -> None:
    workflow, triggers, _ = mutated()
    triggers["workflow_dispatch"] = {"inputs": {"mode": {"type": "string"}}}
    assert weekly_problems(workflow) == ["workflow_dispatch takes something"]


@pytest.mark.parametrize(("key", "value"), [("if", "always()"), ("continue-on-error", True)])
def test_a_job_or_step_that_may_skip_or_fail_quietly_is_refused(key: str, value: object) -> None:
    message = [f"the job carries `{key}` on the job or a step"]
    workflow, _, job = mutated()
    job[key] = value
    assert weekly_problems(workflow) == message

    workflow, _, job = mutated()
    step_running(job, SCAN_RUN)[key] = value
    assert weekly_problems(workflow) == message


@pytest.mark.parametrize(("key", "value"), [("fetch-depth", 1), ("persist-credentials", True)])
def test_a_shallow_checkout_or_one_keeping_the_token_is_refused(key: str, value: object) -> None:
    workflow, _, job = mutated()
    job["steps"][0]["with"][key] = value
    assert weekly_problems(workflow) == [
        "the checkout is not one with fetch-depth 0 and no kept credentials"
    ]


def test_a_checkout_of_another_ref_is_refused() -> None:
    workflow, _, job = mutated()
    job["steps"][0]["with"]["ref"] = "old"
    assert weekly_problems(workflow) == ["the checkout names a ref"]


@pytest.mark.parametrize(
    ("run", "other"),
    [
        (INSTALL_RUN, f"{INSTALL_RUN} || true"),
        (SCAN_RUN, f"{SCAN_RUN} || true"),
        (SCAN_RUN, SCAN_RUN.replace(" full ", " change ")),
        (SCAN_RUN, f'{SCAN_RUN} "$EVENT" "$REF"'),
    ],
    ids=["install fallback", "scan fallback", "change mode", "event and ref"],
)
def test_another_command_is_refused(run: str, other: str) -> None:
    workflow, _, job = mutated()
    step_running(job, run)["run"] = other
    assert weekly_problems(workflow) == [
        "the job does not run the installer once, then the full scan once"
    ]


def test_the_scan_before_the_installer_is_refused() -> None:
    workflow, _, job = mutated()
    steps = job["steps"]
    steps.append(steps.pop(steps.index(step_running(job, INSTALL_RUN))))
    assert weekly_problems(workflow) == [
        "the job does not run the installer once, then the full scan once"
    ]


def test_a_second_job_is_refused() -> None:
    workflow, _, job = mutated()
    workflow["jobs"]["extra"] = job
    assert weekly_problems(workflow) == ["there are 2 jobs, not 1"]

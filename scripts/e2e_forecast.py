"""E2e forecast (GH-1957): the wall time of each shard of a split of the e2e suite.

A report run by hand from the repo root; nothing in CI calls it. `<listing>` is the output of
`npx playwright test --list --reporter=json`, run in `web/`:

    python -m scripts.e2e_forecast [--extra KEY=SECONDS] <listing> <shards>

The split is the planner's (`scripts/ci_e2e.py`) over `scripts/e2e_times.json`. It prints the
minutes of each shard, the slowest over the average, and the units that had no measured time.
`--extra` adds seconds to one unit after packing. The ratio never changes the exit status; a
refusal exits 1.

The model: three workers, each job in listing order to the first one to be free. Phase 1 is the
phone setup, only in a shard with a phone test, then one job per desktop file, by project. Phase 2
starts when all of phase 1 has ended: the `mobile` project, one job per test, the seconds of a
file spread evenly over its tests, so one slow retry in a file of several tests is understated.
A serial file is one job.
"""

from __future__ import annotations

import argparse
import json
import math
import sys
from collections.abc import Mapping, Sequence
from dataclasses import dataclass
from pathlib import Path
from typing import Final, NoReturn

from scripts.ci_e2e import CiE2eError, Unit, check_not_serial, shard_units
from scripts.e2e_times import PACKED_ALONE, REPO_ROOT, E2eTimesError, read_times

WORKERS: Final = 3
PHONE_PROJECT: Final = "mobile"
SETUP_KEY: Final = "mobile.setup.ts"
# The projects without a dependency, in the order of `web/playwright.config.ts`.
DESKTOP_PROJECTS: Final = ("secure-origin", "phone-country-uy", "dates-en-us", "insecure-origin")
# Build and server start, added to every shard. The median of the four differences, measured step
# time of CI run 51514560130 minus the model with 0 here, rounded to a whole second. It is fitted
# on the same four figures the test checks, so the test checks the shape of the model and does not
# validate it independently.
STARTUP_SECONDS: Final = 17


@dataclass(frozen=True)
class ForecastUnit:
    file: str
    project: str
    seconds: float
    tests: int
    serial: bool
    extra: float = 0.0


def _run(jobs: Sequence[float], start: float) -> float:
    """When the last worker ends: each job goes, in order, to the first worker to be free."""
    free = [start] * WORKERS
    for job in jobs:
        free[free.index(min(free))] += job
    return max(free)


def shard_seconds(units: Sequence[ForecastUnit], setup: float) -> float:
    """The wall seconds of one shard, its units in listing order. The seconds and extra of a file
    are spread evenly over its tests, so one slow retry in a file of several is understated."""
    phones = [unit for unit in units if unit.project == PHONE_PROJECT]
    desktop = sorted(
        (unit for unit in units if unit.project != PHONE_PROJECT),
        key=lambda unit: DESKTOP_PROJECTS.index(unit.project),
    )
    first = [setup] if phones else []
    first += [unit.seconds + unit.extra for unit in desktop]
    second: list[float] = []
    for unit in phones:
        jobs = 1 if unit.serial else unit.tests
        second += [(unit.seconds + unit.extra) / jobs] * jobs
    return STARTUP_SECONDS + _run(second, _run(first, 0.0))


def slowest_over_average(seconds: Sequence[float]) -> float:
    return max(seconds) / (sum(seconds) / len(seconds))


class ForecastError(Exception):
    """Every refusal of this module's own."""


class _Parser(argparse.ArgumentParser):
    """Refuses a bad argument as the module does, where `argparse` would exit 2."""

    def error(self, message: str) -> NoReturn:
        raise ForecastError(message)


def _arguments(argv: Sequence[str]) -> argparse.Namespace:
    parser = _Parser(prog="python -m scripts.e2e_forecast", allow_abbrev=False)
    parser.add_argument(
        "--extra",
        action="append",
        default=[],
        metavar="KEY=SECONDS",
        help="seconds to add to one unit after packing, as for a retried test; taken once",
    )
    parser.add_argument("listing", help="the JSON of `playwright test --list`")
    parser.add_argument("shards", type=int, help="the number of shards")
    return parser.parse_args(argv)


def _extra(given: Sequence[str]) -> dict[str, float]:
    if not given:
        return {}
    if len(given) > 1:
        raise ForecastError("--extra is taken once")
    # A title may hold `=`, so the key ends at the last one.
    key, found, text = given[0].rpartition("=")
    if not found:
        raise ForecastError(f"--extra must be KEY=SECONDS: {given[0]!r}")
    try:
        seconds = float(text)
    except ValueError:
        seconds = math.nan
    if not (math.isfinite(seconds) and seconds > 0):
        raise ForecastError(f"--extra seconds must be a finite number above 0: {text!r}")
    return {key: seconds}


def _listing(path: str) -> object:
    try:
        document: object = json.loads(Path(path).read_bytes())
    except (ValueError, RecursionError) as error:
        raise ForecastError(f"{path}: is not JSON") from error
    return document


def _project(unit: Unit) -> str:
    projects = sorted({test.project for test in unit.tests})
    if len(projects) > 1:
        raise ForecastError(
            f"{unit.key}: its tests are in more than one project: {', '.join(projects)}"
        )
    if projects[0] not in (PHONE_PROJECT, *DESKTOP_PROJECTS):
        raise ForecastError(f"{unit.key}: the model does not know the project {projects[0]}")
    return projects[0]


def _is_serial(file: str, specs: Path) -> bool:
    """Whether a file of the phone phase runs as one job. A file the planner divides must not."""
    # The pattern is ASCII, so a byte that is not UTF-8 cannot hide it.
    source = (specs / file).read_bytes().decode("utf-8", "replace")
    if file in PACKED_ALONE:
        check_not_serial(file, source)
        return False
    try:
        check_not_serial(file, source)
    except CiE2eError:
        return True
    return False


def _forecast_unit(unit: Unit, specs: Path, extra: Mapping[str, float]) -> ForecastUnit:
    project = _project(unit)
    divided = unit.file in PACKED_ALONE
    serial = (project == PHONE_PROJECT or divided) and _is_serial(unit.file, specs)
    # An untimed unit costs what the planner weighed it, in milliseconds.
    seconds = unit.weight / 1000 if unit.seconds is None else unit.seconds
    return ForecastUnit(
        unit.file, project, seconds, len(unit.tests), serial, extra.get(unit.key, 0.0)
    )


def _report(argv: Sequence[str], root: Path) -> list[str]:
    arguments = _arguments(argv)
    extra = _extra(arguments.extra)
    times = read_times(root / "scripts" / "e2e_times.json")
    planned = shard_units(_listing(arguments.listing), times, arguments.shards)
    units = [unit for shard in planned for unit in shard]
    if all(unit.seconds is None for unit in units):
        raise ForecastError("no listed unit has a measured time")
    if unknown := sorted(set(extra) - {unit.key for unit in units}):
        raise ForecastError(f"--extra matches no listed unit: {unknown[0]!r}")
    specs = root / "web" / "e2e"
    setup = times.get(SETUP_KEY)
    seconds: list[float] = []
    for shard in planned:
        found = [_forecast_unit(unit, specs, extra) for unit in shard]
        if setup is None and any(unit.project == PHONE_PROJECT for unit in found):
            raise ForecastError(f"{SETUP_KEY} has no measured time")
        # Without a time there is no phone unit here, so no setup job either.
        seconds.append(shard_seconds(found, 0.0 if setup is None else setup))
    untimed = sorted(unit.key for unit in units if unit.seconds is None)
    return [
        *(f"shard {number}: {one / 60:.1f} min" for number, one in enumerate(seconds, 1)),
        f"slowest over average: {slowest_over_average(seconds):.2f}",
        *(f"no measured time: {name}" for name in untimed),
    ]


def main(argv: Sequence[str], *, root: Path = REPO_ROOT) -> int:
    try:
        lines = _report(argv, root)
    except (ForecastError, CiE2eError, E2eTimesError, OSError) as error:
        print(f"e2e_forecast: {error}", file=sys.stderr)
        return 1
    for line in lines:
        print(line)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))

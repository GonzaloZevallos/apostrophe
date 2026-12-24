"""E2e times (GH-1966): write the measured seconds of a full run of the e2e suite.

The suite is to be split across CI shards by measured time. Give the command the logs of one run:

    python -m scripts.e2e_times --run <id> <log> [<log> ...]

It replaces the whole of `scripts/e2e_times.json`: a `source` line naming the CI run and the
`seconds` of each key. A key is a spec file under `web/e2e`, and each test of `PACKED_ALONE` has
its own, `file › title`. A file adds up across shards, but a `*.setup.ts` file counts as its
largest shard. It refuses, and leaves the file as it was: shards that are not exactly 1 to M, a
shard whose tests are not its count, a test that never passed, a test other than a setup one in
two shards, a run with no result for a spec that the current file names and `web/e2e` still has,
and a log or a current file that it cannot read.

One limit: with no current JSON there is nothing to tell a selective run from a full one.

`read_log` only reports what one log says: it compares neither N with the results nor one shard
with another.

Every line loses the byte order mark, the ANSI codes and GitHub's prefix, in either download
format: job, step and timestamp separated by tabs (`gh run view --log`), or the timestamp alone
(the API). The job column never separates shards, as the API has none.

The lines read are those of Playwright's `list` reporter, run from `web/`:

    Running N tests using 3 workers, shard 1 of 4
        a header, which opens a shard. The suffix may be missing; the workers are discarded.
    e2e: shard N of M
        a marker, which numbers the next header. A header and a marker that disagree, two
        different markers before one header and a header with neither number are refused.
    <mark> <index> [project] › e2e/file.spec.ts:line:column › title (retry #n) (duration)
        a result. The mark is `✓` (passed), `✘` (failed) or `-` (skipped), and the project and
        the retry are optional. One leading `e2e/` is stripped from the file. `✓` and `✘` end
        in a duration in `ms`, `s`, `m` or `h`; any other, or none, is refused. A `-` line has
        no duration: a `(5s)` at its end belongs to the title.

Every other line is ignored: step lines (their index is `12.3`), failure headers, the flaky and
failed summaries, `[WebServer]` output, Vitest lines and the rest of the job.

Two limits of the text:

- A `✓` line that lost its duration and whose title ends in `(5s)` reads as 5 seconds.
- Playwright prints no header for a shard with 0 tests, so in a log with several shards the next,
  different marker is refused.
"""

from __future__ import annotations

import argparse
import json
import math
import os
import re
import sys
from collections.abc import Sequence, Set
from dataclasses import dataclass, replace
from pathlib import Path
from typing import Final, Literal, NoReturn

REPO_ROOT: Final = Path(__file__).resolve().parents[1]
SEPARATOR: Final = " › "
# The tests packed on their own, file to title prefix. Every other test adds up under its file.
PACKED_ALONE: Final = {"mobile.spec.ts": "phone standard at "}

_Status = Literal["passed", "failed", "skipped"]
# Project, file, line, column and title.
_Test = tuple[str, str, int, int, str]

_BOM: Final = "\ufeff"
_ANSI: Final = re.compile(r"\x1b\[[0-?]*[ -/]*[@-~]")
# `gh run view --log` puts the job and step columns before the timestamp; the API does not.
_GITHUB_PREFIX: Final = re.compile(
    r"^(?:[^\t]*\t[^\t]*\t)?\ufeff?[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}"
    r"(?:\.[0-9]+)?Z ?"
)
_HEADER: Final = re.compile(
    r"Running ([0-9]+) tests? using [0-9]+ workers?(?:, shard ([0-9]+) of ([0-9]+))?"
)
_MARKER: Final = re.compile(r"e2e: shard ([0-9]+) of ([0-9]+)")
# The path starts with a character that is neither a space nor `›`, so the spaces before it
# can be matched one way only and a long line stays cheap.
_RESULT: Final = re.compile(
    r"\s*([✓✘-])\s+[0-9]+\s+(?:\[([^\]]*)\] › )?([^\s›][^›]*?):([0-9]+):([0-9]+) › (.*)"
)
_STATUSES: Final[dict[str, _Status]] = {"✓": "passed", "✘": "failed", "-": "skipped"}
_RETRY: Final = re.compile(r"(.*) \(retry #([0-9]+)\)")
_TIMED: Final = re.compile(r"(.*) \(([0-9]+(?:\.[0-9]+)?)(ms|s|m|h)\)")
_SECONDS_PER: Final = {"ms": 0.001, "s": 1.0, "m": 60.0, "h": 3600.0}


class E2eTimesError(Exception):
    """Every refusal of this module."""


@dataclass(frozen=True)
class Result:
    status: _Status
    project: str
    file: str
    line: int
    column: int
    title: str
    retry: int
    seconds: float | None


@dataclass(frozen=True)
class Shard:
    number: int
    total: int
    tests: int
    results: tuple[Result, ...]


@dataclass(frozen=True)
class Combined:
    seconds: dict[str, float]
    retried: tuple[tuple[str, str], ...]
    """File and title of every test that was retried."""


def _clean(line: str) -> str:
    return _GITHUB_PREFIX.sub("", _ANSI.sub("", line.removesuffix("\r")))


def _split_duration(rest: str) -> tuple[str, float | None]:
    """What a `✓` or `✘` line prints before its duration, and the seconds, `None` if there is no
    valid duration. Then one trailing parenthesised group is dropped all the same, so that a
    refusal can name the test without quoting the value it rejects."""
    if timed := _TIMED.fullmatch(rest):
        return timed[1], float(timed[2]) * _SECONDS_PER[timed[3]]
    start = rest.rfind("(") if rest.endswith(")") else -1
    return (rest if start < 0 else rest[:start].rstrip()), None


def _result(found: re.Match[str], shard: Shard | None) -> Result:
    mark, project, path, line, column, rest = found.groups()
    status = _STATUSES[mark]
    # The reporter prints title, retry, duration, so they come off in the reverse order.
    head, seconds = (rest, None) if status == "skipped" else _split_duration(rest)
    retried = _RETRY.fullmatch(head)
    title, retry = (retried[1], int(retried[2])) if retried else (head, 0)
    where = f"shard {shard.number} of {shard.total}: " if shard else ""
    if not path.startswith("e2e/"):
        raise E2eTimesError(f"{where}a result path does not start with e2e/: {path}, {title}")
    file = path.removeprefix("e2e/")
    if shard is None:
        raise E2eTimesError(f"a result comes before any shard header: {file}, {title}")
    if status != "skipped" and seconds is None:
        raise E2eTimesError(f"{where}the duration is missing or not understood: {file}, {title}")
    return Result(status, project or "", file, int(line), int(column), title, retry, seconds)


def _shard(found: re.Match[str], marker: tuple[int, int] | None) -> Shard:
    """The shard a header opens, numbered by its suffix or by the pending marker."""
    tests = int(found[1])
    suffix = (int(found[2]), int(found[3])) if found[2] else None
    if suffix and marker and suffix != marker:
        raise E2eTimesError(
            f"the header says shard {suffix[0]} of {suffix[1]}, "
            f"the marker says shard {marker[0]} of {marker[1]}"
        )
    number = suffix or marker
    if number is None:
        raise E2eTimesError(f"a header of {tests} tests has no shard number: no suffix, no marker")
    return Shard(*number, tests, ())


def read_log(text: str) -> tuple[Shard, ...]:
    """The shards of one CI log, in order."""
    opened: list[tuple[Shard, list[Result]]] = []
    marker: tuple[int, int] | None = None
    for raw in text.removeprefix(_BOM).split("\n"):
        line = _clean(raw)
        if found := _MARKER.fullmatch(line):
            number = int(found[1]), int(found[2])
            if marker and marker != number:
                raise E2eTimesError(
                    f"two markers before one header: shard {marker[0]} of {marker[1]} "
                    f"and shard {number[0]} of {number[1]}"
                )
            marker = number
        elif found := _HEADER.fullmatch(line):
            opened.append((_shard(found, marker), []))
            marker = None
        elif found := _RESULT.fullmatch(line):
            shard, results = opened[-1] if opened else (None, [])
            results.append(_result(found, shard))
    return tuple(replace(shard, results=tuple(results)) for shard, results in opened)


def key_of(file: str, titles: Sequence[str]) -> str:
    """The key a test is timed under: its file, or file and title if it is packed on its own."""
    title = SEPARATOR.join(titles)
    prefix = PACKED_ALONE.get(file)
    alone = prefix is not None and title.startswith(prefix)
    return f"{file}{SEPARATOR}{title}" if alone else file


def file_of(key: str) -> str:
    return key.partition(SEPARATOR)[0]


def _seconds(value: object) -> float | None:
    """`value` as a number of seconds, or `None` if it is not a finite number."""
    if isinstance(value, bool) or not isinstance(value, int | float):
        return None
    try:
        seconds = float(value)
    except OverflowError:
        return None
    return seconds if math.isfinite(seconds) else None


def read_times(path: Path) -> dict[str, float]:
    """The `seconds` map of a times file. A missing file raises `FileNotFoundError`."""
    try:
        document: object = json.loads(path.read_bytes().decode("utf-8"))
    except FileNotFoundError:
        raise
    except OSError as error:
        raise E2eTimesError(f"{path}: cannot be read: {error.strerror}") from error
    except (ValueError, RecursionError) as error:
        raise E2eTimesError(f"{path}: is not JSON in UTF-8") from error
    found = document.get("seconds") if isinstance(document, dict) else None
    if not isinstance(found, dict):
        raise E2eTimesError(f"{path}: has no seconds map")
    times: dict[str, float] = {}
    for key, value in found.items():
        seconds = _seconds(value)
        if seconds is None:
            raise E2eTimesError(f"{path}: {key} does not have a number of seconds")
        times[str(key)] = seconds
    return times


def _check_shard_set(shards: Sequence[Shard]) -> None:
    if not shards:
        raise E2eTimesError("the logs hold no shard")
    totals = sorted({shard.total for shard in shards})
    if len(totals) > 1:
        listed = ", ".join(map(str, totals))
        raise E2eTimesError(f"the shards disagree on how many shards there are: {listed}")
    total = totals[0]
    numbers: set[int] = set()
    for shard in shards:
        if shard.number in numbers:
            raise E2eTimesError(f"shard {shard.number} of {total} appears twice")
        numbers.add(shard.number)
    expected = set(range(1, total + 1))
    if numbers != expected:
        wrong = [
            f"{what} {', '.join(map(str, sorted(found)))}"
            for what, found in (("missing", expected - numbers), ("unexpected", numbers - expected))
            if found
        ]
        raise E2eTimesError(f"the logs are not shards 1 to {total}: {'; '.join(wrong)}")


def _attempts(shard: Shard) -> dict[_Test, list[Result]]:
    """The attempts of each test of a shard, which must be as many tests as it declares."""
    tests: dict[_Test, list[Result]] = {}
    for result in shard.results:
        test = (result.project, result.file, result.line, result.column, result.title)
        tests.setdefault(test, []).append(result)
    if len(tests) != shard.tests:
        raise E2eTimesError(
            f"shard {shard.number} of {shard.total} declares {shard.tests} tests, "
            f"its results name {len(tests)}"
        )
    return tests


def _is_setup(file: str) -> bool:
    return file.endswith(".setup.ts")


def _outcome(shard: Shard, attempts: Sequence[Result]) -> float | None:
    """The seconds of the last passing attempt, or `None` for a skipped test."""
    passed = [result.seconds for result in attempts if result.status == "passed"]
    if passed:
        return passed[-1]
    if all(result.status == "skipped" for result in attempts):
        return None
    raise E2eTimesError(
        f"shard {shard.number} of {shard.total}: a test never passed: "
        f"{attempts[0].file}, {attempts[0].title}"
    )


def combine(shards: Sequence[Shard], required: Set[str]) -> Combined:
    """The seconds per key of one full run. `required` holds the spec files that must appear."""
    _check_shard_set(shards)
    # Per key, the seconds of each shard that timed it.
    times: dict[str, list[list[float]]] = {}
    ran_in: dict[_Test, int] = {}
    retried: set[tuple[str, str]] = set()
    seen: set[str] = set()
    for shard in shards:
        in_shard: dict[str, list[float]] = {}
        for test, attempts in _attempts(shard).items():
            _, file, _, _, title = test
            seen.add(file)
            first = ran_in.setdefault(test, shard.number)
            if first != shard.number and not _is_setup(file):
                raise E2eTimesError(
                    f"shards {first} and {shard.number} both hold the test {file}, {title}"
                )
            if any(result.retry for result in attempts):
                retried.add((file, title))
            seconds = _outcome(shard, attempts)
            if seconds is not None:
                in_shard.setdefault(key_of(file, (title,)), []).append(seconds)
        for key, found in in_shard.items():
            times.setdefault(key, []).append(found)
    if missing := required - seen:
        raise E2eTimesError(f"not a full run, no result for: {', '.join(sorted(missing))}")
    totals: dict[str, float] = {}
    for key, by_shard in times.items():
        # A setup file runs again in every shard that needs it: the largest run is its cost.
        if _is_setup(file_of(key)):
            total = max(map(math.fsum, by_shard))
        else:
            total = math.fsum(seconds for found in by_shard for seconds in found)
        if rounded := round(total, 3):
            totals[key] = rounded
    return Combined(totals, tuple(sorted(retried)))


class _Parser(argparse.ArgumentParser):
    """Refuses a bad argument as the module does, where `argparse` would exit 2."""

    def error(self, message: str) -> NoReturn:
        raise E2eTimesError(message)


def _arguments(argv: Sequence[str]) -> tuple[str, list[str]]:
    parser = _Parser(prog="python -m scripts.e2e_times", allow_abbrev=False)
    parser.add_argument("--run", required=True, help="the id of the CI run, digits only")
    parser.add_argument("logs", nargs="+", metavar="log", help="a CI log of that run")
    found = parser.parse_args(argv)
    run: str = found.run
    logs: list[str] = found.logs
    if not re.fullmatch("[0-9]+", run):
        raise E2eTimesError(f"--run must be digits only: {run!r}")
    return run, logs


def _shards_of(log: str) -> tuple[Shard, ...]:
    try:
        # As bytes: `read_text` would turn a lone `\r` into a line break.
        return read_log(Path(log).read_bytes().decode("utf-8"))
    except OSError as error:
        raise E2eTimesError(f"{log}: cannot be read: {error.strerror}") from error
    except UnicodeDecodeError as error:
        raise E2eTimesError(f"{log}: is not UTF-8") from error
    except E2eTimesError as error:
        raise E2eTimesError(f"{log}: {error}") from error


def _write(path: Path, run: str, seconds: dict[str, float]) -> None:
    """Replaces the times file in one step, so an interrupted write cannot truncate it."""
    document = {"source": f"CI run {run}", "seconds": dict(sorted(seconds.items()))}
    text = json.dumps(document, indent=2, ensure_ascii=False) + "\n"
    temporary = path.with_name(f"{path.name}.tmp")
    try:
        temporary.write_bytes(text.encode("utf-8"))
        os.replace(temporary, path)
    finally:
        temporary.unlink(missing_ok=True)


def _update(argv: Sequence[str], root: Path) -> list[str]:
    """Writes the times file under `root`; returns what there is to tell about it."""
    run, logs = _arguments(argv)
    shards = [shard for log in logs for shard in _shards_of(log)]
    target = root / "scripts" / "e2e_times.json"
    try:
        current = read_times(target)
    except FileNotFoundError:
        current = {}
    specs = root / "web" / "e2e"
    required = {file for file in map(file_of, current) if (specs / file).is_file()}
    combined = combine(shards, required)
    _write(target, run, combined.seconds)
    dropped = sorted(set(current) - set(combined.seconds))
    return [
        *(f"dropped: {name}" for name in dropped),
        *(f"retried: {file}, {title}" for file, title in combined.retried),
    ]


def main(argv: Sequence[str], *, root: Path = REPO_ROOT) -> int:
    try:
        report = _update(argv, root)
    except (E2eTimesError, OSError) as error:
        print(f"e2e_times: {error}", file=sys.stderr)
        return 1
    for line in report:
        print(line)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))

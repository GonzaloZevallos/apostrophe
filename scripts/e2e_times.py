"""E2e times (GH-1966): read one CI log of the e2e suite into shard records.

The suite is to be split across CI shards by measured time. This module has the reader,
`read_log`; the command that combines the logs of a run comes in the next part. `read_log` only
reports what one log says: it compares neither N with the results nor one shard with another.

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

import re
from dataclasses import dataclass, replace
from typing import Final, Literal

_Status = Literal["passed", "failed", "skipped"]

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

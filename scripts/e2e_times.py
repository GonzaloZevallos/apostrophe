"""E2e times (GH-1966): read one CI log of the e2e suite into shard records."""

from __future__ import annotations

import re
from dataclasses import dataclass, replace
from typing import Final, Literal

Status = Literal["passed", "failed", "skipped"]

BOM: Final = "﻿"
ANSI: Final = re.compile(r"\x1b\[[0-?]*[ -/]*[@-~]")
# `gh run view --log` puts the job and step columns before the timestamp; the API does not.
GITHUB_PREFIX: Final = re.compile(
    r"^(?:[^\t]*\t[^\t]*\t)?﻿?[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}"
    r"(?:\.[0-9]+)?Z ?"
)
HEADER: Final = re.compile(
    r"Running ([0-9]+) tests? using [0-9]+ workers?(?:, shard ([0-9]+) of ([0-9]+))?"
)
MARKER: Final = re.compile(r"e2e: shard ([0-9]+) of ([0-9]+)")
# The path starts with a character that is neither a space nor `›`, so the spaces before it
# can be matched one way only and a long line stays cheap.
RESULT: Final = re.compile(
    r"\s*([✓✘-])\s+[0-9]+\s+(?:\[([^\]]*)\] › )?([^\s›][^›]*?):([0-9]+):([0-9]+) › (.*)"
)
STATUS: Final[dict[str, Status]] = {"✓": "passed", "✘": "failed", "-": "skipped"}
RETRY: Final = re.compile(r"(.*) \(retry #([0-9]+)\)")
DURATION: Final = re.compile(r"([0-9]+(?:\.[0-9]+)?)(ms|s|m|h)")
SECONDS_PER: Final = {"ms": 0.001, "s": 1.0, "m": 60.0, "h": 3600.0}


@dataclass(frozen=True)
class Result:
    status: Status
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
    return GITHUB_PREFIX.sub("", ANSI.sub("", line.removesuffix("\r")))


def _result(found: re.Match[str]) -> Result:
    mark, project, path, line, column, rest = found.groups()
    seconds = None
    if mark != "-":
        rest, _, duration = rest.removesuffix(")").rpartition(" (")
        timed = DURATION.fullmatch(duration)
        if timed:
            seconds = float(timed[1]) * SECONDS_PER[timed[2]]
    retried = RETRY.fullmatch(rest)
    title, retry = (retried[1], int(retried[2])) if retried else (rest, 0)
    file = path.removeprefix("e2e/")
    return Result(
        STATUS[mark], project or "", file, int(line), int(column), title, retry, seconds
    )


def read_log(text: str) -> tuple[Shard, ...]:
    """The shards of one CI log, in order."""
    opened: list[tuple[Shard, list[Result]]] = []
    marker: tuple[int, int] | None = None
    for raw in text.removeprefix(BOM).split("\n"):
        line = _clean(raw)
        if found := MARKER.fullmatch(line):
            marker = int(found[1]), int(found[2])
        elif found := HEADER.fullmatch(line):
            number = (int(found[2]), int(found[3])) if found[2] else marker
            assert number
            marker = None
            opened.append((Shard(*number, int(found[1]), ()), []))
        elif found := RESULT.fullmatch(line):
            opened[-1][1].append(_result(found))
    return tuple(replace(shard, results=tuple(results)) for shard, results in opened)

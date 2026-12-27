"""E2e shards (GH-1957): split the suite by measured seconds and check what a shard ran.

Run from the repo root. `<listing>` is the output of `npx playwright test --list --reporter=json`
and `<results>` the `results.json` of the shard's run:

    python -m scripts.ci_e2e plan --shard N/M <listing>
        prints the Playwright test list (`--test-list`) of shard N of M.
    python -m scripts.ci_e2e verify --shard N/M <listing> <results>
        names every test the shard owed and did not run, and every test it ran and did not owe.

Both split the listing the same way, by the seconds in `scripts/e2e_times.json`, so what is owed
never comes from the results. Both exit 1 with a message on a refusal, and `verify` on a missing
or an extra test.

One reader takes both reports, and refuses a node with a shape it does not expect. It is strict
where `scripts/ci_flaky.py` is lenient: that one only reports, but here a skipped node would be a
test lost without a word.
"""

from __future__ import annotations

import argparse
import json
import re
import statistics
import sys
from collections.abc import Iterator, Mapping, Sequence
from dataclasses import dataclass
from pathlib import Path
from typing import Final, NoReturn

from scripts.ci_areas import pack
from scripts.e2e_times import (
    PACKED_ALONE,
    REPO_ROOT,
    SEPARATOR,
    E2eTimesError,
    file_of,
    is_setup,
    key_of,
    read_times,
)

# A serial group, however its mode is quoted.
_SERIAL: Final = re.compile(r"""describe\.serial|mode['"`]?\s*:\s*(['"`])serial\1""")


class CiE2eError(Exception):
    """Every refusal of this module."""


@dataclass(frozen=True)
class E2eTest:
    project: str
    file: str
    titles: tuple[str, ...]
    """The describe titles and the test title: the title of the file suite is not one of them."""


@dataclass(frozen=True)
class Unit:
    key: str
    file: str
    seconds: float | None
    """The measured seconds, `None` if the times have none."""
    weight: int
    tests: tuple[E2eTest, ...]


@dataclass(frozen=True)
class Difference:
    """What a shard's results lack, and what they hold that the shard did not owe."""

    missing: tuple[E2eTest, ...]
    extra: tuple[E2eTest, ...]


@dataclass(frozen=True)
class _Entry:
    """One `tests[]` entry of a spec, in a listing or in the results of a run."""

    test: E2eTest
    expected: str
    statuses: tuple[str, ...]


def _object(value: object, where: str) -> Mapping[str, object]:
    if not isinstance(value, dict):
        raise CiE2eError(f"{where}: a node is not an object")
    return value


def _array(node: Mapping[str, object], name: str, where: str) -> list[object]:
    value = node.get(name)
    if not isinstance(value, list):
        raise CiE2eError(f"{where}: a node has no list `{name}`")
    return value


def _string(node: Mapping[str, object], name: str, where: str) -> str:
    value = node.get(name)
    if not isinstance(value, str):
        raise CiE2eError(f"{where}: a node has no string `{name}`")
    return value


def _walk(
    suite: Mapping[str, object], file: str, titles: tuple[str, ...], where: str
) -> Iterator[_Entry]:
    """The entries below `suite`: its specs, then its child suites."""
    for raw in _array(suite, "specs", where):
        spec = _object(raw, where)
        path = (*titles, _string(spec, "title", where))
        declared = _string(spec, "file", where)
        if declared != file:
            # Playwright matches a test-list line against both, so no line could select it.
            raise CiE2eError(
                f"{where}: the test {SEPARATOR.join(path)} is declared in {declared} but listed "
                f"under {file}: declare the test in its spec file"
            )
        entries = _array(spec, "tests", where)
        if not entries:
            raise CiE2eError(f"{where}: a spec has an empty list `tests`")
        for raw_entry in entries:
            entry = _object(raw_entry, where)
            yield _Entry(
                E2eTest(_string(entry, "projectName", where), file, path),
                _string(entry, "expectedStatus", where),
                tuple(
                    _string(_object(result, where), "status", where)
                    for result in _array(entry, "results", where)
                ),
            )
    if "suites" in suite:
        for raw in _array(suite, "suites", where):
            child = _object(raw, where)
            below = (*titles, _string(child, "title", where))
            yield from _walk(child, file, below, where)


def _entries(document: Mapping[str, object], where: str) -> Iterator[_Entry]:
    """Every entry of a JSON report of Playwright, the listing or the results of a run."""
    for raw in _array(document, "suites", where):
        suite = _object(raw, where)
        yield from _walk(suite, _string(suite, "file", where), (), where)


def _listed(listing: object) -> list[E2eTest]:
    """The tests of a `--list` report, in listing order. A report with errors lists only what
    Playwright could load, so it is refused."""
    document = _object(listing, "listing")
    errors = document.get("errors")
    if not isinstance(errors, list):
        raise CiE2eError("listing: has no `errors` list")
    if errors:
        message = errors[0].get("message") if isinstance(errors[0], dict) else None
        if not isinstance(message, str) or not message:
            message = "Playwright reported an error with no message"
        raise CiE2eError(f"listing: {message}")
    return list(dict.fromkeys(entry.test for entry in _entries(document, "listing")))


def _name(test: E2eTest) -> str:
    """A test as its full line of a Playwright test list."""
    return SEPARATOR.join((f"[{test.project}]", test.file, *test.titles))


def _check_lines(tests: Sequence[E2eTest]) -> None:
    """Refuses the tests of a divided file that a full line each could not select one by one."""
    for test in tests:
        for title in test.titles:
            # Playwright splits a line on `›` and trims the parts, and leaves the empty title of
            # an anonymous describe out of the path.
            if not title or title != title.strip() or any(mark in title for mark in "›\n\r"):
                raise CiE2eError(
                    f"a line cannot hold a title of the test {_name(test)!r}: a title must not "
                    "be empty, hold › or a newline, or start or end with a space"
                )
    listed = frozenset(tests)
    for test in tests:
        for end in range(1, len(test.titles)):
            # A line selects whole title segments from the start, so never compare strings.
            shorter = E2eTest(test.project, test.file, test.titles[:end])
            if shorter in listed:
                raise CiE2eError(
                    f"the line of the test {_name(shorter)} would also select {_name(test)}"
                )


def check_not_serial(file: str, source: str) -> None:
    """Refuses a divided spec file whose source holds a serial group, which must run whole.

    The listing does not carry the serial mode, so the source is searched, comments included.
    The limit: a serial mode set by an imported helper is not seen."""
    if _SERIAL.search(source):
        raise CiE2eError(
            f"{file}: has a serial group (`describe.serial` or `mode: 'serial'`, comments "
            "included) and its tests are split across shards"
        )


def shard_units(
    listing: object, times: Mapping[str, float], shards: int
) -> tuple[tuple[Unit, ...], ...]:
    """The units of every shard, `listing` being the parsed `--list --reporter=json` report.

    A unit is a spec file, but each test of a `PACKED_ALONE` file that has its own key is one of
    its own. Times only weigh: they never decide which tests run."""
    if shards < 1:
        raise CiE2eError(f"there is no shard to plan: {shards}")
    # Playwright adds the setup tests itself wherever a test that depends on them runs.
    tests = [test for test in _listed(listing) if not is_setup(test.file)]
    if not tests:
        raise CiE2eError("the listing holds no test to split")
    _check_lines([test for test in tests if test.file in PACKED_ALONE])
    grouped: dict[str, list[E2eTest]] = {}
    for test in tests:
        grouped.setdefault(key_of(test.file, test.titles), []).append(test)
    if len(grouped) < shards:
        raise CiE2eError(f"cannot fill {shards} shards: the listing has {len(grouped)} units")
    known = [times[key] for key in grouped if key in times]
    median = statistics.median(known) if known else None
    units: dict[str, Unit] = {}
    for key, members in grouped.items():
        seconds = times.get(key)
        weighed = median if seconds is None else seconds
        # `pack` takes integers: milliseconds, and never zero.
        weight = 1 if weighed is None else max(1, round(weighed * 1000))
        units[key] = Unit(key, file_of(key), seconds, weight, tuple(members))
    packed = pack({key: unit.weight for key, unit in units.items()}, max_shards=shards)
    # `pack` sorts the names of a shard; the units go back to listing order.
    return tuple(
        tuple(unit for key, unit in units.items() if key in names)
        for names in map(frozenset, packed)
    )


def shard_lines(units: Sequence[Unit]) -> list[str]:
    """The Playwright test list of one shard: a line per project for a whole file, a full line
    per test for a divided one."""
    lines: list[str] = []
    for unit in units:
        if unit.file in PACKED_ALONE:
            lines += map(_name, unit.tests)
        else:
            lines += dict.fromkeys(
                SEPARATOR.join((f"[{test.project}]", unit.file)) for test in unit.tests
            )
    return lines


def _ran(entry: _Entry) -> bool:
    """Whether an entry of the results proves its test. Playwright writes an entry, and sometimes
    a `skipped` result, for a test it never ran."""
    if not entry.statuses:
        return False
    if entry.expected == "skipped":
        return True
    return any(status not in ("skipped", "interrupted") for status in entry.statuses)


def compare(owed: Sequence[Unit], results: object) -> Difference:
    """A shard's units against the parsed `results.json` of its run. A failed test ran: the exit
    status of Playwright reports failures. The setup tests are left out."""
    present: dict[E2eTest, bool] = {}
    for entry in _entries(_object(results, "results"), "results"):
        if not is_setup(entry.test.file):
            present[entry.test] = present.get(entry.test, False) or _ran(entry)
    expected = dict.fromkeys(test for unit in owed for test in unit.tests)
    return Difference(
        tuple(test for test in expected if not present.get(test, False)),
        tuple(test for test in present if test not in expected),
    )


class _Parser(argparse.ArgumentParser):
    """Refuses a bad argument as the module does, where `argparse` would exit 2."""

    def error(self, message: str) -> NoReturn:
        raise CiE2eError(message)


def _arguments(argv: Sequence[str]) -> argparse.Namespace:
    parser = _Parser(prog="python -m scripts.ci_e2e", allow_abbrev=False)
    commands = parser.add_subparsers(dest="command", required=True)
    for name in ("plan", "verify"):
        command = commands.add_parser(name, allow_abbrev=False)
        command.add_argument("--shard", required=True, help="N/M: shard N of M")
        command.add_argument("listing", help="the JSON of `playwright test --list`")
        if name == "verify":
            command.add_argument("results", help="the results.json of the shard's run")
    return parser.parse_args(argv)


def _shard(text: str) -> tuple[int, int]:
    """`N/M` as numbers."""
    if found := re.fullmatch("([0-9]+)/([0-9]+)", text):
        number, total = int(found[1]), int(found[2])
        if 1 <= number <= total:
            return number, total
    raise CiE2eError(f"--shard must be N/M with N from 1 to M: {text!r}")


def _document(path: str) -> object:
    try:
        document: object = json.loads(Path(path).read_bytes())
    except (ValueError, RecursionError) as error:
        raise CiE2eError(f"{path}: is not JSON") from error
    return document


def _check_sources(listing: object, specs: Path) -> None:
    """The serial check of every divided file the listing names."""
    listed = {test.file for test in _listed(listing)}
    for file in PACKED_ALONE:
        if file in listed:
            # The pattern is ASCII, so a byte that is not UTF-8 cannot hide it.
            check_not_serial(file, (specs / file).read_bytes().decode("utf-8", "replace"))


def _command(argv: Sequence[str], root: Path) -> int:
    arguments = _arguments(argv)
    number, total = _shard(arguments.shard)
    times = read_times(root / "scripts" / "e2e_times.json")
    listing = _document(arguments.listing)
    if arguments.command == "plan":
        _check_sources(listing, root / "web" / "e2e")
    units = shard_units(listing, times, total)[number - 1]
    if arguments.command == "plan":
        for line in shard_lines(units):
            print(line)
        return 0
    found = compare(units, _document(arguments.results))
    for what, tests in (("missing", found.missing), ("extra", found.extra)):
        for test in tests:
            print(f"ci_e2e: {what}: {_name(test)}", file=sys.stderr)
    return 1 if found.missing or found.extra else 0


def main(argv: Sequence[str], *, root: Path = REPO_ROOT) -> int:
    try:
        return _command(argv, root)
    except (CiE2eError, E2eTimesError, OSError) as error:
        print(f"ci_e2e: {error}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))

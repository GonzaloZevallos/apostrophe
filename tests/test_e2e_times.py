"""`scripts/e2e_times.py`: the reader of one CI log of the e2e suite, the keys, the combining
of a run's shards and the command that writes the times file."""

from __future__ import annotations

import json
import os
from pathlib import Path
from typing import Literal

import pytest

from scripts.e2e_times import (
    Combined,
    E2eTimesError,
    Result,
    Shard,
    combine,
    file_of,
    key_of,
    main,
    read_log,
    read_times,
)

FIXTURES = Path(__file__).parent / "fixtures"


def _fixture(name: str) -> str:
    return (FIXTURES / name).read_bytes().decode("utf-8")


def test_reads_the_api_download() -> None:
    rules = "expensesTitleRow.spec.ts"
    assert read_log(_fixture("e2e_log_api.txt")) == (
        Shard(
            number=1,
            total=4,
            tests=4,
            results=(
                Result(
                    "passed",
                    "mobile-setup",
                    "mobile.setup.ts",
                    11,
                    1,
                    "seed the mobile server",
                    0,
                    3.9,
                ),
                Result(
                    "passed",
                    "mobile",
                    "chartsSpike.spec.ts",
                    90,
                    3,
                    "the manifest readers › finds a non-entry chunk two chunks share",
                    0,
                    0.006,
                ),
                Result(
                    "failed", "mobile", rules, 131, 1, "a tap on the back lands on Analysis", 0, 1.6
                ),
                Result(
                    "skipped",
                    "",
                    "phone/invented.spec.ts",
                    7,
                    3,
                    "waits for the sheet (5s)",
                    0,
                    None,
                ),
            ),
        ),
    )


def test_reads_the_run_view_download() -> None:
    spec = "layoutRules.spec.ts"
    assert read_log(_fixture("e2e_log_run_view.txt")) == (
        Shard(
            number=2,
            total=4,
            tests=2,
            results=(
                Result(
                    "passed",
                    "mobile",
                    spec,
                    110,
                    1,
                    "the fixture page fails with exactly the layout rules",
                    0,
                    1.7,
                ),
                Result("passed", "mobile", spec, 119, 3, "raw-control: a bare textarea", 1, 0.525),
            ),
        ),
    )


def _header(suffix: str = ", shard 1 of 4", tests: str = "2 tests") -> str:
    return f"Running {tests} using 3 workers{suffix}"


def _marker(number: int, total: int = 4) -> str:
    return f"e2e: shard {number} of {total}"


def _line(rest: str = "a title (1.2s)", mark: str = "✓", path: str = "e2e/a.spec.ts") -> str:
    return f"  {mark}  1 [mobile] › {path}:3:5 › {rest}"


def _read(*lines: str) -> tuple[Shard, ...]:
    return read_log("\n".join(lines))


def _refusal(*lines: str) -> str:
    with pytest.raises(E2eTimesError) as refused:
        _read(*lines)
    return str(refused.value)


@pytest.mark.parametrize(
    ("header", "tests"),
    [
        ("Running 1 test using 1 worker, shard 1 of 4", 1),
        ("Running 2 tests using 2 workers, shard 1 of 4", 2),
        ("Running 1 test using 3 workers, shard 1 of 4", 1),
        ("Running 7 tests using 1 worker, shard 1 of 4", 7),
    ],
)
def test_reads_any_test_and_worker_count(header: str, tests: int) -> None:
    assert _read(header) == (Shard(1, 4, tests, ()),)


@pytest.mark.parametrize(
    "lines",
    [
        (_marker(1), _header("")),
        (_marker(1), _marker(1), _header("")),
        (_marker(1), _header()),
    ],
    ids=["marker", "repeated-marker", "marker-and-header-agree"],
)
def test_takes_the_shard_from_the_marker_or_the_header(lines: tuple[str, ...]) -> None:
    assert _read(*lines) == (Shard(1, 4, 2, ()),)


def test_refuses_a_header_that_gets_no_number() -> None:
    refused = _refusal(_header(""), _marker(1))

    assert refused == "a header of 2 tests has no shard number: no suffix, no marker"


def test_reads_several_shards_of_one_log() -> None:
    shards = _read(
        _marker(1),
        _header(""),
        _line("first (1s)"),
        _header(", shard 3 of 4", "1 test"),
        _line("second (2s)"),
        _marker(4),
        _header(""),
        _marker(2),
    )

    assert [(shard.number, shard.tests) for shard in shards] == [(1, 2), (3, 1), (4, 2)]
    assert [[result.title for result in shard.results] for shard in shards] == [
        ["first"],
        ["second"],
        [],
    ]


def test_a_header_uses_up_its_marker() -> None:
    refused = _refusal(_marker(1), _header(""), _header("", "5 tests"))

    assert refused == "a header of 5 tests has no shard number: no suffix, no marker"


@pytest.mark.parametrize(("number", "total"), [(2, 4), (1, 5)], ids=["number", "total"])
def test_refuses_a_header_and_a_marker_that_disagree(number: int, total: int) -> None:
    refused = _refusal(_marker(number, total), _header())

    assert refused == f"the header says shard 1 of 4, the marker says shard {number} of {total}"


@pytest.mark.parametrize(("number", "total"), [(2, 4), (1, 5)], ids=["number", "total"])
def test_refuses_two_different_markers_before_a_header(number: int, total: int) -> None:
    refused = _refusal(_marker(1), _marker(number, total), _header(""))

    assert refused == f"two markers before one header: shard 1 of 4 and shard {number} of {total}"


@pytest.mark.parametrize("mark", ["✓", "✘", "-"])
def test_refuses_a_result_before_any_header(mark: str) -> None:
    refused = _refusal(_marker(1), _line(mark=mark), _header())

    title = "a title (1.2s)" if mark == "-" else "a title"
    assert refused == f"a result comes before any shard header: a.spec.ts, {title}"


def test_refuses_a_path_without_e2e() -> None:
    before = _refusal(_line(path="src/a.spec.ts"))
    after = _refusal(_header(), _line(path="a.spec.ts"))

    assert before == "a result path does not start with e2e/: src/a.spec.ts, a title"
    assert after == "shard 1 of 4: a result path does not start with e2e/: a.spec.ts, a title"


def test_strips_one_leading_e2e_and_keeps_the_subfolder() -> None:
    shard = _read(_header(), _line(path="e2e/e2e/phone/a.spec.ts"))[0]

    assert shard.results[0].file == "e2e/phone/a.spec.ts"


@pytest.mark.parametrize(
    ("duration", "seconds"),
    [("897ms", 0.897), ("0ms", 0), ("2.5s", 2.5), ("1.5m", 90), ("2.0h", 7200)],
)
@pytest.mark.parametrize("mark", ["✓", "✘"])
def test_converts_each_unit_to_seconds(mark: str, duration: str, seconds: float) -> None:
    shard = _read(_header(), _line(f"a title ({duration})", mark))[0]

    assert shard.results[0].seconds == pytest.approx(seconds)


@pytest.mark.parametrize(
    ("rest", "title", "retry", "seconds"),
    [
        ("title (retry #1) (1.2s)", "title", 1, 1.2),
        ("title (dark) (1.2s)", "title (dark)", 0, 1.2),
        ("title (retry #1) (retry #2) (1.2s)", "title (retry #1)", 2, 1.2),
    ],
)
def test_removes_the_duration_and_then_one_retry(
    rest: str, title: str, retry: int, seconds: float
) -> None:
    result = _read(_header(), _line(rest))[0].results[0]

    assert (result.title, result.retry, result.seconds) == (title, retry, seconds)


@pytest.mark.parametrize(
    ("rest", "title", "retry"),
    [
        ("title (5s)", "title (5s)", 0),
        ("title (5s) (retry #1)", "title (5s)", 1),
        ("title", "title", 0),
    ],
)
def test_a_skipped_line_never_yields_a_duration(rest: str, title: str, retry: int) -> None:
    result = _read(_header(), _line(rest, "-"))[0].results[0]

    assert (result.status, result.title, result.retry, result.seconds) == (
        "skipped",
        title,
        retry,
        None,
    )


@pytest.mark.parametrize(
    "rest",
    [
        "a title (2.0d)",
        "a title (-)",
        "a title (1.2.3s)",
        "a title (1.s)",
        "a title (.5s)",
        "a title (5 s)",
        "a title (dark)",
        "a title (٥s)",
        "a title(2.0d)",
        "a title (retry #1) (2.0d)",
        "a title (retry #1)",
        "a title",
    ],
)
@pytest.mark.parametrize("mark", ["✓", "✘"])
def test_refuses_a_duration_it_does_not_understand(mark: str, rest: str) -> None:
    refused = _refusal(_header(), _line(rest, mark))

    assert refused == "shard 1 of 4: the duration is missing or not understood: a.spec.ts, a title"


IGNORED = [
    "  ✓  12.3 [mobile] › e2e/a.spec.ts:3:5 › a step line (2ms)",
    "  1) [mobile] › e2e/a.spec.ts:3:5 › a failure header ────",
    "    [mobile] › e2e/a.spec.ts:3:5 › a title of the flaky summary ────",
    "  1 flaky",
    "  2 failed",
    "  4 passed (17.2m)",
    "[WebServer] INFO:     Application startup complete.",
    "[WebServer]   ✓    1 [mobile] › e2e/a.spec.ts:3:5 › printed by the server (1s)",
    " ✓ src/a.test.ts (3 tests) 12ms",
    "   ✓ a vitest case  305ms",
    " ✓ src/a.test.ts > a group > a case 1s",
    "✓ built in 368ms",
    '\x1b[36;1mecho "e2e: shard 2 of 4"\x1b[0m',
    "  e2e: shard 2 of 4",
    "e2e: shard 2 of 4 is next",
    "> Running 2 tests using 3 workers, shard 2 of 4",
]


def test_ignores_every_other_line() -> None:
    assert _read(*IGNORED, _marker(1), *IGNORED, _header(""), *IGNORED) == (Shard(1, 4, 2, ()),)


@pytest.mark.parametrize(
    "prefix",
    [
        "2026-12-24T05:09:47.7871595Z ",
        "\ufeff2026-12-24T05:09:47Z ",
        "a job (1)\tRun a step\t2026-12-24T05:09:47.7871595Z ",
        "a job (1)\tUNKNOWN STEP\t\ufeff2026-12-24T05:09:47.7871595Z ",
    ],
)
def test_strips_the_byte_order_mark_and_github_prefix(prefix: str) -> None:
    lines = [f"{prefix}{line}\r\n" for line in (_header(), _line())]

    for text in ("".join(lines), "\ufeff" + "".join(lines)):
        assert [result.title for result in read_log(text)[0].results] == ["a title"]


def test_keeps_a_title_that_holds_a_line_separator() -> None:
    shard = _read(_header(), _line("one two\x0cthree (1s)"))[0]

    assert shard.results[0].title == "one two\x0cthree"


@pytest.mark.parametrize(
    "lines",
    [
        (_line("a title (7.5d)"),),
        (_header(), _line("a title (7.5d)")),
        (_header(), _line("a title (7.5d)", path="a.spec.ts")),
    ],
    ids=["before-a-header", "bad-duration", "bad-path"],
)
def test_a_refusal_never_quotes_the_line_or_the_duration(lines: tuple[str, ...]) -> None:
    refused = _refusal(*(f"2026-12-24T05:09:47.7871595Z {line}" for line in lines))

    assert "a title" in refused
    assert "a.spec.ts" in refused
    for quoted in ("✓", "[mobile]", ":3:5", "7.5d", "2026-12-24"):
        assert quoted not in refused


PHONE = "phone standard at 375x812, claro"


@pytest.mark.parametrize(
    ("file", "titles", "key"),
    [
        ("mobile.spec.ts", (PHONE,), f"mobile.spec.ts › {PHONE}"),
        (
            "mobile.spec.ts",
            ("phone standard at 375x812", "claro"),
            "mobile.spec.ts › phone standard at 375x812 › claro",
        ),
        ("mobile.spec.ts", ("the sheet", PHONE), "mobile.spec.ts"),
        ("cobroHoja.spec.ts", (PHONE,), "cobroHoja.spec.ts"),
    ],
    ids=["one-title", "several-titles", "prefix-not-first", "file-not-declared"],
)
def test_keys_only_the_declared_tests_on_their_own(
    file: str, titles: tuple[str, ...], key: str
) -> None:
    assert key_of(file, titles) == key


@pytest.mark.parametrize(
    "key", ["mobile.spec.ts", "mobile.spec.ts › phone standard at 375x812 › claro"]
)
def test_takes_the_file_of_either_kind_of_key(key: str) -> None:
    assert file_of(key) == "mobile.spec.ts"


def _json(folder: Path, content: str | bytes) -> Path:
    path = folder / "e2e_times.json"
    path.write_bytes(content.encode("utf-8") if isinstance(content, str) else content)
    return path


def test_reads_the_seconds_of_a_spec_that_does_not_exist(tmp_path: Path) -> None:
    path = _json(tmp_path, '{"seconds": {"gone.spec.ts": 2, "mobile.spec.ts › a": 1.5}}')

    assert read_times(path) == {"gone.spec.ts": 2.0, "mobile.spec.ts › a": 1.5}


def test_lets_a_missing_times_file_through(tmp_path: Path) -> None:
    with pytest.raises(FileNotFoundError):
        read_times(tmp_path / "e2e_times.json")


@pytest.mark.parametrize(
    ("content", "why"),
    [
        ("{", "is not JSON in UTF-8"),
        (b"\xff", "is not JSON in UTF-8"),
        ("[" * 100_000, "is not JSON in UTF-8"),
        ("[]", "has no seconds map"),
        ("{}", "has no seconds map"),
        ('{"seconds": []}', "has no seconds map"),
        ('{"seconds": {"a.spec.ts": "1"}}', "a.spec.ts does not have a number of seconds"),
        ('{"seconds": {"a.spec.ts": true}}', "a.spec.ts does not have a number of seconds"),
        ('{"seconds": {"a.spec.ts": NaN}}', "a.spec.ts does not have a number of seconds"),
        ('{"seconds": {"a.spec.ts": -Infinity}}', "a.spec.ts does not have a number of seconds"),
        (
            '{"seconds": {"a.spec.ts": 1' + "0" * 400 + "}}",
            "a.spec.ts does not have a number of seconds",
        ),
    ],
    ids=[
        "cut",
        "not-utf-8",
        "too-deep",
        "list",
        "no-seconds",
        "seconds-list",
        "text",
        "boolean",
        "nan",
        "infinity",
        "too-large",
    ],
)
def test_refuses_a_malformed_times_file(tmp_path: Path, content: str | bytes, why: str) -> None:
    path = _json(tmp_path, content)

    with pytest.raises(E2eTimesError) as refused:
        read_times(path)

    assert str(refused.value) == f"{path}: {why}"


def test_refuses_an_unreadable_times_file(tmp_path: Path) -> None:
    with pytest.raises(E2eTimesError) as refused:
        read_times(tmp_path)

    assert str(refused.value) == f"{tmp_path}: cannot be read: Is a directory"


PHONE_STANDARD = (
    "mobile.spec.ts › phone standard at 320x568, claro",
    "mobile.spec.ts › phone standard at 320x568, oscuro",
    "mobile.spec.ts › phone standard at 375x812, claro",
    "mobile.spec.ts › phone standard at 375x812, oscuro",
    "mobile.spec.ts › phone standard at 430x932, claro",
    "mobile.spec.ts › phone standard at 430x932, oscuro",
    "mobile.spec.ts › phone standard at 246x437, claro",
    "mobile.spec.ts › phone standard at 246x437, oscuro",
)


def _faults(times: dict[str, float]) -> list[str]:
    """What the committed times file must not have."""
    return [
        *(f"not above 0: {key}" for key, seconds in times.items() if seconds <= 0),
        *(f"no time: {key}" for key in PHONE_STANDARD if key not in times),
    ]


def test_faults_a_time_of_zero_or_less_and_a_missing_phone_standard_test(tmp_path: Path) -> None:
    times = {**dict.fromkeys(PHONE_STANDARD[1:], 1.0), "a.spec.ts": 0, "b.spec.ts": -1}
    path = _json(tmp_path, json.dumps({"seconds": times}))

    assert _faults(read_times(path)) == [
        "not above 0: a.spec.ts",
        "not above 0: b.spec.ts",
        "no time: mobile.spec.ts › phone standard at 320x568, claro",
    ]


def test_the_committed_times_file_times_every_phone_standard_test() -> None:
    committed = Path(__file__).resolve().parents[1] / "scripts" / "e2e_times.json"

    assert _faults(read_times(committed)) == []


def _result(
    file: str = "a.spec.ts",
    title: str = "a title",
    seconds: float | None = 1.0,
    status: Literal["passed", "failed", "skipped"] = "passed",
    retry: int = 0,
    line: int = 3,
    project: str = "mobile",
) -> Result:
    if status == "skipped":
        seconds = None
    return Result(status, project, file, line, 5, title, retry, seconds)


def _shards(*results: tuple[Result, ...]) -> tuple[Shard, ...]:
    """A complete run, one shard per group of results, each declaring its distinct tests."""
    return tuple(
        Shard(
            number,
            len(results),
            len({(r.project, r.file, r.line, r.column, r.title) for r in found}),
            found,
        )
        for number, found in enumerate(results, start=1)
    )


def _not_combined(shards: tuple[Shard, ...], required: frozenset[str] = frozenset()) -> str:
    with pytest.raises(E2eTimesError) as refused:
        combine(shards, required)
    return str(refused.value)


@pytest.mark.parametrize(
    ("numbers", "why"),
    [
        ((), "the logs hold no shard"),
        (((1, 4), (1, 4), (2, 5)), "the shards disagree on how many shards there are: 4, 5"),
        (((1, 2), (2, 2), (1, 2)), "shard 1 of 2 appears twice"),
        (((2, 4), (4, 4)), "the logs are not shards 1 to 4: missing 1, 3"),
        (((1, 2), (2, 2), (3, 2)), "the logs are not shards 1 to 2: unexpected 3"),
    ],
    ids=["none", "totals", "repeated", "missing", "beyond"],
)
def test_refuses_an_incomplete_set_of_shards(
    numbers: tuple[tuple[int, int], ...], why: str
) -> None:
    shards = tuple(Shard(number, total, 0, ()) for number, total in numbers)

    assert _not_combined(shards) == why


@pytest.mark.parametrize("declared", [1, 3])
def test_refuses_a_shard_whose_tests_are_not_its_count(declared: int) -> None:
    results = (_result(title="one"), _result(title="one", retry=1), _result(title="two"))

    refused = _not_combined((Shard(1, 1, declared, results),))

    assert refused == f"shard 1 of 1 declares {declared} tests, its results name 2"


def test_times_the_last_passing_attempt_and_reports_the_retry() -> None:
    attempts = (
        _result(status="failed", seconds=9.0),
        _result(seconds=2.0, retry=1),
        _result(seconds=3.0, retry=2),
    )

    assert combine(_shards(attempts), frozenset()) == Combined(
        {"a.spec.ts": 3.0}, (("a.spec.ts", "a title"),)
    )


def test_counts_a_skipped_test_and_records_no_time() -> None:
    results = (_result(title="skipped", status="skipped"), _result(title="run", seconds=2.0))

    assert combine(_shards(results), frozenset()) == Combined({"a.spec.ts": 2.0}, ())


@pytest.mark.parametrize(
    "attempts",
    [("failed",), ("failed", "failed"), ("failed", "skipped")],
    ids=["once", "twice", "then-skipped"],
)
def test_refuses_a_test_that_never_passed(
    attempts: tuple[Literal["failed", "skipped"], ...],
) -> None:
    results = tuple(_result(status=status, retry=retry) for retry, status in enumerate(attempts))

    refused = _not_combined(_shards(results))

    assert refused == "shard 1 of 1: a test never passed: a.spec.ts, a title"


@pytest.mark.parametrize("status", ["passed", "skipped"])
def test_refuses_the_same_test_in_two_shards(
    status: Literal["passed", "skipped"],
) -> None:
    test = (_result(status=status),)

    refused = _not_combined(_shards(test, test))

    assert refused == "shards 1 and 2 both hold the test a.spec.ts, a title"


def test_takes_the_largest_shard_of_a_setup_file() -> None:
    def seed(title: str, seconds: float) -> Result:
        return _result("mobile.setup.ts", title, seconds, project="mobile-setup")

    shards = _shards((seed("one", 2.0), seed("two", 3.0)), (seed("one", 4.0), seed("two", 0.5)))

    assert combine(shards, frozenset()).seconds == {"mobile.setup.ts": 5.0}


def test_adds_a_file_across_shards_and_keeps_phone_cells_apart() -> None:
    spec = "mobile.spec.ts"
    shards = _shards(
        (_result(spec, "a sheet", 1.0), _result(spec, PHONE, 7.0)),
        (_result(spec, "a modal", 2.0, line=9),),
    )

    assert combine(shards, frozenset()).seconds == {spec: 3.0, f"{spec} › {PHONE}": 7.0}


def test_rounds_each_total_and_then_drops_zeros() -> None:
    results = (
        _result("a.spec.ts", "one", 0.0004),
        _result("a.spec.ts", "two", 0.0004, line=9),
        _result("b.spec.ts", "one", 0.0004),
        _result("c.spec.ts", "one", 0.0),
        _result("d.spec.ts", "one", 1.23456),
    )

    assert combine(_shards(results), frozenset()).seconds == {
        "a.spec.ts": 0.001,
        "d.spec.ts": 1.235,
    }


def test_refuses_a_run_that_is_not_full() -> None:
    required = frozenset({"c.spec.ts", "a.spec.ts", "b.spec.ts"})

    refused = _not_combined(_shards((_result(),)), required)

    assert refused == "not a full run, no result for: b.spec.ts, c.spec.ts"


def test_sees_a_file_whose_tests_were_all_skipped() -> None:
    results = (_result("b.spec.ts", status="skipped"),)

    assert combine(_shards(results), frozenset({"b.spec.ts"})) == Combined({}, ())


OLD = '{"source": "CI run 1", "seconds": {"a.spec.ts": 9}}'


def _tree(root: Path, current: str | bytes | None = OLD, specs: tuple[str, ...] = ()) -> Path:
    """A repository under `root` with these specs on disk; the path of its times file."""
    (root / "scripts").mkdir()
    (root / "web" / "e2e").mkdir(parents=True)
    for spec in specs:
        (root / "web" / "e2e" / spec).write_bytes(b"")
    if current is not None:
        _json(root / "scripts", current)
    return root / "scripts" / "e2e_times.json"


def _log(root: Path, number: int, total: int, *lines: str, tests: int | None = None) -> str:
    """A CI log of one shard, which declares as many tests as it has lines unless told."""
    declared = f"{len(lines) if tests is None else tests} tests"
    path = root / f"shard{number}of{total}.log"
    path.write_bytes(
        "\n".join([_header(f", shard {number} of {total}", declared), *lines]).encode()
    )
    return str(path)


def _refused(root: Path, capsys: pytest.CaptureFixture[str], argv: list[str]) -> str:
    """What `main` says on stderr when it refuses, having left the tree as it was."""
    target = root / "scripts" / "e2e_times.json"
    before = target.read_bytes() if target.is_file() else None

    assert main(argv, root=root) == 1

    assert (target.read_bytes() if target.is_file() else None) == before
    assert [path.name for path in (root / "scripts").iterdir() if path != target] == []
    out, err = capsys.readouterr()
    assert out == ""
    assert "Traceback" not in err
    return err


def test_writes_the_whole_map_sorted_with_one_entry_per_line(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    target = _tree(tmp_path, None, ("never_run.spec.ts",))
    first = _log(
        tmp_path,
        1,
        2,
        _line("z (1234.56ms)", path="e2e/z.spec.ts"),
        _line(f"{PHONE} (7s)", path="e2e/mobile.spec.ts"),
        _line("brief (0.4ms)", path="e2e/brief.spec.ts"),
    )
    second = _log(tmp_path, 2, 2, _line("a sheet (1.6s)", path="e2e/mobile.spec.ts"))
    no_shard = tmp_path / "other.log"
    no_shard.write_bytes(b"another job\n")

    assert main(["--run", "42", second, str(no_shard), first], root=tmp_path) == 0

    assert (
        target.read_bytes()
        == (
            "{\n"
            '  "source": "CI run 42",\n'
            '  "seconds": {\n'
            '    "mobile.spec.ts": 1.6,\n'
            f'    "mobile.spec.ts › {PHONE}": 7.0,\n'
            '    "z.spec.ts": 1.235\n'
            "  }\n"
            "}\n"
        ).encode()
    )
    assert [path.name for path in target.parent.iterdir()] == [target.name]
    assert capsys.readouterr() == ("", "")


def test_prints_the_dropped_keys_and_the_retried_tests(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    current = (
        '{"seconds": {"gone.spec.ts": 4, "skipped.spec.ts": 3, "a.spec.ts": 9, '
        '"mobile.spec.ts › phone standard at 1x1": 2}}'
    )
    target = _tree(tmp_path, current, ("a.spec.ts", "skipped.spec.ts", "mobile.spec.ts"))
    log = _log(
        tmp_path,
        1,
        1,
        _line("a title (retry #1) (2s)"),
        _line("later", "-", "e2e/skipped.spec.ts"),
        _line("a sheet (1s)", path="e2e/mobile.spec.ts"),
    )

    assert main(["--run", "7", log], root=tmp_path) == 0

    assert read_times(target) == {"a.spec.ts": 2.0, "mobile.spec.ts": 1.0}
    assert capsys.readouterr() == (
        "dropped: gone.spec.ts\n"
        "dropped: mobile.spec.ts › phone standard at 1x1\n"
        "dropped: skipped.spec.ts\n"
        "retried: a.spec.ts, a title\n",
        "",
    )


@pytest.mark.parametrize(
    ("number", "total", "tests", "why"),
    [
        (1, 1, 2, "shard 1 of 1 declares 2 tests, its results name 1"),
        (1, 2, None, "the logs are not shards 1 to 2: missing 2"),
        (1, 1, None, "not a full run, no result for: b.spec.ts"),
    ],
    ids=["wrong-count", "missing-shard", "selective-run"],
)
def test_a_run_that_does_not_add_up_leaves_the_file_alone(
    tmp_path: Path,
    capsys: pytest.CaptureFixture[str],
    number: int,
    total: int,
    tests: int | None,
    why: str,
) -> None:
    _tree(tmp_path, '{"seconds": {"a.spec.ts": 9, "b.spec.ts": 1}}', ("a.spec.ts", "b.spec.ts"))
    log = _log(tmp_path, number, total, _line(), tests=tests)

    assert _refused(tmp_path, capsys, ["--run", "7", log]) == f"e2e_times: {why}\n"


def test_refuses_logs_without_any_shard(tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> None:
    target = _tree(tmp_path, None)
    log = tmp_path / "other.log"
    log.write_bytes(b"another job\n")

    refused = _refused(tmp_path, capsys, ["--run", "7", str(log)])

    assert refused == "e2e_times: the logs hold no shard\n"
    assert not target.exists()


def test_refuses_a_malformed_current_file(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    target = _tree(tmp_path, "{")

    refused = _refused(tmp_path, capsys, ["--run", "7", _log(tmp_path, 1, 1, _line())])

    assert refused == f"e2e_times: {target}: is not JSON in UTF-8\n"


def test_refuses_an_unreadable_current_file(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    target = _tree(tmp_path, None)
    target.mkdir()

    assert main(["--run", "7", _log(tmp_path, 1, 1, _line())], root=tmp_path) == 1

    assert capsys.readouterr() == ("", f"e2e_times: {target}: cannot be read: Is a directory\n")
    assert [path.name for path in target.parent.iterdir()] == [target.name]


@pytest.mark.parametrize(
    ("content", "why"),
    [
        (None, "cannot be read: No such file or directory"),
        (b"a secret line \xff", "is not UTF-8"),
        (
            b"Running 1 test using 1 worker, shard 1 of 1\n  \xe2\x9c\x93  1 e2e/a.spec.ts:3:5 "
            b"\xe2\x80\xba a title (2.0d)",
            "shard 1 of 1: the duration is missing or not understood: a.spec.ts, a title",
        ),
    ],
    ids=["missing", "undecodable", "refused-by-the-reader"],
)
def test_refuses_a_log_it_cannot_read(
    tmp_path: Path, capsys: pytest.CaptureFixture[str], content: bytes | None, why: str
) -> None:
    _tree(tmp_path)
    log = tmp_path / "run.log"
    if content is not None:
        log.write_bytes(content)

    refused = _refused(tmp_path, capsys, ["--run", "7", str(log)])

    assert refused == f"e2e_times: {log}: {why}\n"


@pytest.mark.parametrize(
    ("options", "why"),
    [
        ([], "the following arguments are required: --run"),
        (["--run", ""], "--run must be digits only: ''"),
        (["--run", "12a"], "--run must be digits only: '12a'"),
        (["--run", "²"], "--run must be digits only: '²'"),
        (["--run"], "argument --run: expected one argument"),
        (["--ru", "7"], "the following arguments are required: --run"),
        (["--run", "7", "--merge"], "unrecognized arguments: --merge"),
    ],
    ids=["no-run", "empty", "letters", "superscript", "no-value", "abbreviation", "unknown"],
)
def test_refuses_a_bad_argument(
    tmp_path: Path, capsys: pytest.CaptureFixture[str], options: list[str], why: str
) -> None:
    _tree(tmp_path)
    log = _log(tmp_path, 1, 1, _line())

    assert _refused(tmp_path, capsys, [log, *options]) == f"e2e_times: {why}\n"


def test_refuses_a_command_without_a_log(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    _tree(tmp_path)

    refused = _refused(tmp_path, capsys, ["--run", "7"])

    assert refused == "e2e_times: the following arguments are required: log\n"


def test_help_is_not_a_refusal(capsys: pytest.CaptureFixture[str]) -> None:
    with pytest.raises(SystemExit) as left:
        main(["--help"])

    assert left.value.code == 0
    assert "--run" in capsys.readouterr().out


def test_a_failed_write_keeps_the_old_file(
    tmp_path: Path, capsys: pytest.CaptureFixture[str], monkeypatch: pytest.MonkeyPatch
) -> None:
    _tree(tmp_path, '{"seconds": {"gone.spec.ts": 9}}')
    log = _log(tmp_path, 1, 1, _line())

    def interrupted(source: Path, target: Path) -> None:
        raise OSError(28, "No space left on device")

    monkeypatch.setattr(os, "replace", interrupted)

    refused = _refused(tmp_path, capsys, ["--run", "7", log])

    assert refused == "e2e_times: [Errno 28] No space left on device\n"

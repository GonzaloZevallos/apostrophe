"""`scripts/e2e_times.py`: the reader of one CI log of the e2e suite."""

from __future__ import annotations

from pathlib import Path

import pytest

from scripts.e2e_times import E2eTimesError, Result, Shard, read_log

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

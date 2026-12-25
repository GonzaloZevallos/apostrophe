"""`scripts/e2e_forecast.py`: the wall time of one e2e shard, the ratio of a split and the
command that reports both."""

from __future__ import annotations

import json
import statistics
from collections.abc import Mapping
from pathlib import Path

import pytest

from scripts.e2e_forecast import (
    STARTUP_SECONDS,
    ForecastUnit,
    main,
    shard_seconds,
    slowest_over_average,
)


def _phone(name: str, seconds: float, tests: int = 1, *, serial: bool = False) -> ForecastUnit:
    return ForecastUnit(name, "mobile", seconds, tests, serial)


def _desktop(name: str, seconds: float, project: str = "secure-origin") -> ForecastUnit:
    return ForecastUnit(name, project, seconds, 1, False)


def _jobs(units: list[ForecastUnit], setup: float = 0.0) -> float:
    """The forecast without the constant for build and server start."""
    return shard_seconds(units, setup) - STARTUP_SECONDS


def test_phase_two_starts_only_when_all_of_phase_one_has_ended() -> None:
    # Two workers are free at 0, but the phone test waits for the 100 s file.
    units = [_phone("phone", 5.0), _desktop("long", 100.0)]

    assert _jobs(units, setup=2.0) == pytest.approx(105.0)


def test_each_job_goes_to_the_first_free_worker_in_listing_order() -> None:
    # 10, 10, 10 and then 100 on the worker free at 10. Longest first would end at 100.
    units = [_desktop(name, 10.0) for name in "abc"] + [_desktop("d", 100.0)]

    assert _jobs(units) == pytest.approx(110.0)


def test_desktop_files_queue_by_project_and_then_by_listing() -> None:
    # Queued as 30, 10, 10 (secure-origin) then 50: it starts at 10. Listing order would end at 50.
    units = [
        _desktop("uy", 50.0, "phone-country-uy"),
        _desktop("a", 30.0),
        _desktop("b", 10.0),
        _desktop("c", 10.0),
    ]

    assert _jobs(units) == pytest.approx(60.0)


def test_each_test_of_a_phone_file_is_a_job() -> None:
    assert _jobs([_phone("many", 90.0, tests=9)]) == pytest.approx(30.0)


def test_a_serial_phone_file_is_one_job() -> None:
    assert _jobs([_phone("chain", 90.0, tests=9, serial=True)]) == pytest.approx(90.0)


def test_a_shard_without_phone_units_has_no_setup_job() -> None:
    units = [_desktop("a", 10.0)]

    assert _jobs(units, setup=50.0) == pytest.approx(10.0)


def test_the_setup_is_the_first_job_of_phase_one() -> None:
    # The setup takes the first worker, so phase one ends with it at 100. Queued last: 121.
    units = [_phone("phone", 3.0, tests=3), *(_desktop(name, 20.0) for name in "abc")]

    assert _jobs(units, setup=100.0) == pytest.approx(101.0)


def test_extra_seconds_lengthen_their_unit_only() -> None:
    units = [_desktop("a", 10.0), ForecastUnit("b", "secure-origin", 20.0, 1, False, extra=15.0)]
    phone = ForecastUnit("p", "mobile", 30.0, 3, False, extra=6.0)

    assert _jobs(units) == pytest.approx(35.0)
    # Spread evenly over the three tests of the file.
    assert _jobs([phone]) == pytest.approx(12.0)


def test_the_ratio_is_the_slowest_shard_over_the_average() -> None:
    assert slowest_over_average([300.0, 100.0, 100.0, 100.0]) == pytest.approx(2.0)


# The split of CI run 51514560130, written out: never read from the times or the planner. Every
# file is in the order of a `--list` report. A `mobile` file: its seconds, its tests as that
# report counts them, and whether it is serial.
_Phones = tuple[tuple[str, float, int, bool], ...]
_Files = tuple[tuple[str, float], ...]

_CELLS: _Phones = tuple(
    (f"phone standard at {size}, {theme}", 324.0 if size == "246x437" else 330.0, 1, False)
    for size in ("320x568", "375x812", "430x932", "246x437")
    for theme in ("claro", "oscuro")
)
_PHONES_1: _Phones = (
    ("chartsSpike", 4.2, 7, True),
    ("confirmLayer", 30.3, 16, False),
    ("expensesTitleRow", 15.7, 12, False),
    ("homeDateLine", 4.6, 4, False),
    ("layoutRules", 31.7, 58, False),
    *_CELLS,
    ("mobile", 4.7, 2, False),
    ("saleDetailFigure", 15.9, 16, False),
    ("soldFigureSplit", 2.1, 2, False),
)
_PHONES_2: _Phones = (("mobile", 45.3, 43, False), ("productPage", 15.1, 12, False))
_DESKTOP_2: _Files = (
    ("analysis", 37.3),
    ("archivadas", 19.4),
    ("barFit", 11.8),
    ("bulkBasis", 7.6),
    ("catalog", 7.7),
    ("chromeHelpers", 25.3),
    ("clientesCobrar", 18.0),
    ("cobroHoja", 161.1),
)
# Its first attempt failed, and the job ran it again.
_RETRIED_2 = ("chromeHelpers", 162.0)
_DESKTOP_3: _Files = (
    ("cobroModal", 23.9),
    ("consoleCollector", 0.6),
    ("customers", 21.4),
    ("customerSheet", 10.9),
    ("customersTitleRow", 1.2),
    ("customerTypes", 11.1),
    ("expenseSheet", 10.0),
    ("flow", 10.6),
    ("fonts", 0.3),
    ("giftedFigureNarrow", 24.8),
    ("inicioCobrar", 10.3),
    ("insets", 14.8),
    ("install", 0.4),
    ("leaveWithBack", 7.0),
    ("navigation", 29.0),
    ("offlineBanner", 6.9),
    ("onboarding", 12.0),
    ("owedSummary", 4.5),
    ("panel", 7.6),
    ("passwords", 16.7),
    ("paymentMethods", 6.5),
    ("payments", 9.0),
    ("phoneChrome", 16.4),
    ("pinnedCatalog", 5.2),
    ("pressed", 90.8),
    ("priceModal", 10.7),
    ("productsHeader", 3.1),
    ("productsSearch", 5.7),
    ("sales", 28.6),
    ("scrollOnNavigate", 21.9),
)
_DESKTOP_4: _Files = (
    ("settings", 23.4),
    ("sharedControls", 17.9),
    ("sheetHeader", 46.2),
    ("signIn", 38.9),
    ("soldFigureNarrow", 31.5),
    ("stockEntrySheet", 11.2),
    ("stockSegment", 7.0),
    ("tapBudget", 54.1),
    ("theme", 12.8),
    ("toastRecorder", 26.3),
    ("typeBadge", 5.4),
    ("varietiesAutoSelect", 9.0),
    ("varietySheet", 26.2),
    ("ventasPhone", 12.0),
    ("ventasTelefono", 20.0),
    ("withdrawalReasons", 6.1),
    ("withdrawals", 12.0),
    ("withdrawalSheet", 12.4),
)
_OTHER_PROJECTS_4: tuple[tuple[str, float, str], ...] = (
    ("phoneCountry", 5.6, "phone-country-uy"),
    ("datesEnUs", 3.2, "dates-en-us"),
    ("catalogInsecureOrigin", 3.7, "insecure-origin"),
)


def _run_51514560130() -> list[tuple[list[ForecastUnit], float]]:
    """The units and the setup seconds of each shard of the run."""
    retried, extra = _RETRIED_2
    second = [_phone(*phone[:3], serial=phone[3]) for phone in _PHONES_2]
    second += [
        ForecastUnit(name, "secure-origin", seconds, 1, False, extra if name == retried else 0.0)
        for name, seconds in _DESKTOP_2
    ]
    fourth = [_desktop(name, seconds) for name, seconds in _DESKTOP_4]
    fourth += [_desktop(*other) for other in _OTHER_PROJECTS_4]
    return [
        ([_phone(*phone[:3], serial=phone[3]) for phone in _PHONES_1], 3.9),
        (second, 6.4),
        ([_desktop(name, seconds) for name, seconds in _DESKTOP_3], 0.0),
        (fourth, 0.0),
    ]


# The `npm run e2e` step of each shard of the run.
_MEASURED = (1034.0, 254.0, 191.0, 147.0)


def test_the_forecast_of_a_measured_run_is_close_to_its_step_times() -> None:
    forecasts = [shard_seconds(units, setup) for units, setup in _run_51514560130()]

    for forecast, measured in zip(forecasts, _MEASURED, strict=True):
        assert abs(forecast - measured) <= max(60.0, 0.15 * measured), forecasts
    assert forecasts.index(max(forecasts)) == _MEASURED.index(max(_MEASURED))


def test_the_constant_is_the_median_of_what_the_model_misses_without_it() -> None:
    missed = [
        measured - (shard_seconds(units, setup) - STARTUP_SECONDS)
        for (units, setup), measured in zip(_run_51514560130(), _MEASURED, strict=True)
    ]

    assert STARTUP_SECONDS == round(statistics.median(missed))


# Project and title of each test, under its file, in listing order.
Listed = Mapping[str, tuple[tuple[str, str], ...]]


def _tests(project: str, *titles: str) -> tuple[tuple[str, str], ...]:
    return tuple((project, title) for title in titles)


LISTED: Listed = {
    "chain.spec.ts": _tests("mobile", "one", "two", "three"),
    "many.spec.ts": _tests("mobile", "a", "b", "c", "d", "e", "f"),
    "mobile.spec.ts": _tests("mobile", "phone standard at 1=1", "walk one", "walk two"),
    "desk.spec.ts": _tests("secure-origin", "a desk"),
    "new.spec.ts": _tests("secure-origin", "a new one"),
}
CELL = "mobile.spec.ts › phone standard at 1=1"
# `new.spec.ts` has no time: the planner weighs it as the median of the others, 540.
TIMES = {
    "chain.spec.ts": 540.0,
    "many.spec.ts": 720.0,
    "mobile.spec.ts": 600.0,
    CELL: 180.0,
    "desk.spec.ts": 240.0,
    "mobile.setup.ts": 60.0,
}
SOURCES = {
    "chain.spec.ts": "test.describe.configure({ mode: 'serial' })",
    "many.spec.ts": "test('a', () => {})",
    "mobile.spec.ts": "test('walk one', () => {})",
}


def _listing(listed: Listed) -> dict[str, object]:
    suites = [
        {
            "title": file,
            "file": file,
            "specs": [
                {
                    "title": title,
                    "file": file,
                    "tests": [{"projectName": project, "expectedStatus": "passed", "results": []}],
                }
                for project, title in tests
            ],
        }
        for file, tests in listed.items()
    ]
    return {"suites": suites, "errors": []}


def _root(
    tmp_path: Path,
    listed: Listed = LISTED,
    times: Mapping[str, float] = TIMES,
    sources: Mapping[str, str] = SOURCES,
) -> str:
    """A repository under `tmp_path`; the path of its listing."""
    (tmp_path / "scripts").mkdir()
    (tmp_path / "scripts" / "e2e_times.json").write_text(json.dumps({"seconds": dict(times)}))
    (tmp_path / "web" / "e2e").mkdir(parents=True)
    for file, source in sources.items():
        (tmp_path / "web" / "e2e" / file).write_text(source)
    listing = tmp_path / "listing.json"
    listing.write_text(json.dumps(_listing(listed)))
    return str(listing)


def test_the_command_forecasts_each_shard_of_the_planner(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    listing = _root(tmp_path)

    assert main(["--extra", "desk.spec.ts=600", listing, "2"], root=tmp_path) == 0

    # The planner gives shard 1 many, new and the phone cell: new takes 540 s of phase 1, then
    # six jobs of 120 s and the cell end at 420. Shard 2 has chain, the walk and desk: desk takes
    # 240 + 600 s of phase 1, then the serial chain ends at 540, after two walk jobs of 300.
    # With 17 s each: 977 s and 1397 s.
    printed = capsys.readouterr()
    assert printed.out.splitlines() == [
        "shard 1: 16.3 min",
        "shard 2: 23.3 min",
        "slowest over average: 1.18",
        "no measured time: new.spec.ts",
    ]
    assert printed.err == ""


def _refused(argv: list[str], root: Path, capsys: pytest.CaptureFixture[str]) -> str:
    """The reason of a refusal, which prints nothing else."""
    assert main(argv, root=root) == 1
    printed = capsys.readouterr()
    assert printed.out == ""
    assert printed.err.startswith("e2e_forecast: ")
    return printed.err


@pytest.mark.parametrize(
    ("arguments", "reason"),
    [
        ([], "the following arguments are required: listing, shards"),
        (["{listing}", "two"], "argument shards: invalid int value: 'two'"),
        (["{listing}", "2", "--slow"], "unrecognized arguments: --slow"),
        (["{listing}", "0"], "there is no shard to plan: 0"),
        (["{listing}", "9"], "cannot fill 9 shards: the listing has 6 units"),
        (["absent.json", "2"], "No such file or directory: 'absent.json'"),
        (["--extra", "desk.spec.ts", "{listing}", "2"], "--extra must be KEY=SECONDS"),
        (
            ["--extra", "desk.spec.ts=1", "--extra", "new.spec.ts=1", "{listing}", "2"],
            "--extra is taken once",
        ),
        (
            ["--extra", "gone.spec.ts=1", "{listing}", "2"],
            "--extra matches no listed unit: 'gone.spec.ts'",
        ),
        *(
            (
                ["--extra", f"desk.spec.ts={text}", "{listing}", "2"],
                f"--extra seconds must be a finite number above 0: '{text}'",
            )
            for text in ("0", "-1", "nan", "inf", "soon", "")
        ),
    ],
)
def test_the_command_refuses_bad_arguments(
    tmp_path: Path, capsys: pytest.CaptureFixture[str], arguments: list[str], reason: str
) -> None:
    listing = _root(tmp_path)
    argv = [listing if argument == "{listing}" else argument for argument in arguments]

    assert reason in _refused(argv, tmp_path, capsys)


@pytest.mark.parametrize(
    ("content", "reason"),
    [
        (b"not json", "is not JSON"),
        (b"\xff", "is not JSON"),
        (b'{"suites": [], "errors": [{"message": "a spec does not load"}]}', "does not load"),
    ],
)
def test_the_command_refuses_a_listing_it_cannot_read(
    tmp_path: Path, capsys: pytest.CaptureFixture[str], content: bytes, reason: str
) -> None:
    listing = _root(tmp_path)
    Path(listing).write_bytes(content)

    assert reason in _refused([listing, "2"], tmp_path, capsys)


def test_the_command_refuses_a_times_file_without_seconds(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    listing = _root(tmp_path)
    (tmp_path / "scripts" / "e2e_times.json").write_text("{}")

    assert "has no seconds map" in _refused([listing, "2"], tmp_path, capsys)


@pytest.mark.parametrize(
    ("listed", "times", "sources", "reason"),
    [
        (
            {**LISTED, "odd.spec.ts": _tests("webkit", "odd")},
            TIMES,
            SOURCES,
            "odd.spec.ts: the model does not know the project webkit",
        ),
        (
            {
                **LISTED,
                "both.spec.ts": (("secure-origin", "one"), ("insecure-origin", "one")),
            },
            TIMES,
            SOURCES,
            "both.spec.ts: its tests are in more than one project: insecure-origin, secure-origin",
        ),
        (LISTED, {"mobile.setup.ts": 60.0}, SOURCES, "no listed unit has a measured time"),
        (
            LISTED,
            {key: value for key, value in TIMES.items() if key != "mobile.setup.ts"},
            SOURCES,
            "mobile.setup.ts has no measured time",
        ),
        (
            LISTED,
            TIMES,
            {**SOURCES, "mobile.spec.ts": "test.describe.serial('walk', () => {})"},
            "mobile.spec.ts: has a serial group",
        ),
        (
            LISTED,
            TIMES,
            {file: source for file, source in SOURCES.items() if file != "chain.spec.ts"},
            "No such file or directory",
        ),
    ],
    ids=["project", "two-projects", "untimed", "no-setup", "serial-packed-alone", "no-source"],
)
def test_the_command_refuses_a_suite_it_cannot_forecast(
    tmp_path: Path,
    capsys: pytest.CaptureFixture[str],
    listed: Listed,
    times: Mapping[str, float],
    sources: Mapping[str, str],
    reason: str,
) -> None:
    listing = _root(tmp_path, listed, times, sources)

    assert reason in _refused([listing, "2"], tmp_path, capsys)


def test_a_shard_without_phone_units_needs_no_setup_time(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    listed = {"desk.spec.ts": LISTED["desk.spec.ts"]}
    listing = _root(tmp_path, listed, {"desk.spec.ts": 43.0}, {})

    assert main([listing, "1"], root=tmp_path) == 0

    assert capsys.readouterr().out.splitlines() == [
        "shard 1: 1.0 min",
        "slowest over average: 1.00",
    ]


def test_extra_seconds_never_change_the_split_and_a_high_ratio_is_not_a_failure(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    listing = _root(tmp_path)

    # A title holds `=`: the key ends at the last one. Packed with these seconds the cell would
    # be alone on a shard; it stays with many and new, whose phone phase it lengthens to 6420.
    assert main(["--extra", f"{CELL}=6000", listing, "2"], root=tmp_path) == 0

    assert capsys.readouterr().out.splitlines() == [
        "shard 1: 116.3 min",
        "shard 2: 13.3 min",
        "slowest over average: 1.79",
        "no measured time: new.spec.ts",
    ]

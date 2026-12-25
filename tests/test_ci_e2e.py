"""`scripts/ci_e2e.py`: the units of every e2e shard, the test list of a shard, the serial check,
the comparison of a shard with its results and the `plan` and `verify` commands."""

from __future__ import annotations

import json
import re
from collections.abc import Sequence
from pathlib import Path

import pytest

from scripts.ci_e2e import (
    CiE2eError,
    Difference,
    E2eTest,
    Unit,
    check_not_serial,
    compare,
    main,
    shard_lines,
    shard_units,
)
from scripts.e2e_times import read_times

TIMES = Path(__file__).resolve().parents[1] / "scripts" / "e2e_times.json"

# Project, file and title path.
Listed = tuple[str, str, tuple[str, ...]]


def _entry(project: str, expected: str = "passed", *statuses: str) -> dict[str, object]:
    return {
        "projectName": project,
        "expectedStatus": expected,
        "results": [{"status": status} for status in statuses],
    }


def _spec(file: str, title: str, *entries: dict[str, object]) -> dict[str, object]:
    return {"title": title, "file": file, "tests": list(entries)}


def _node(file: str, title: str, paths: Sequence[tuple[str, tuple[str, ...]]]) -> dict[str, object]:
    """One suite as the JSON reporter writes it from `web/`: a spec per project, never merged."""
    specs = [
        _spec(file, titles[0], _entry(project)) for project, titles in paths if len(titles) == 1
    ]
    children: dict[str, list[tuple[str, tuple[str, ...]]]] = {}
    for project, titles in paths:
        if len(titles) > 1:
            children.setdefault(titles[0], []).append((project, titles[1:]))
    node: dict[str, object] = {"title": title, "file": file, "specs": specs}
    if children:
        node["suites"] = [_node(file, child, below) for child, below in children.items()]
    return node


def _listing(*tests: Listed) -> dict[str, object]:
    """A `--list` report: one suite per file, merged across projects."""
    files: dict[str, list[tuple[str, tuple[str, ...]]]] = {}
    for project, file, titles in tests:
        files.setdefault(file, []).append((project, titles))
    return {"suites": [_node(file, file, paths) for file, paths in files.items()], "errors": []}


PHONES = tuple(
    ("mobile", "mobile.spec.ts", (f"phone standard at {size}, {theme}",))
    for size in ("246x437", "320x568", "375x812", "430x932")
    for theme in ("claro", "oscuro")
)
SETUP: Listed = ("mobile-setup", "mobile.setup.ts", ("seed the mobile server",))
FULL: tuple[Listed, ...] = (
    SETUP,
    *PHONES,
    ("mobile", "mobile.spec.ts", ("the walk", "rejects a screen")),
    ("mobile", "mobile.spec.ts", ("the walk", "rejects a screen twice")),
    ("mobile", "mobile.spec.ts", ("the guard", "the walk", "rejects a screen")),
    ("mobile", "homeDateLine.spec.ts", ("the date line",)),
    ("secure-origin", "sales.spec.ts", ("a sale", "is saved")),
    ("secure-origin", "sales.spec.ts", ("a sale", "with a gift", "is saved")),
    ("secure-origin", "sales.spec.ts", ("a sale is saved",)),
    ("secure-origin", "helpers/deep.spec.ts", ("a helper",)),
    ("secure-origin", "both.spec.ts", ("in two projects",)),
    ("secure-origin", "both.spec.ts", ("a group", "also in both")),
    ("phone-country-uy", "both.spec.ts", ("in two projects",)),
    ("phone-country-uy", "both.spec.ts", ("a group", "also in both")),
)
REDUCED: tuple[Listed, ...] = (SETUP, PHONES[3], FULL[9], FULL[11], FULL[14], FULL[19])


def _selected(lines: Sequence[str], listed: Sequence[Listed]) -> list[Listed]:
    """What Playwright's `loadTestList` selects: whole title segments from the start."""
    found: list[Listed] = []
    for line in lines:
        project, file, *titles = [part.strip() for part in line.split("›")]
        assert project.startswith("[") and project.endswith("]")
        found += [
            test
            for test in listed
            if test[:2] == (project[1:-1], file) and list(test[2][: len(titles)]) == titles
        ]
    return found


@pytest.mark.parametrize(("listed", "shards"), [(FULL, 4), (FULL, 1), (REDUCED, 4), (REDUCED, 2)])
def test_every_listed_test_is_selected_by_exactly_one_shard(
    listed: tuple[Listed, ...], shards: int
) -> None:
    planned = shard_units(_listing(*listed), {}, shards)
    assert len(planned) == shards
    selected = [test for units in planned for test in _selected(shard_lines(units), listed)]
    assert sorted(selected) == sorted(test for test in listed if test != SETUP)


def test_a_whole_file_is_a_line_per_project_and_a_divided_file_a_line_per_test() -> None:
    listing = _listing(
        SETUP,
        PHONES[0],
        ("mobile", "mobile.spec.ts", ("the walk", "rejects a screen")),
        ("secure-origin", "both.spec.ts", ("one",)),
        ("phone-country-uy", "both.spec.ts", ("one",)),
        ("secure-origin", "both.spec.ts", ("two",)),
    )
    (units,) = shard_units(listing, {}, 1)
    assert [unit.key for unit in units] == [
        "mobile.spec.ts › phone standard at 246x437, claro",
        "mobile.spec.ts",
        "both.spec.ts",
    ]
    assert shard_lines(units) == [
        "[mobile] › mobile.spec.ts › phone standard at 246x437, claro",
        "[mobile] › mobile.spec.ts › the walk › rejects a screen",
        "[secure-origin] › both.spec.ts",
        "[phone-country-uy] › both.spec.ts",
    ]


def test_one_spec_with_several_entries_reads_as_one_test_per_project() -> None:
    spec = _spec("both.spec.ts", "one", _entry("secure-origin"), _entry("phone-country-uy"))
    listing = {
        "suites": [{"title": "both.spec.ts", "file": "both.spec.ts", "specs": [spec]}],
        "errors": [],
    }
    ((unit,),) = shard_units(listing, {}, 1)
    assert [test.project for test in unit.tests] == ["secure-origin", "phone-country-uy"]


def test_a_unit_with_no_time_weighs_the_median_of_the_listed_units_that_have_one() -> None:
    files = ("a.spec.ts", "b.spec.ts", "c.spec.ts", "d.spec.ts")
    listing = _listing(SETUP, *(("secure-origin", file, ("one",)) for file in files))
    times = {
        "a.spec.ts": 1.0,
        "b.spec.ts": 3.0,
        "c.spec.ts": 10.0,
        "gone.spec.ts": 900.0,
        "mobile.setup.ts": 900.0,
    }
    (units,) = shard_units(listing, times, 1)
    assert [(unit.file, unit.seconds, unit.weight) for unit in units] == [
        ("a.spec.ts", 1.0, 1000),
        ("b.spec.ts", 3.0, 3000),
        ("c.spec.ts", 10.0, 10000),
        ("d.spec.ts", None, 3000),
    ]


@pytest.mark.parametrize("times", [{}, {"gone.spec.ts": 5.0}])
def test_with_no_listed_time_every_unit_weighs_the_same(times: dict[str, float]) -> None:
    (units,) = shard_units(_listing(*FULL), times, 1)
    assert {(unit.seconds, unit.weight) for unit in units} == {(None, 1)}


def test_a_time_too_small_to_round_still_weighs() -> None:
    ((unit,),) = shard_units(_listing(FULL[14]), {"sales.spec.ts": 0.0001}, 1)
    assert unit.weight == 1


def test_the_committed_times_put_two_phone_cells_in_each_of_four_shards() -> None:
    times = read_times(TIMES)
    listed: list[Listed] = []
    for key in times:
        file, _, title = key.partition(" › ")
        project = "mobile-setup" if file.endswith(".setup.ts") else "mobile"
        listed.append((project, file, (title or "another test",)))
    planned = shard_units(_listing(*listed), times, 4)
    cells = [sum(" › phone standard at " in unit.key for unit in units) for units in planned]
    assert cells == [2, 2, 2, 2]


def test_a_text_prefix_that_is_not_a_segment_prefix_is_accepted() -> None:
    listed: tuple[Listed, ...] = (
        ("mobile", "mobile.spec.ts", ("the walk",)),
        ("mobile", "mobile.spec.ts", ("the walk twice",)),
        ("mobile", "mobile.spec.ts", ("the walk again", "once")),
    )
    (units,) = shard_units(_listing(*listed), {}, 1)
    assert _selected(shard_lines(units), listed) == list(listed)


def test_the_same_path_in_two_projects_of_a_divided_file_is_accepted() -> None:
    listed: tuple[Listed, ...] = (
        ("mobile", "mobile.spec.ts", ("the walk",)),
        ("other", "mobile.spec.ts", ("the walk",)),
    )
    (units,) = shard_units(_listing(*listed), {}, 1)
    assert _selected(shard_lines(units), listed) == list(listed)


def _refused(listing: object, message: str, shards: int = 1) -> None:
    with pytest.raises(CiE2eError, match=re.escape(message)):
        shard_units(listing, {}, shards)


@pytest.mark.parametrize("title", ["", "a › b", "a ›", "a\nb", "a\rb", " a", "a "])
@pytest.mark.parametrize("depth", ["describe", "test"])
def test_a_title_a_line_cannot_hold_is_refused_in_a_divided_file(title: str, depth: str) -> None:
    titles = (title, "one") if depth == "describe" else ("group", title)
    listing = _listing(("mobile", "mobile.spec.ts", titles))
    name = " › ".join(("[mobile]", "mobile.spec.ts", *titles))
    _refused(listing, f"a line cannot hold a title of the test {name!r}")


@pytest.mark.parametrize("title", ["", "a › b", " a"])
def test_a_whole_file_takes_any_title(title: str) -> None:
    ((unit,),) = shard_units(_listing(("p", "a.spec.ts", (title, "one"))), {}, 1)
    assert shard_lines((unit,)) == ["[p] › a.spec.ts"]


def test_a_path_that_is_a_segment_prefix_of_another_is_refused() -> None:
    listing = _listing(
        ("mobile", "mobile.spec.ts", ("the walk",)),
        ("mobile", "mobile.spec.ts", ("the walk", "once")),
    )
    _refused(
        listing,
        "the line of the test [mobile] › mobile.spec.ts › the walk would also select "
        "[mobile] › mobile.spec.ts › the walk › once",
    )


@pytest.mark.parametrize("shards", [2, 3, 9])
def test_fewer_units_than_shards_is_refused_the_same_for_every_shard(shards: int) -> None:
    _refused(_listing(FULL[14]), f"cannot fill {shards} shards: the listing has 1 units", shards)


def test_no_shard_at_all_is_refused() -> None:
    _refused(_listing(FULL[14]), "there is no shard to plan: 0", 0)


@pytest.mark.parametrize("listed", [(), (SETUP,)])
def test_a_listing_with_no_test_to_split_is_refused(listed: tuple[Listed, ...]) -> None:
    _refused(_listing(*listed), "the listing holds no test to split")


@pytest.mark.parametrize(
    ("errors", "message"),
    [
        ([{"message": "SyntaxError: in a spec"}], "listing: SyntaxError: in a spec"),
        ([{"location": {}}], "listing: Playwright reported an error with no message"),
        (["boom"], "listing: Playwright reported an error with no message"),
        (None, "listing: has no `errors` list"),
        ({}, "listing: has no `errors` list"),
    ],
)
def test_a_listing_with_errors_is_refused_before_it_is_found_empty(
    errors: object, message: str
) -> None:
    _refused({"suites": [], "errors": errors}, message)


def test_a_listing_without_errors_is_refused() -> None:
    _refused({"suites": _listing(FULL[14])["suites"]}, "listing: has no `errors` list")


def _one_suite(**changes: object) -> dict[str, object]:
    suite = {"title": "a.spec.ts", "file": "a.spec.ts", "specs": [], **changes}
    return {"suites": [suite], "errors": []}


def _one_spec(**changes: object) -> dict[str, object]:
    return _one_suite(specs=[{**_spec("a.spec.ts", "one", _entry("p")), **changes}])


def _one_entry(**changes: object) -> dict[str, object]:
    return _one_spec(tests=[{**_entry("p"), **changes}])


@pytest.mark.parametrize(
    ("listing", "message"),
    [
        ([], "a node is not an object"),
        ({"errors": []}, "a node has no list `suites`"),
        ({"suites": [1], "errors": []}, "a node is not an object"),
        (_one_suite(file=None), "a node has no string `file`"),
        (_one_suite(specs=None), "a node has no list `specs`"),
        (_one_suite(specs=["x"]), "a node is not an object"),
        (_one_suite(suites={}), "a node has no list `suites`"),
        (_one_suite(suites=[{"specs": []}]), "a node has no string `title`"),
        (_one_spec(title=1), "a node has no string `title`"),
        (_one_spec(file=None), "a node has no string `file`"),
        (_one_spec(tests=None), "a node has no list `tests`"),
        (_one_spec(tests=[]), "a spec has an empty list `tests`"),
        (_one_spec(tests=[None]), "a node is not an object"),
        (_one_entry(projectName=None), "a node has no string `projectName`"),
        (_one_entry(expectedStatus=None), "a node has no string `expectedStatus`"),
        (_one_entry(results=None), "a node has no list `results`"),
        (_one_entry(results=[1]), "a node is not an object"),
        (_one_entry(results=[{}]), "a node has no string `status`"),
    ],
)
def test_a_node_of_an_unexpected_shape_is_refused(listing: object, message: str) -> None:
    _refused(listing, f"listing: {message}")


@pytest.mark.parametrize("suite", ["a.spec.ts", "a.setup.ts"])
def test_a_spec_declared_outside_the_file_of_its_suite_is_refused(suite: str) -> None:
    spec = _spec("helpers/shared.ts", "one", _entry("p"))
    node = {"title": suite, "file": suite, "specs": [], "suites": [{"title": "g", "specs": [spec]}]}
    _refused(
        {"suites": [node], "errors": []},
        f"listing: the test g › one is declared in helpers/shared.ts but listed under {suite}: "
        "declare the test in its spec file",
    )


@pytest.mark.parametrize(
    "source",
    [
        "test.describe.serial('a', () => {})",
        "test.describe.configure({ mode: 'serial' })",
        'test.describe.configure({ mode: "serial" })',
        "test.describe.configure({mode:`serial`})",
        "test.describe.configure({ 'mode': 'serial' })",
        "// never use mode: 'serial' here",
    ],
)
def test_a_serial_group_in_a_divided_file_is_refused(source: str) -> None:
    with pytest.raises(CiE2eError, match=r"mobile\.spec\.ts: has a serial group"):
        check_not_serial("mobile.spec.ts", source)


def test_a_source_with_no_serial_group_passes() -> None:
    source = "test.describe.configure({ mode: 'parallel' }) // serialised writes, mode: serial"
    check_not_serial("mobile.spec.ts", source)


def _run(*specs: dict[str, object], errors: Sequence[object] = ()) -> dict[str, object]:
    """A `results.json` with these specs, each under the suite of its file."""
    files: dict[object, list[dict[str, object]]] = {}
    for spec in specs:
        files.setdefault(spec["file"], []).append(spec)
    suites = [{"title": file, "file": file, "specs": found} for file, found in files.items()]
    return {"suites": suites, "errors": list(errors)}


def _ran(title: str, expected: str, *statuses: str, project: str = "p") -> dict[str, object]:
    return _spec("a.spec.ts", title, _entry(project, expected, *statuses))


def _owed(*titles: str) -> tuple[Unit, ...]:
    listed = (("p", "a.spec.ts", (title,)) for title in titles)
    (units,) = shard_units(_listing(SETUP, *listed), {}, 1)
    return units


def _test(title: str, project: str = "p") -> E2eTest:
    return E2eTest(project, "a.spec.ts", (title,))


@pytest.mark.parametrize(
    ("expected", "statuses"),
    [
        ("passed", ("passed",)),
        ("passed", ("failed",)),
        ("passed", ("failed", "failed")),
        ("passed", ("timedOut",)),
        ("passed", ("failed", "passed")),
        ("passed", ("interrupted", "passed")),
        ("skipped", ("skipped",)),
        ("failed", ("failed",)),
    ],
)
def test_a_test_that_ran_or_is_a_declared_skip_is_present(
    expected: str, statuses: tuple[str, ...]
) -> None:
    results = _run(_ran("one", expected, *statuses))
    assert compare(_owed("one"), results) == Difference((), ())


@pytest.mark.parametrize(
    ("expected", "statuses"),
    [
        ("passed", ()),
        ("skipped", ()),
        ("passed", ("skipped",)),
        ("passed", ("interrupted",)),
        ("passed", ("skipped", "skipped")),
        ("failed", ("skipped",)),
    ],
)
def test_a_test_that_never_ran_is_missing(expected: str, statuses: tuple[str, ...]) -> None:
    results = _run(_ran("one", expected, *statuses))
    assert compare(_owed("one"), results) == Difference((_test("one"),), ())


def test_a_test_with_no_entry_is_missing_and_one_not_owed_is_extra() -> None:
    results = _run(
        _ran("one", "passed", "passed"),
        _ran("other", "passed"),
        _ran("one", "passed", "passed", project="q"),
    )
    assert compare(_owed("one", "two"), results) == Difference(
        (_test("two"),), (_test("other"), _test("one", "q"))
    )


def test_a_test_in_two_entries_counts_once() -> None:
    results = _run(_ran("one", "passed", "skipped"), _ran("one", "passed", "passed"))
    assert compare(_owed("one"), results) == Difference((), ())


def test_setup_tests_and_the_errors_of_a_run_are_not_judged() -> None:
    setup = _spec("mobile.setup.ts", "seed the mobile server", _entry("mobile-setup"))
    results = _run(setup, _ran("one", "passed", "passed"), errors=[{"message": "teardown"}])
    assert compare(_owed("one"), results) == Difference((), ())


def test_a_failed_serial_group_leaves_its_later_tests_missing() -> None:
    """The shapes a real run writes, with `retries: 1`: two projects, a spec per project."""
    shapes: tuple[tuple[str, str, tuple[str, ...]], ...] = (
        ("skips in the body", "skipped", ("skipped",)),
        ("fails once and then passes", "passed", ("failed", "passed")),
        ("first", "passed", ("failed", "failed")),
        ("second", "passed", ("skipped", "skipped")),
        ("third", "passed", ("skipped", "skipped")),
    )
    projects = ("mobile", "second")
    listed = tuple((p, "a.spec.ts", (title,)) for p in projects for title, _, _ in shapes)
    (units,) = shard_units(_listing(*listed), {}, 1)
    results = _run(
        *(
            _spec("a.spec.ts", title, _entry(project, expected, *statuses))
            for project in projects
            for title, expected, statuses in shapes
        )
    )
    missing = tuple(_test(title, p) for p in projects for title in ("second", "third"))
    assert compare(units, results) == Difference(missing, ())


@pytest.mark.parametrize(
    ("results", "message"),
    [
        ([], "results: a node is not an object"),
        ({}, "results: a node has no list `suites`"),
        (
            {"suites": [{"file": "b.spec.ts", "specs": [_ran("one", "passed")]}]},
            "results: the test one is declared in a.spec.ts but listed under b.spec.ts",
        ),
    ],
)
def test_results_the_reader_cannot_trust_are_refused(results: object, message: str) -> None:
    with pytest.raises(CiE2eError, match=re.escape(message)):
        compare(_owed("one"), results)


@pytest.mark.parametrize("message", ["", None])
def test_an_error_with_an_empty_message_has_a_fixed_text(message: object) -> None:
    listing = {"suites": [], "errors": [{"message": message}]}
    _refused(listing, "listing: Playwright reported an error with no message")


def _write(path: Path, content: object) -> str:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(content if isinstance(content, str) else json.dumps(content), encoding="utf-8")
    return str(path)


COMMAND_TESTS: tuple[Listed, ...] = (
    SETUP,
    ("mobile", "mobile.spec.ts", ("phone standard at 320x568, claro",)),
    ("p", "slow.spec.ts", ("one",)),
    ("p", "quick.spec.ts", ("one",)),
)


@pytest.fixture
def root(tmp_path: Path) -> Path:
    seconds = {
        "mobile.spec.ts › phone standard at 320x568, claro": 30,
        "slow.spec.ts": 20,
        "quick.spec.ts": 1,
    }
    _write(tmp_path / "scripts" / "e2e_times.json", {"seconds": seconds})
    _write(tmp_path / "web" / "e2e" / "mobile.spec.ts", "test('one', () => {})")
    _write(tmp_path / "listing.json", _listing(*COMMAND_TESTS))
    return tmp_path


def _command(root: Path, *argv: str) -> int:
    return main(argv, root=root)


@pytest.mark.parametrize(
    ("shard", "lines"),
    [
        ("1/2", "[mobile] › mobile.spec.ts › phone standard at 320x568, claro\n"),
        ("2/2", "[p] › slow.spec.ts\n[p] › quick.spec.ts\n"),
    ],
)
def test_plan_prints_the_test_list_of_a_shard_by_the_times_under_the_root(
    root: Path, capsys: pytest.CaptureFixture[str], shard: str, lines: str
) -> None:
    assert _command(root, "plan", "--shard", shard, str(root / "listing.json")) == 0
    assert capsys.readouterr() == (lines, "")


def test_plan_takes_an_empty_times_map(root: Path, capsys: pytest.CaptureFixture[str]) -> None:
    _write(root / "scripts" / "e2e_times.json", {"seconds": {}})
    assert _command(root, "plan", "--shard", "3/3", str(root / "listing.json")) == 0
    assert capsys.readouterr() == ("[p] › slow.spec.ts\n", "")


def test_a_serial_group_of_a_whole_file_is_not_divided(
    root: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    _write(root / "web" / "e2e" / "slow.spec.ts", "test.describe.serial('a', () => {})")
    listing = _listing(("p", "slow.spec.ts", ("a", "one")), ("p", "slow.spec.ts", ("a", "two")))
    path = _write(root / "serial.json", listing)
    assert _command(root, "plan", "--shard", "1/1", path) == 0
    assert capsys.readouterr().out == "[p] › slow.spec.ts\n"


def _assert_refused(capsys: pytest.CaptureFixture[str], status: int, message: str) -> None:
    out, err = capsys.readouterr()
    assert (status, out) == (1, "")
    assert err.startswith("ci_e2e: ")
    assert message in err


@pytest.mark.parametrize("shard", ["1/1", "2/2"])
def test_plan_refuses_a_serial_group_in_a_divided_file_before_it_splits(
    root: Path, capsys: pytest.CaptureFixture[str], shard: str
) -> None:
    _write(root / "web" / "e2e" / "mobile.spec.ts", "test.describe.serial('a', () => {})")
    status = _command(root, "plan", "--shard", shard, str(root / "listing.json"))
    _assert_refused(capsys, status, "mobile.spec.ts: has a serial group")


def test_plan_refuses_a_divided_file_it_cannot_read(
    root: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    (root / "web" / "e2e" / "mobile.spec.ts").unlink()
    status = _command(root, "plan", "--shard", "1/1", str(root / "listing.json"))
    _assert_refused(capsys, status, "mobile.spec.ts")


@pytest.mark.parametrize("shard", ["0/4", "5/4", "1/0", "0/0", "1", "a/b", "-1/2", "1/2/3", ""])
def test_a_shard_that_is_not_n_of_m_is_refused(
    root: Path, capsys: pytest.CaptureFixture[str], shard: str
) -> None:
    status = _command(root, "plan", f"--shard={shard}", str(root / "listing.json"))
    _assert_refused(capsys, status, f"--shard must be N/M with N from 1 to M: {shard!r}")


@pytest.mark.parametrize(
    ("argv", "message"),
    [
        ((), "command"),
        (("plan", "listing.json"), "--shard"),
        (("verify", "--shard", "1/1", "listing.json"), "results"),
    ],
)
def test_missing_arguments_are_refused(
    root: Path, capsys: pytest.CaptureFixture[str], argv: tuple[str, ...], message: str
) -> None:
    _assert_refused(capsys, _command(root, *argv), message)


@pytest.mark.parametrize(
    ("times", "message"),
    [(None, "e2e_times.json"), ("{", "is not JSON in UTF-8"), ({}, "has no seconds map")],
)
def test_a_times_file_that_is_missing_or_unreadable_is_refused(
    root: Path, capsys: pytest.CaptureFixture[str], times: object, message: str
) -> None:
    path = root / "scripts" / "e2e_times.json"
    if times is None:
        path.unlink()
    else:
        _write(path, times)
    status = _command(root, "plan", "--shard", "1/1", str(root / "listing.json"))
    _assert_refused(capsys, status, message)


@pytest.mark.parametrize(
    ("content", "message"),
    [(None, "broken.json"), ("{", "broken.json: is not JSON"), ("[" * 100_000, "is not JSON")],
)
def test_a_report_that_cannot_be_read_is_refused(
    root: Path, capsys: pytest.CaptureFixture[str], content: str | None, message: str
) -> None:
    path = root / "broken.json"
    if content is not None:
        _write(path, content)
    status = _command(root, "plan", "--shard", "1/1", str(path))
    _assert_refused(capsys, status, message)


def _results(*ran: tuple[str, str]) -> dict[str, object]:
    return _run(
        *(
            _spec(
                file,
                title,
                _entry("mobile" if file == "mobile.spec.ts" else "p", "passed", "passed"),
            )
            for file, title in ran
        )
    )


PHONE_RAN = ("mobile.spec.ts", "phone standard at 320x568, claro")


def test_verify_says_nothing_when_the_shard_ran_what_it_owed(
    root: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    results = _write(root / "results.json", _results(PHONE_RAN))
    status = _command(root, "verify", "--shard", "1/2", str(root / "listing.json"), results)
    assert (status, capsys.readouterr()) == (0, ("", ""))


def test_verify_names_every_missing_and_extra_test(
    root: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    results = _write(root / "results.json", _results(PHONE_RAN, ("slow.spec.ts", "one")))
    status = _command(root, "verify", "--shard", "2/2", str(root / "listing.json"), results)
    out, err = capsys.readouterr()
    assert (status, out) == (1, "")
    assert err == (
        "ci_e2e: missing: [p] › quick.spec.ts › one\n"
        "ci_e2e: extra: [mobile] › mobile.spec.ts › phone standard at 320x568, claro\n"
    )


def test_verify_refuses_a_listing_with_errors(
    root: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    listing = _write(root / "errors.json", {"suites": [], "errors": [{"message": "boom"}]})
    results = _write(root / "results.json", _results(PHONE_RAN))
    status = _command(root, "verify", "--shard", "1/2", listing, results)
    _assert_refused(capsys, status, "listing: boom")

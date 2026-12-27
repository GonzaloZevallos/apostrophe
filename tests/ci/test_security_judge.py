"""`scripts/security/judge.py`: findings and dated exceptions in, one verdict out. Dates are
fixed: the judge is told what today is and never reads a clock."""

from __future__ import annotations

from collections.abc import Mapping, Sequence
from dataclasses import replace
from datetime import date, timedelta

import pytest

from scripts.security.exceptions import (
    CodeLocation,
    ExceptionEntry,
    FingerprintLocation,
    Location,
    PackageLocation,
    Tool,
)
from scripts.security.judge import (
    Finding,
    Mode,
    Scope,
    UndeclaredScopeError,
    Verdict,
    judge,
)

TODAY = date(2027, 3, 1)
SOON = TODAY + timedelta(days=30)
PAST = TODAY - timedelta(days=1)

X = CodeLocation("app/x.py", "run(command)")
FOUND = Finding(Tool.SEMGREP, "rule-1", X)
EXCUSE = ExceptionEntry(Tool.SEMGREP, "rule-1", "accepted for now", SOON, X)

SUBJECT = "semgrep rule rule-1 at path app/x.py"


def _judge(
    head: Sequence[Finding] = (),
    base: Sequence[Finding] = (),
    entries: Sequence[ExceptionEntry] = (),
    base_entries: Sequence[ExceptionEntry] = (),
    renames: Mapping[str, str] | None = None,
    scope: Scope = Scope.CHANGED,
    mode: Mode = Mode.CHANGE,
    today: date = TODAY,
) -> Verdict:
    return judge(
        mode=mode,
        today=today,
        head=head,
        base=base,
        head_entries=entries,
        base_entries=base_entries,
        renames=renames or {},
        scopes=dict.fromkeys(Tool, scope),
    )


@pytest.mark.parametrize(
    ("head", "entries", "lines"),
    [
        pytest.param([], [], (), id="nothing"),
        pytest.param([FOUND], [EXCUSE], (), id="matched"),
        pytest.param([FOUND, FOUND], [EXCUSE, EXCUSE], (), id="matched by count"),
        pytest.param(
            [FOUND], [], (f"FAIL {SUBJECT}: 1 of 1 not excused",), id="finding without an entry"
        ),
        pytest.param(
            [FOUND],
            [replace(EXCUSE, expires=PAST)],
            (
                f"FAIL expired entry 1: {SUBJECT}, expires 2027-02-28",
                f"FAIL {SUBJECT}: 1 of 1 not excused",
            ),
            id="expired entry",
        ),
        pytest.param(
            [FOUND],
            [replace(EXCUSE, expires=date(2028, 3, 1))],
            (
                f"FAIL entry 1 expires more than 365 days ahead: {SUBJECT}, expires 2028-03-01",
                f"FAIL {SUBJECT}: 1 of 1 not excused",
            ),
            id="over-cap entry",
        ),
        pytest.param(
            [],
            [EXCUSE],
            (f"FAIL unused: entry 1 (expires 2027-03-31): {SUBJECT}: 1 of 1 not used",),
            id="unused entry",
        ),
        pytest.param(
            [FOUND],
            [EXCUSE, replace(EXCUSE, reason="again", expires=TODAY)],
            (
                "FAIL unused: entry 1 (expires 2027-03-31), entry 2 (expires 2027-03-01): "
                f"{SUBJECT}: 1 of 2 not used",
            ),
            id="one of two copies unused",
        ),
    ],
)
def test_full_mode(
    head: list[Finding], entries: list[ExceptionEntry], lines: tuple[str, ...]
) -> None:
    assert _judge(head, entries=entries, mode=Mode.FULL) == Verdict(not lines, lines)


OLD = replace(EXCUSE, expires=PAST)
FAILS_ONE = f"FAIL {SUBJECT}: 1 of 1 not excused"
FORGIVEN = f"forgiven, already at the base: {SUBJECT}: 1 of 1 not excused"
NOTICE = f"notice, expired entry 1: {SUBJECT}, expires 2027-02-28"


def _passes(lines: Sequence[str]) -> bool:
    return not any(line.startswith("FAIL") for line in lines)


def test_full_mode_ignores_the_base_the_renames_and_the_scopes() -> None:
    # In `change` mode this expired entry is untouched and would only print a notice.
    verdict = judge(
        mode=Mode.FULL,
        today=TODAY,
        head=[FOUND],
        base=[FOUND],
        head_entries=[OLD],
        base_entries=[OLD],
        renames={"app/x.py": "app/y.py"},
        scopes={},
    )

    assert verdict == Verdict(
        False, (f"FAIL expired entry 1: {SUBJECT}, expires 2027-02-28", FAILS_ONE)
    )


@pytest.mark.parametrize(
    ("head", "base", "entries", "base_entries", "lines"),
    [
        pytest.param([FOUND], [], [], [], (FAILS_ONE,), id="finding introduced"),
        pytest.param([FOUND], [], [EXCUSE], [], (), id="finding introduced with its entry"),
        pytest.param([FOUND], [FOUND], [], [EXCUSE], (FAILS_ONE,), id="entry removed"),
        pytest.param(
            [FOUND],
            [FOUND],
            [replace(EXCUSE, rule="rule-2")],
            [EXCUSE],
            (FAILS_ONE,),
            id="entry edited so that it no longer matches",
        ),
        pytest.param(
            [FOUND],
            [FOUND],
            [replace(EXCUSE, reason="edited")],
            [EXCUSE],
            (),
            id="entry edited and still valid",
        ),
        pytest.param([FOUND], [FOUND], [], [], (FORGIVEN,), id="existing debt"),
        pytest.param(
            [FOUND, FOUND],
            [FOUND],
            [EXCUSE],
            [],
            (f"forgiven, already at the base: {SUBJECT}: 1 of 2 not excused",),
            id="one copy at base, two at head, one added entry",
        ),
        pytest.param(
            [FOUND, FOUND, FOUND],
            [FOUND],
            [],
            [],
            (
                f"FAIL {SUBJECT}: 2 of 3 not excused",
                f"forgiven, already at the base: {SUBJECT}: 1 of 3 not excused",
            ),
            id="more copies than at the base",
        ),
        pytest.param(
            [FOUND, FOUND],
            [],
            [EXCUSE],
            [],
            (f"FAIL {SUBJECT}: 1 of 2 not excused",),
            id="two identical findings, one entry",
        ),
        pytest.param([FOUND], [FOUND], [OLD], [OLD], (NOTICE,), id="untouched expired entry"),
        pytest.param(
            [FOUND],
            [FOUND],
            [replace(OLD, reason="edited")],
            [OLD],
            (f"FAIL expired entry 1: {SUBJECT}, expires 2027-02-28", FAILS_ONE),
            id="edited expired entry",
        ),
        pytest.param(
            [FOUND],
            [FOUND],
            [OLD, OLD],
            [OLD],
            (NOTICE, f"FAIL expired entry 2: {SUBJECT}, expires 2027-02-28"),
            id="added copy of an expired entry",
        ),
        pytest.param(
            [],
            [],
            [replace(EXCUSE, expires=date(2028, 3, 1))],
            [],
            (f"FAIL entry 1 expires more than 365 days ahead: {SUBJECT}, expires 2028-03-01",),
            id="added over-cap entry",
        ),
        pytest.param(
            [FOUND],
            [FOUND],
            [replace(EXCUSE, expires=date(2030, 1, 1))],
            [replace(EXCUSE, expires=date(2030, 1, 1))],
            (),
            id="untouched over-cap entry",
        ),
        pytest.param([], [], [EXCUSE], [EXCUSE], (), id="unused untouched entry"),
        pytest.param([], [], [EXCUSE], [], (), id="unused added entry"),
    ],
)
def test_change_mode_in_changed_scope(
    head: list[Finding],
    base: list[Finding],
    entries: list[ExceptionEntry],
    base_entries: list[ExceptionEntry],
    lines: tuple[str, ...],
) -> None:
    assert _judge(head, base, entries, base_entries) == Verdict(_passes(lines), lines)


def test_whole_scope_fails_debt_that_was_already_at_the_base() -> None:
    assert _judge([FOUND], [FOUND], scope=Scope.WHOLE) == Verdict(False, (FAILS_ONE,))


@pytest.mark.parametrize(
    ("expires", "passed"),
    [
        (TODAY - timedelta(days=1), False),
        (TODAY, True),
        (TODAY + timedelta(days=365), True),
        (TODAY + timedelta(days=366), False),
    ],
)
def test_an_added_entry_is_valid_from_today_to_365_days_ahead(expires: date, passed: bool) -> None:
    assert _judge([FOUND], entries=[replace(EXCUSE, expires=expires)]).passed is passed


@pytest.mark.parametrize(("head", "passed"), [([FOUND], False), ([], True)])
def test_a_removed_entry_that_had_expired_gives_the_same_result_on_any_date(
    head: list[Finding], passed: bool
) -> None:
    days = [date(2000, 1, 1), PAST, TODAY, date(2040, 1, 1)]

    verdicts = {_judge(head, [FOUND], base_entries=[OLD], today=day) for day in days}

    assert [verdict.passed for verdict in verdicts] == [passed]


def test_a_tool_with_findings_and_no_declared_scope_raises_naming_only_the_tool() -> None:
    with pytest.raises(UndeclaredScopeError) as caught:
        judge(
            mode=Mode.CHANGE,
            today=TODAY,
            head=[FOUND],
            base=[],
            head_entries=[EXCUSE],
            base_entries=[],
            renames={},
            scopes={Tool.GITLEAKS: Scope.WHOLE},
        )

    assert str(caught.value) == "no scope declared for semgrep"


MOVE = {"app/x.py": "app/y.py"}
Y = replace(X, path="app/y.py")
FOUND_Y = replace(FOUND, location=Y)
EXCUSE_Y = replace(EXCUSE, location=Y)


@pytest.mark.parametrize(
    ("entries", "base_entries", "scope", "lines"),
    [
        pytest.param(
            [],
            [],
            Scope.CHANGED,
            (
                "forgiven, already at the base: semgrep rule rule-1 at path app/y.py: "
                "1 of 1 not excused",
            ),
            id="no entry",
        ),
        pytest.param([EXCUSE], [EXCUSE], Scope.WHOLE, (), id="entry path left alone"),
        pytest.param([EXCUSE_Y], [EXCUSE], Scope.WHOLE, (), id="entry path updated"),
    ],
)
def test_a_moved_semgrep_finding_passes(
    entries: list[ExceptionEntry],
    base_entries: list[ExceptionEntry],
    scope: Scope,
    lines: tuple[str, ...],
) -> None:
    verdict = _judge([FOUND_Y], [FOUND], entries, base_entries, renames=MOVE, scope=scope)

    assert verdict == Verdict(True, lines)


@pytest.mark.parametrize(
    ("entries", "lines"),
    [
        pytest.param(
            [OLD],
            ("notice, expired entry 1: semgrep rule rule-1 at path app/x.py, expires 2027-02-28",),
            id="left alone, named as written",
        ),
        pytest.param(
            [replace(OLD, location=Y)],
            ("notice, expired entry 1: semgrep rule rule-1 at path app/y.py, expires 2027-02-28",),
            id="updated",
        ),
        pytest.param(
            [OLD, replace(OLD, location=Y)],
            (
                "FAIL expired entry 1: semgrep rule rule-1 at path app/x.py, expires 2027-02-28",
                "notice, expired entry 2: semgrep rule rule-1 at path app/y.py, expires 2027-02-28",
            ),
            id="one base entry, both paths at head",
        ),
    ],
)
def test_an_entry_of_a_moved_file_counts_as_untouched_once(
    entries: list[ExceptionEntry], lines: tuple[str, ...]
) -> None:
    verdict = _judge([FOUND_Y], [FOUND], entries, [OLD], renames=MOVE, scope=Scope.WHOLE)

    assert verdict == Verdict(_passes(lines), lines)


def test_removing_the_entry_of_a_moved_file_fails_in_changed_scope() -> None:
    verdict = _judge([FOUND_Y], [FOUND], base_entries=[EXCUSE], renames=MOVE)

    assert verdict == Verdict(
        False, ("FAIL semgrep rule rule-1 at path app/y.py: 1 of 1 not excused",)
    )


@pytest.mark.parametrize(
    "base_entries", [[OLD, replace(OLD, location=Y)][::step] for step in (1, -1)]
)
def test_an_entry_already_at_the_new_path_does_not_make_an_untouched_one_look_added(
    base_entries: list[ExceptionEntry],
) -> None:
    verdict = _judge(entries=base_entries, base_entries=base_entries, renames=MOVE)

    assert verdict.passed


def test_a_moved_file_keeps_its_gitleaks_entry_because_the_fingerprint_is_not_rewritten() -> None:
    location = FingerprintLocation(f"{'a' * 40}:app/x.py:rule-1:7")
    found = Finding(Tool.GITLEAKS, "rule-1", location)
    entry = ExceptionEntry(Tool.GITLEAKS, "rule-1", "a sample", SOON, location)

    verdict = _judge([found], [found], [entry], [entry], renames=MOVE, scope=Scope.WHOLE)

    assert verdict == Verdict(True, ())


@pytest.mark.parametrize(
    ("renames", "base_paths", "head_paths"),
    [
        pytest.param({"a": "b", "b": "c"}, ["a", "b"], ["b", "c"], id="chain"),
        pytest.param({"a": "b", "b": "a"}, ["a", "a", "b"], ["b", "b", "a"], id="swap"),
    ],
)
def test_each_path_is_renamed_once(
    renames: dict[str, str], base_paths: list[str], head_paths: list[str]
) -> None:
    base = [replace(FOUND, location=replace(X, path=path)) for path in base_paths]
    head = [replace(FOUND, location=replace(X, path=path)) for path in head_paths]

    assert _judge(head, base, renames=renames).passed


PAD = Finding(Tool.NPM_AUDIT, "advisory-1", PackageLocation("left-pad"))
PAD_EXCUSE = ExceptionEntry(Tool.NPM_AUDIT, "advisory-1", "no fix yet", SOON, PAD.location)
PAD_SUBJECT = "npm-audit rule advisory-1 at package left-pad"


@pytest.mark.parametrize("severity", ["high", "critical", None, "", "unknown", "Low"])
def test_an_npm_finding_that_is_severe_or_of_no_known_severity_fails(severity: str | None) -> None:
    verdict = _judge([replace(PAD, severity=severity)])

    assert verdict == Verdict(False, (f"FAIL {PAD_SUBJECT}: 1 of 1 not excused",))


@pytest.mark.parametrize("severity", ["info", "low", "moderate"])
@pytest.mark.parametrize("mode", list(Mode))
def test_a_minor_npm_finding_is_only_printed(severity: str, mode: Mode) -> None:
    verdict = _judge([replace(PAD, severity=severity)], scope=Scope.WHOLE, mode=mode)

    assert verdict == Verdict(True, (f"print only: {PAD_SUBJECT}: 1 of 1 not excused",))


def test_one_severe_occurrence_lets_every_copy_of_its_key_fail() -> None:
    head = [replace(PAD, severity="low"), replace(PAD, severity="high")]

    assert _judge(head) == Verdict(False, (f"FAIL {PAD_SUBJECT}: 2 of 2 not excused",))


def test_an_entry_that_matches_a_minor_npm_finding_is_used() -> None:
    head = [replace(PAD, severity="low")]

    assert _judge(head, entries=[PAD_EXCUSE], mode=Mode.FULL) == Verdict(True, ())


@pytest.mark.parametrize("tool", [Tool.PIP_AUDIT, Tool.SEMGREP])
def test_severity_changes_nothing_for_other_tools(tool: Tool) -> None:
    assert not _judge([replace(FOUND, tool=tool, severity="low")]).passed


def test_a_failing_line_names_every_head_line_number_or_the_package_or_the_fingerprint() -> None:
    fingerprint = f"{'a' * 40}:app/x.py:rule-1:7"
    head = [
        replace(FOUND, line=19),
        replace(FOUND, line=3),
        Finding(Tool.PIP_AUDIT, "advisory-2", PackageLocation("requests")),
        Finding(Tool.GITLEAKS, "rule-1", FingerprintLocation(fingerprint), line=7),
    ]
    lines = (
        f"FAIL gitleaks rule rule-1 at fingerprint {fingerprint}: 1 of 1 not excused",
        "FAIL pip-audit rule advisory-2 at package requests: 1 of 1 not excused",
        f"FAIL {SUBJECT} lines 3, 19: 2 of 2 not excused",
    )

    assert _judge(head) == _judge(head[::-1]) == Verdict(False, lines)


def test_neither_code_nor_reason_reaches_a_line() -> None:
    code, reason = "code-" + "a" * 40, "reason-" + "b" * 40
    location = replace(X, code=code)
    found = replace(FOUND, location=location)
    entry = replace(EXCUSE, location=location, reason=reason)
    expired = replace(entry, expires=PAST)
    verdicts = [
        _judge([found]),
        _judge([found], [found]),
        _judge([found], [found], [expired], [expired]),
        _judge(entries=[expired, replace(entry, expires=date(2030, 1, 1))]),
        _judge(entries=[entry], mode=Mode.FULL),
    ]

    printed = [line for verdict in verdicts for line in verdict.lines]

    assert len(printed) == 6
    assert not any(code in line or reason in line for line in printed)


def test_failing_entries_for_one_rule_and_path_are_told_apart_by_their_number() -> None:
    entries = [replace(OLD, location=replace(X, code="first()")), OLD]

    assert _judge(entries=entries).lines == (
        f"FAIL expired entry 1: {SUBJECT}, expires 2027-02-28",
        f"FAIL expired entry 2: {SUBJECT}, expires 2027-02-28",
    )


@pytest.mark.parametrize(
    ("value", "printed"),
    [
        ("a\nb", "a\\nb"),
        ("a\r\x1b[2Kb", "a\\r\\x1b[2Kb"),
        ("a\u2028b", "a\\u2028b"),
        ("a\u202eb", "a\\u202eb"),
        ("a\ud800b", "a\\ud800b"),
        ("año café.py", "año café.py"),
    ],
)
def test_values_are_printed_with_what_is_not_printable_escaped(value: str, printed: str) -> None:
    locations: dict[Tool, tuple[Location, str]] = {
        Tool.SEMGREP: (CodeLocation(value, "run(command)"), "path"),
        Tool.PIP_AUDIT: (PackageLocation(value), "package"),
        Tool.GITLEAKS: (FingerprintLocation(value), "fingerprint"),
    }
    for tool, (location, kind) in locations.items():
        subject = f"{tool} rule {printed} at {kind} {printed}"
        entry = ExceptionEntry(tool, value, "a reason", PAST, location)

        verdict = _judge([Finding(tool, value, location)], entries=[entry])

        assert verdict.lines == (
            f"FAIL expired entry 1: {subject}, expires 2027-02-28",
            f"FAIL {subject}: 1 of 1 not excused",
        )

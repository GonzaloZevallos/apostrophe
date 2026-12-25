"""`scripts/security/exceptions.py`: TOML text in, entries or one error out. Dates are fixed:
the loader checks the shape only and never compares a date with today."""

from __future__ import annotations

import traceback
from datetime import date
from pathlib import Path

import pytest

from scripts.security.exceptions import (
    CodeLocation,
    ExceptionEntry,
    ExceptionsError,
    FingerprintLocation,
    Location,
    PackageLocation,
    Tool,
    load_committed_exceptions,
    load_exceptions,
)

COMMIT = "a" * 40
_COMMON = {"rule": '"rule-1"', "reason": '"accepted for now"', "expires": "2027-01-31"}
_LOCATIONS: dict[str, dict[str, str]] = {
    "npm-audit": {"package": '"left-pad"'},
    "pip-audit": {"package": '"requests"'},
    "semgrep": {"path": '"app/x.py"', "code": '"run(command)"'},
    "gitleaks": {"fingerprint": f'"{COMMIT}:app/x.py:rule-1:7"'},
}


def _toml(kind: str = "semgrep", drop: str = "", /, **overrides: str) -> str:
    """One `[[exception]]` table; every value is raw TOML."""
    values = {"tool": f'"{kind}"', **_COMMON, **_LOCATIONS.get(kind, {}), **overrides}
    lines = [f"{name} = {value}" for name, value in values.items() if name != drop]
    return "\n".join(["[[exception]]", *lines, ""])


@pytest.mark.parametrize(
    ("tool", "location"),
    [
        (Tool.NPM_AUDIT, PackageLocation("left-pad")),
        (Tool.PIP_AUDIT, PackageLocation("requests")),
        (Tool.SEMGREP, CodeLocation("app/x.py", "run(command)")),
        (Tool.GITLEAKS, FingerprintLocation(f"{COMMIT}:app/x.py:rule-1:7")),
    ],
)
def test_a_valid_entry_loads_for_each_tool(tool: Tool, location: Location) -> None:
    assert load_exceptions(_toml(tool.value)) == (
        ExceptionEntry(tool, "rule-1", "accepted for now", date(2027, 1, 31), location),
    )


@pytest.mark.parametrize("text", ["", "# only a comment\n", "exception = []\n"])
def test_a_file_without_entries_loads_as_none(text: str) -> None:
    assert load_exceptions(text) == ()


def _problems(text: str) -> tuple[str, ...]:
    with pytest.raises(ExceptionsError) as caught:
        load_exceptions(text)
    return caught.value.problems


_NOT_TABLES = "`exception` must be a list of tables, written as [[exception]]"


@pytest.mark.parametrize("text", ["exception = [", "a" + ".a" * 100_000 + " = 1"])
def test_invalid_toml_gives_one_fixed_message_and_no_link_to_the_parser_error(text: str) -> None:
    with pytest.raises(ExceptionsError) as caught:
        load_exceptions(text)

    assert caught.value.problems == ("invalid TOML",)
    assert caught.value.__context__ is None and caught.value.__cause__ is None


def test_an_unknown_top_level_key_is_refused_without_being_repeated() -> None:
    assert _problems("surprise = 1\n") == ("unknown top-level key; only `exception` is allowed",)


def test_a_single_table_named_exception_is_refused() -> None:
    assert _problems("[exception]\ntool = 'semgrep'\n") == (_NOT_TABLES,)


def test_a_string_named_exception_is_refused() -> None:
    assert _problems('exception = "x"\n') == (_NOT_TABLES,)


def test_a_list_item_that_is_not_a_table_is_refused_by_number() -> None:
    assert _problems("exception = [1]\n") == ("entry 1: not a table",)


def test_the_other_items_of_a_mixed_list_are_still_checked() -> None:
    assert _problems('exception = [1, {tool = "nope"}]\n')[:2] == (
        "entry 1: not a table",
        "entry 2: unknown tool",
    )


def test_a_table_declared_twice_leaves_its_name_out_of_the_traceback() -> None:
    name = "ghp_" + "z" * 36
    try:
        load_exceptions(f"[{name}]\n[{name}]\n")
    except ExceptionsError:
        printed = traceback.format_exc()

    assert "invalid TOML" in printed
    assert name not in printed


def test_two_identical_entries_both_load() -> None:
    assert len(load_exceptions(_toml() + _toml())) == 2


def test_the_code_location_strips_only_the_ends_of_code_and_leaves_it_out_of_repr() -> None:
    location = CodeLocation("app/x.py", "  \trun( a,  b )  ")

    assert location.code == "run( a,  b )"
    assert "run(" not in repr(location)
    (entry,) = load_exceptions(_toml(code='"  run(command)  "'))
    assert entry.location == CodeLocation("app/x.py", "run(command)")
    assert "run(command)" not in repr(entry)


def test_an_unknown_tool_is_reported_and_the_common_fields_are_still_checked() -> None:
    assert _problems(_toml("snyk", reason='" "', path='"app/x.py"')) == (
        "entry 1: unknown tool",
        "entry 1: reason must not be blank",
    )


def test_an_unknown_field_is_refused_without_its_name() -> None:
    name = "ghp_" + "z" * 36

    (problem,) = _problems(_toml(**{name: "1", "other": "2"}))

    assert problem == ("entry 1: unknown field; allowed: tool, rule, reason, expires, path, code")


def test_a_location_field_of_another_tool_is_named() -> None:
    assert _problems(_toml("semgrep", package='"left-pad"')) == (
        "entry 1: unknown field package for this tool; "
        "allowed: tool, rule, reason, expires, path, code",
    )


@pytest.mark.parametrize("name", ["tool", "rule", "reason", "expires", "path", "code"])
def test_a_missing_field_is_refused(name: str) -> None:
    assert _problems(_toml("semgrep", name)) == (f"entry 1: missing field {name}",)


@pytest.mark.parametrize("name", ["tool", "rule", "reason", "path", "code"])
def test_a_field_that_is_not_a_string_is_refused(name: str) -> None:
    assert _problems(_toml(**{name: "3"})) == (f"entry 1: {name} must be a string",)


@pytest.mark.parametrize(
    ("tool", "name"),
    [
        ("semgrep", "rule"),
        ("semgrep", "reason"),
        ("semgrep", "path"),
        ("semgrep", "code"),
        ("npm-audit", "package"),
    ],
)
def test_a_blank_field_is_refused(tool: str, name: str) -> None:
    assert _problems(_toml(tool, **{name: '" \\t "'})) == (f"entry 1: {name} must not be blank",)


@pytest.mark.parametrize("code", [r'"run()\n"', r'"run(\r)"', '"""run(\nmore)"""'])
def test_code_with_a_line_break_is_refused_and_never_quoted(code: str) -> None:
    assert _problems(_toml(code=code)) == ("entry 1: code must be a single line",)


@pytest.mark.parametrize(
    "expires", ['"2027-01-31"', "2027-01-31T00:00:00", "2027-01-31T00:00:00Z", "12:00:00"]
)
def test_expires_must_be_a_toml_date(expires: str) -> None:
    assert _problems(_toml(expires=expires)) == (
        "entry 1: expires must be a TOML date, written as YYYY-MM-DD without quotes",
    )


def test_all_problems_are_reported_together_and_no_value_is_repeated() -> None:
    secret = "hunter" + "2" * 20
    text = _toml(code=f'"{secret}\\n"', reason='""') + _toml("npm-audit", "package")

    with pytest.raises(ExceptionsError) as caught:
        load_exceptions(text)

    assert caught.value.problems == (
        "entry 1: reason must not be blank",
        "entry 1: code must be a single line",
        "entry 2: missing field package",
    )
    assert str(caught.value) == "\n".join(caught.value.problems)
    assert secret not in str(caught.value) + repr(caught.value)


_BAD_FINGERPRINT = "entry 1: fingerprint must be commit:file:rule:line, with this entry's rule"


@pytest.mark.parametrize("rest", ["app/a:b.py:rule-1:7", "app/x.py:rule-1:0"])
def test_a_fingerprint_allows_a_colon_in_the_file_name_and_line_zero(rest: str) -> None:
    fingerprint = f"{COMMIT}:{rest}"

    (entry,) = load_exceptions(_toml("gitleaks", fingerprint=f'"{fingerprint}"'))

    assert entry.location == FingerprintLocation(fingerprint)


@pytest.mark.parametrize(
    "fingerprint",
    [
        "a" * 39 + ":app/x.py:rule-1:7",
        "A" * 40 + ":app/x.py:rule-1:7",
        f"{COMMIT}:app/x.py:other-rule:7",
        f"{COMMIT}::rule-1:7",
        f"{COMMIT}:rule-1:7",
        f"{COMMIT}:app/x.py:rule-1:²",
        f"{COMMIT}:app/x.py:rule-1:+5",
        f"{COMMIT}:app/x.py:rule-1:7\\n",
    ],
)
def test_a_malformed_fingerprint_is_refused(fingerprint: str) -> None:
    assert _problems(_toml("gitleaks", fingerprint=f'"{fingerprint}"')) == (_BAD_FINGERPRINT,)


def test_a_missing_file_raises_as_itself(tmp_path: Path) -> None:
    with pytest.raises(FileNotFoundError):
        load_committed_exceptions(tmp_path)


def test_the_wrapper_reads_the_file_under_the_given_root(tmp_path: Path) -> None:
    (tmp_path / "security-exceptions.toml").write_text(_toml(), encoding="utf-8")

    assert load_committed_exceptions(tmp_path) == load_exceptions(_toml())


def test_a_file_that_is_not_utf_8_raises_the_loader_error(tmp_path: Path) -> None:
    (tmp_path / "security-exceptions.toml").write_bytes(b"# \xff\n")

    with pytest.raises(ExceptionsError) as caught:
        load_committed_exceptions(tmp_path)

    assert caught.value.problems == ("the file is not UTF-8 text",)
    assert caught.value.__context__ is None and caught.value.__cause__ is None


def test_the_committed_file_loads(monkeypatch: pytest.MonkeyPatch, tmp_path: Path) -> None:
    # The default root is the repository's, wherever the caller stands.
    monkeypatch.chdir(tmp_path)

    load_committed_exceptions()

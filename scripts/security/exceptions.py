"""The one place a security finding can be excused: the shape of `security-exceptions.toml`.

Only the shape is checked here. No date is compared with today: the 365-day cap and expiry
belong to the code that judges findings."""

from __future__ import annotations

import re
import tomllib
from dataclasses import dataclass, field, fields
from datetime import date
from enum import StrEnum
from pathlib import Path

_REPO_ROOT = Path(__file__).resolve().parents[2]
_FILE_NAME = "security-exceptions.toml"


class Tool(StrEnum):
    NPM_AUDIT = "npm-audit"
    PIP_AUDIT = "pip-audit"
    SEMGREP = "semgrep"
    GITLEAKS = "gitleaks"


@dataclass(frozen=True)
class PackageLocation:
    package: str


@dataclass(frozen=True)
class CodeLocation:
    """Where a Semgrep match is. For a match spanning several lines, `code` is the first line.

    Parsers of findings build this type and never normalise `code` themselves: stripping its
    ends here is the only normalisation there is."""

    path: str
    code: str = field(repr=False)

    def __post_init__(self) -> None:
        object.__setattr__(self, "code", self.code.strip())


@dataclass(frozen=True)
class FingerprintLocation:
    fingerprint: str


Location = PackageLocation | CodeLocation | FingerprintLocation

_LOCATION_TYPES: dict[Tool, type[Location]] = {
    Tool.NPM_AUDIT: PackageLocation,
    Tool.PIP_AUDIT: PackageLocation,
    Tool.SEMGREP: CodeLocation,
    Tool.GITLEAKS: FingerprintLocation,
}


@dataclass(frozen=True)
class ExceptionEntry:
    """One entry excuses one finding, so two identical entries are legal."""

    tool: Tool
    rule: str
    reason: str
    expires: date
    location: Location


class ExceptionsError(Exception):
    """The exceptions file is wrong. `problems` lists everything wrong with it, in the loader's
    own words: nothing is copied from the file, which could hold a secret by mistake."""

    def __init__(self, problems: list[str]) -> None:
        super().__init__("\n".join(problems))
        self.problems = tuple(problems)


def _parse(text: str) -> dict[str, object]:
    try:
        return tomllib.loads(text)
    except (ValueError, RecursionError):
        # Raised outside this block, so our error holds no reference to the parser's, whose
        # message can quote the file.
        pass
    raise ExceptionsError(["invalid TOML"])


def _field_names(location_type: type[Location]) -> tuple[str, ...]:
    return tuple(each.name for each in fields(location_type))


_COMMON_FIELDS = ("tool", "rule", "reason", "expires")
_FINGERPRINT = re.compile(r"[0-9a-f]{40}:.+:(?P<rule>[^:]*):[0-9]+")
# In the order of the tools, each name once.
_LOCATION_FIELDS = tuple(
    dict.fromkeys(name for kind in _LOCATION_TYPES.values() for name in _field_names(kind))
)


def _text(table: dict[str, object], name: str, found: list[str]) -> str | None:
    """The string in field `name`, or None with what is wrong with it added to `found`."""
    value = table.get(name)
    if name not in table:
        found.append(f"missing field {name}")
    elif not isinstance(value, str):
        found.append(f"{name} must be a string")
    # On the raw value: stripping would hide a trailing line break.
    elif name == "code" and ("\n" in value or "\r" in value):
        found.append("code must be a single line")
    elif not value.strip():
        found.append(f"{name} must not be blank")
    else:
        return value
    return None


def _date(table: dict[str, object], found: list[str]) -> date | None:
    value = table.get("expires")
    if "expires" not in table:
        found.append("missing field expires")
    # Not `isinstance`: `datetime` is a subclass of `date`.
    elif type(value) is not date:
        found.append("expires must be a TOML date, written as YYYY-MM-DD without quotes")
    else:
        return value
    return None


def _is_fingerprint(fingerprint: str, rule: str | None) -> bool:
    """`commit:file:rule:line`. The file name may hold a `:`; the other parts may not. With no
    valid `rule` to compare with, only the shape is checked."""
    match = _FINGERPRINT.fullmatch(fingerprint)
    return match is not None and (rule is None or match["rule"] == rule)


def _unknown_fields(table: dict[str, object], tool: Tool | None) -> list[str]:
    """Only a location field of another tool is named; any other name is text from the file."""
    own = _field_names(_LOCATION_TYPES[tool]) if tool else _LOCATION_FIELDS
    allowed = (*_COMMON_FIELDS, *own)
    extra = set(table) - set(allowed)
    listed = ", ".join(allowed)
    found = [
        f"unknown field {name} for this tool; allowed: {listed}"
        for name in _LOCATION_FIELDS
        if name in extra
    ]
    if extra - set(_LOCATION_FIELDS):
        found.append(f"unknown field; allowed: {listed}")
    return found


def _read_fields(table: dict[str, object], found: list[str]) -> ExceptionEntry | None:
    name = _text(table, "tool", found)
    tool = Tool(name) if name in tuple(Tool) else None
    if name is not None and tool is None:
        found.append("unknown tool")
    found.extend(_unknown_fields(table, tool))
    rule = _text(table, "rule", found)
    reason = _text(table, "reason", found)
    expires = _date(table, found)
    if tool is None:
        # Which location fields belong depends on the tool.
        return None
    location_type = _LOCATION_TYPES[tool]
    values = {each: _text(table, each, found) for each in _field_names(location_type)}
    strings = {key: value for key, value in values.items() if value is not None}
    fingerprint = strings.get("fingerprint")
    if fingerprint is not None and not _is_fingerprint(fingerprint, rule):
        found.append("fingerprint must be commit:file:rule:line, with this entry's rule")
    if found or rule is None or reason is None or expires is None:
        return None
    return ExceptionEntry(tool, rule, reason, expires, location_type(**strings))


def _read_entry(number: int, table: object, problems: list[str]) -> ExceptionEntry | None:
    if not isinstance(table, dict):
        problems.append(f"entry {number}: not a table")
        return None
    found: list[str] = []
    entry = _read_fields(table, found)
    problems.extend(f"entry {number}: {problem}" for problem in found)
    return entry


def load_exceptions(text: str) -> tuple[ExceptionEntry, ...]:
    """The entries written in `text`, the content of an exceptions file. Empty text has none.

    Raises `ExceptionsError` for content that is wrong in any way."""
    document = _parse(text)
    problems: list[str] = []
    if set(document) - {"exception"}:
        problems.append("unknown top-level key; only `exception` is allowed")
    tables = document.get("exception", [])
    if not isinstance(tables, list):
        problems.append("`exception` must be a list of tables, written as [[exception]]")
        tables = []
    entries = [_read_entry(number, table, problems) for number, table in enumerate(tables, 1)]
    if problems:
        raise ExceptionsError(problems)
    return tuple(entry for entry in entries if entry is not None)


def load_committed_exceptions(root: Path = _REPO_ROOT) -> tuple[ExceptionEntry, ...]:
    """The entries of the exceptions file under `root`. A missing file raises
    `FileNotFoundError`."""
    content = (root / _FILE_NAME).read_bytes()
    try:
        text: str | None = content.decode("utf-8")
    except UnicodeDecodeError:
        text = None
    if text is None:
        # Outside the block for the same reason as in `_parse`: the error holds the bytes.
        raise ExceptionsError(["the file is not UTF-8 text"])
    return load_exceptions(text)

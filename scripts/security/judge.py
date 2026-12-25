"""Decides which security findings fail, given the findings and the dated exceptions.

This is the only module that decides whether a finding passes. It reads no clock, starts no
process and opens no file: the caller hands it everything, today's date included."""

from __future__ import annotations

from collections import Counter, defaultdict
from collections.abc import Mapping, Sequence
from dataclasses import dataclass, replace
from datetime import date
from enum import StrEnum

from scripts.security.exceptions import (
    CodeLocation,
    ExceptionEntry,
    FingerprintLocation,
    Location,
    PackageLocation,
    Tool,
)

_MAX_DAYS = 365
# Exactly these; any other npm severity, or none, can fail.
_PRINT_ONLY = frozenset({"info", "low", "moderate"})

_Key = tuple[Tool, str, Location]


class Mode(StrEnum):
    CHANGE = "change"
    FULL = "full"


class Scope(StrEnum):
    CHANGED = "changed"
    WHOLE = "whole"


@dataclass(frozen=True)
class Finding:
    tool: Tool
    rule: str
    location: Location
    line: int | None = None
    severity: str | None = None


@dataclass(frozen=True)
class Verdict:
    passed: bool
    lines: tuple[str, ...]


class UndeclaredScopeError(Exception):
    """A tool has findings and nothing says whether its scope is `changed` or `whole`."""


@dataclass(frozen=True)
class _Line:
    """One line to print, and whether what it says fails the verdict."""

    text: str
    fails: bool = False


def _failure(text: str) -> _Line:
    return _Line(f"FAIL {text}", fails=True)


def _moved(location: Location, renames: Mapping[str, str]) -> Location:
    """Where `location` is after the change. One lookup on the original path, never chained.
    Only a `path` moves: a fingerprint names a commit, where the file keeps its old name."""
    if isinstance(location, CodeLocation):
        return replace(location, path=renames.get(location.path, location.path))
    return location


def _key(item: Finding | ExceptionEntry, renames: Mapping[str, str] | None = None) -> _Key:
    """What entries and findings are matched by: line and severity are not part of it."""
    return item.tool, item.rule, _moved(item.location, renames or {})


def _escaped(value: str) -> str:
    """`value` on one line, and unable to disguise what is printed around it."""
    # `repr` of a character that is not printable is its Python escape, between quotes.
    return "".join(each if each.isprintable() else repr(each)[1:-1] for each in value)


def _where(location: Location) -> str:
    match location:
        case PackageLocation():
            return f"package {_escaped(location.package)}"
        case CodeLocation():
            return f"path {_escaped(location.path)}"
        case FingerprintLocation():
            return f"fingerprint {_escaped(location.fingerprint)}"


def _subject(key: _Key) -> str:
    """What a line is about. Never the code of a location."""
    tool, rule, location = key
    return f"{tool} rule {_escaped(rule)} at {_where(location)}"


def _line_numbers(occurrences: Sequence[Finding]) -> str:
    """Only a path needs them: a package has none and a fingerprint already holds its own."""
    numbers = sorted(
        each.line
        for each in occurrences
        if each.line is not None and isinstance(each.location, CodeLocation)
    )
    return f" lines {', '.join(map(str, numbers))}" if numbers else ""


def _can_fail(finding: Finding) -> bool:
    return finding.tool is not Tool.NPM_AUDIT or finding.severity not in _PRINT_ONLY


def _untouched(
    head_entries: Sequence[ExceptionEntry],
    base_entries: Sequence[ExceptionEntry],
    renames: Mapping[str, str],
) -> list[_Key | None]:
    """For each head entry, the key it excuses if the change left it untouched, else None.

    Untouched means equal in all fields to a base entry: first as that entry reads after the
    renames, then, for those left, as it is written. Both take the renamed path. Entries are
    matched by count: each base entry accounts for one head entry at most."""
    moved = [replace(each, location=_moved(each.location, renames)) for each in base_entries]
    # Taken first: otherwise an entry already at a new path could be spent on a moved one, and
    # a head entry the change left alone would look added.
    unmoved = [old if old == new else None for old, new in zip(base_entries, moved, strict=True)]
    keys: list[_Key | None] = [None] * len(head_entries)
    used: set[int] = set()
    for readings in (unmoved, moved, base_entries):
        unused: defaultdict[ExceptionEntry, list[int]] = defaultdict(list)
        for index, reading in enumerate(readings):
            if reading is not None and index not in used:
                unused[reading].append(index)
        for position, entry in enumerate(head_entries):
            if keys[position] is None and unused[entry]:
                index = unused[entry].pop()
                used.add(index)
                keys[position] = _key(base_entries[index], renames)
    return keys


def _judge_entries(
    head_entries: Sequence[ExceptionEntry], untouched: Sequence[_Key | None], today: date
) -> tuple[list[_Line], dict[_Key, list[int]]]:
    """The lines about the entries at head and, for each key, the numbers of those that excuse.

    `untouched` is what `_untouched` says about the same entries."""
    lines: list[_Line] = []
    excusing: defaultdict[_Key, list[int]] = defaultdict(list)
    for number, (entry, kept) in enumerate(zip(head_entries, untouched, strict=True), 1):
        about = f"{_subject(_key(entry))}, expires {entry.expires}"
        expired = entry.expires < today
        over_cap = (entry.expires - today).days > _MAX_DAYS
        if kept is not None:
            # Today's date changes nothing about an entry the change did not touch.
            excusing[kept].append(number)
            if expired:
                lines.append(_Line(f"notice, expired entry {number}: {about}"))
        elif expired:
            lines.append(_failure(f"expired entry {number}: {about}"))
        elif over_cap:
            lines.append(
                _failure(f"entry {number} expires more than {_MAX_DAYS} days ahead: {about}")
            )
        else:
            excusing[_key(entry)].append(number)
    return lines, excusing


def _judge_findings(
    head: Sequence[Finding],
    excusing: Mapping[_Key, Sequence[int]],
    debt: Mapping[_Key, int],
    scopes: Mapping[Tool, Scope],
) -> list[_Line]:
    """The lines about the findings at head that no entry excuses, sorted by their text.

    `debt` counts what was already unexcused at the base; only changed scope forgives it."""
    found: defaultdict[_Key, list[Finding]] = defaultdict(list)
    for finding in head:
        found[_key(finding)].append(finding)
    lines: list[_Line] = []
    for key, occurrences in found.items():
        count = len(occurrences)
        unexcused = max(0, count - len(excusing.get(key, ())))
        if not unexcused:
            continue
        about = f"{_subject(key)}{_line_numbers(occurrences)}"
        if not any(map(_can_fail, occurrences)):
            lines.append(_Line(f"print only: {about}: {unexcused} of {count} not excused"))
            continue
        forgivable = debt.get(key, 0) if scopes[key[0]] is Scope.CHANGED else 0
        failing = max(0, unexcused - forgivable)
        forgiven = unexcused - failing
        if failing:
            lines.append(_failure(f"{about}: {failing} of {count} not excused"))
        if forgiven:
            lines.append(
                _Line(f"forgiven, already at the base: {about}: {forgiven} of {count} not excused")
            )
    return sorted(lines, key=lambda line: line.text)


def _unused_entries(
    head: Sequence[Finding],
    head_entries: Sequence[ExceptionEntry],
    excusing: Mapping[_Key, Sequence[int]],
) -> list[_Line]:
    """A line for each key with more entries that excuse than findings to excuse."""
    found = Counter(map(_key, head))
    lines: list[_Line] = []
    for key, numbers in excusing.items():
        unused = len(numbers) - found[key]
        if unused > 0:
            entries = ", ".join(
                f"entry {number} (expires {head_entries[number - 1].expires})" for number in numbers
            )
            lines.append(
                _failure(f"unused: {entries}: {_subject(key)}: {unused} of {len(numbers)} not used")
            )
    return lines


def judge(
    *,
    mode: Mode,
    today: date,
    head: Sequence[Finding],
    base: Sequence[Finding],
    head_entries: Sequence[ExceptionEntry],
    base_entries: Sequence[ExceptionEntry],
    renames: Mapping[str, str],
    scopes: Mapping[Tool, Scope],
) -> Verdict:
    """Whether `head` passes, and what to print about it.

    `today` is the date in UTC. `renames` maps old paths to new ones."""
    full = mode is Mode.FULL
    if full:
        # With no base, every entry counts as added and every finding as new.
        base, base_entries, renames = (), (), {}
        scopes = dict.fromkeys(Tool, Scope.WHOLE)
    undeclared = sorted({finding.tool for finding in head} - set(scopes))
    if undeclared:
        raise UndeclaredScopeError(f"no scope declared for {', '.join(undeclared)}")

    untouched = _untouched(head_entries, base_entries, renames)
    lines, excusing = _judge_entries(head_entries, untouched, today)
    # Subtracting counters keeps only what is above zero.
    debt = Counter(_key(each, renames) for each in base) - Counter(
        _key(each, renames) for each in base_entries
    )
    lines += _judge_findings(head, excusing, debt, scopes)
    if full:
        lines += _unused_entries(head, head_entries, excusing)
    return Verdict(not any(line.fails for line in lines), tuple(line.text for line in lines))

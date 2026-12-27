"""The Error record: what an unexpected error leaves on the installation's machine.

It holds when, release, route template, kind and place, and never personal data or the
error's text. It belongs to the installation, not to a Business, so it has no
`business_id` on purpose. An `ErrorRecord` is valid only when `__post_init__` holds: one bad
field refuses the whole record, nothing is replaced, and the refusal is a fixed text.

`route` and `place` are second barriers. They cannot tell a literal or a symbol from a
token, so callers must pass a declared route template (or an empty route when there is
none) and a module-qualified name or repository-relative path.
"""

import re
from dataclasses import dataclass
from datetime import UTC, datetime

# Every class is spelled out in ASCII: `\w` and `\d` would let other alphabets in.
_RELEASE = re.compile(r"unknown|[0-9a-f]{7,40}")
_KIND = re.compile(r"[A-Za-z_][A-Za-z0-9_]*")
# The first character is never `/`: an absolute path names the machine's directories.
_PLACE = re.compile(r"[A-Za-z0-9_.$#<>-][A-Za-z0-9_.$/#<>-]*")
_NAME = r"[A-Za-z_][A-Za-z0-9_]*"
_PARAMETER = re.compile(rf"\{{{_NAME}\}}|:{_NAME}")
_LITERAL = re.compile(r"[A-Za-z0-9_.-]+")
_DIGITS = re.compile(r"[0-9]+")

UNKNOWN_RELEASE = "unknown"

_MAX_RELEASE = 40
_MAX_KIND = 100
_MAX_PLACE = 300
_MAX_ROUTE = 200


class InvalidErrorRecord(ValueError):
    def __init__(self) -> None:
        super().__init__("an Error record field does not have the accepted shape")


def _fits(value: object, maximum: int, shape: re.Pattern[str]) -> bool:
    return type(value) is str and len(value) <= maximum and shape.fullmatch(value) is not None


def release_or_unknown(raw: str) -> str:
    """`raw` as a release the record accepts, or `UNKNOWN_RELEASE`: a caller that holds
    an unchecked value uses this, so a bad one costs the release and never the record."""
    return raw if _fits(raw, _MAX_RELEASE, _RELEASE) else UNKNOWN_RELEASE


def is_place(value: object) -> bool:
    """Whether the record accepts `value` as its place: a caller that reads a place from
    somewhere untrusted asks this first, so a bad one never costs the record."""
    return _fits(value, _MAX_PLACE, _PLACE)


def _is_segment(segment: str) -> bool:
    if _PARAMETER.fullmatch(segment):
        return True
    # A segment made only of digits is an id, not part of a template.
    return _LITERAL.fullmatch(segment) is not None and _DIGITS.fullmatch(segment) is None


def _is_route(value: object) -> bool:
    if type(value) is not str or len(value) > _MAX_ROUTE:
        return False
    if value in ("", "/"):
        return True
    root, *segments = value.split("/")
    return root == "" and all(map(_is_segment, segments))


def _in_utc(when: object) -> datetime | None:
    """`when` in UTC, or None when it is not a moment with a usable offset. The caller
    refuses outside any `except` block, so the refusal carries no other error."""
    if not isinstance(when, datetime):
        return None
    try:
        # A broken `tzinfo`, or a moment that leaves the calendar in UTC, raises here.
        return None if when.utcoffset() is None else when.astimezone(UTC)
    except Exception:
        return None


@dataclass(frozen=True)
class ErrorRecord:
    when: datetime
    release: str
    kind: str
    place: str
    route: str

    def __post_init__(self) -> None:
        when = _in_utc(self.when)
        if when is None or not (
            _fits(self.release, _MAX_RELEASE, _RELEASE)
            and _fits(self.kind, _MAX_KIND, _KIND)
            and is_place(self.place)
            and _is_route(self.route)
        ):
            raise InvalidErrorRecord()
        object.__setattr__(self, "when", when)

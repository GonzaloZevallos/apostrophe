"""A place table: which source file and declaration of the front each position of one built
chunk comes from (the format `web/scripts/placeTables.ts` writes).

A table is a file on disk that may be damaged, so what is read from it is checked where it
is used: a line that does not have the format, or a place that is not a `src/…#name` the
Error record accepts, resolves nothing.
"""

import re
from bisect import bisect_right
from collections.abc import Sequence
from dataclasses import dataclass
from itertools import pairwise
from typing import TypeGuard

from app.error_records.domain.record import is_place

UNMAPPED = "unmapped"
# Every request goes through it, so its place says less than its caller's.
_CLIENT_FILE = "src/api/client.ts"
# ASCII, as in the record's rules. No segment starts with a dot, so none is `..`.
_SEGMENT = r"[A-Za-z0-9_-][A-Za-z0-9_.-]*"
_SOURCE_PLACE = re.compile(rf"src/(?:{_SEGMENT}/)*{_SEGMENT}#[A-Za-z_$][A-Za-z0-9_$]*")


class InvalidPlaceTable(ValueError):
    def __init__(self) -> None:
        super().__init__("a place table does not have the accepted shape")


def _is_pair(value: object) -> bool:
    return type(value) is list and len(value) == 2 and all(type(item) is int for item in value)


def _is_line(value: object) -> TypeGuard[list[list[int]]]:
    """Whether `value` is the pairs of one line: `[start column, index]`, by column."""
    if type(value) is not list or not all(map(_is_pair, value)):
        return False
    return all(first[0] < second[0] for first, second in pairwise(value))


def _is_source_place(value: object) -> TypeGuard[str]:
    # `is_place` first: it bounds the length before the shape is matched.
    return type(value) is str and is_place(value) and _SOURCE_PLACE.fullmatch(value) is not None


@dataclass(frozen=True)
class PlaceTable:
    """Over the parsed JSON, of which only the two top-level types are checked here."""

    places: list[object]
    lines: dict[str, object]

    def __post_init__(self) -> None:
        if not (type(self.places) is list and type(self.lines) is dict):
            raise InvalidPlaceTable()

    def place_at(self, line: int, column: int) -> str | None:
        """The place at a 1-based line and a 0-based column, or None when the table
        names none there."""
        pairs = self.lines.get(str(line))
        if not _is_line(pairs):
            return None
        before = bisect_right(pairs, column, key=lambda pair: pair[0])
        if before == 0:
            return None
        index = pairs[before - 1][1]
        # -1 is code that is not the app's: as a Python index it would be the last place.
        if not 0 <= index < len(self.places):
            return None
        place = self.places[index]
        return place if _is_source_place(place) else None


def is_client_place(place: str) -> bool:
    return place.split("#", 1)[0] == _CLIENT_FILE


def chosen_place(places: Sequence[str]) -> str:
    """The place of a report, from those its frames resolved to, in frame order."""
    outside = (place for place in places if not is_client_place(place))
    return next(outside, places[0] if places else UNMAPPED)

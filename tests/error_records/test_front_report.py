"""The `Frame` and `FrontReport` constructors: what a report from the front may hold."""

from collections.abc import Callable
from dataclasses import FrozenInstanceError
from datetime import UTC, datetime
from typing import Any

import pytest

from app.error_records.domain.front_report import (
    MAX_FRAMES,
    ROUTE_TEMPLATES,
    Frame,
    FrontErrorKind,
    FrontReport,
    InvalidFrontReport,
)
from app.error_records.domain.record import ErrorRecord

REFUSAL = "a front error report field does not have the accepted shape"
LONE_SURROGATE = "\ud800"


def refuse(construct: Callable[[], object]) -> None:
    with pytest.raises(InvalidFrontReport) as refusal:
        construct()

    # One fixed text is the whole refusal: no refused value can be in it, or behind it.
    assert str(refusal.value) == REFUSAL
    assert refusal.value.args == (REFUSAL,)
    assert refusal.value.__cause__ is None
    assert refusal.value.__context__ is None


def frame(*, chunk: Any = "index-Bx1_a.9.js", line: Any = 12, column: Any = 40) -> Frame:
    return Frame(chunk=chunk, line=line, column=column)


@pytest.mark.parametrize(
    "chunk",
    ["a.js", "index-Bx1_a.9.js", "_vendor.js", "-x.js", "a" * 197 + ".js"],
)
def test_chunk_accepts(chunk: str) -> None:
    assert frame(chunk=chunk).chunk == chunk


@pytest.mark.parametrize(
    "chunk",
    [
        "",
        ".js",
        ".hidden.js",
        "assets/index.js",
        "..\\index.js",
        "index.js\n",
        "índex.js",
        "in dex.js",
        "index.ts",
        "index.JS",
        "index.js.map",
        "index.js?v=1",
        "a" * 198 + ".js",
        f"{LONE_SURROGATE}.js",
        LONE_SURROGATE,
        None,
        b"index.js",
    ],
)
def test_chunk_refuses(chunk: object) -> None:
    refuse(lambda: frame(chunk=chunk))


def test_line_and_column_accept_zero_and_more() -> None:
    zero = frame(line=0, column=0)
    far = frame(line=1, column=10**9)

    assert (zero.line, zero.column, far.line, far.column) == (0, 0, 1, 10**9)


@pytest.mark.parametrize("value", [-1, True, False, 1.0, "1", None])
def test_line_and_column_refuse(value: object) -> None:
    refuse(lambda: frame(line=value))
    refuse(lambda: frame(column=value))


def report(
    *,
    kind: Any = "TypeError",
    route: Any = "/sales/:id",
    release: Any = "0123abc",
    frames: Any = (),
) -> FrontReport:
    return FrontReport(kind=kind, route=route, release=release, frames=frames)


def test_the_kinds_are_a_closed_list_without_network_and_abort_errors() -> None:
    assert [kind.value for kind in FrontErrorKind] == [
        "Error",
        "AggregateError",
        "EvalError",
        "RangeError",
        "ReferenceError",
        "SyntaxError",
        "TypeError",
        "URIError",
        "DOMException",
        "UnreadableAnswer",
        "ServerErrorNotFromApi",
        "UnknownRefusal",
        "OtherThrown",
    ]


@pytest.mark.parametrize("kind", [member.value for member in FrontErrorKind])
def test_kind_accepts_every_listed_value_as_a_plain_string(kind: str) -> None:
    built = report(kind=kind)

    assert built.kind == kind
    assert type(built.kind) is str


@pytest.mark.parametrize(
    "kind",
    [
        "NetworkError",
        "AbortError",
        "typeerror",
        "TypeError ",
        "ValueError",
        "",
        LONE_SURROGATE,
        FrontErrorKind.TYPE_ERROR,
        ["TypeError"],
        None,
        1,
    ],
)
def test_kind_refuses(kind: object) -> None:
    refuse(lambda: report(kind=kind))


def test_the_route_templates_are_the_screens_and_the_public_pages() -> None:
    assert {"/", "/sales/:id", "/login", "/invitation/:token", "/reset/:token"} <= ROUTE_TEMPLATES
    assert "*" not in ROUTE_TEMPLATES


@pytest.mark.parametrize("route", sorted(ROUTE_TEMPLATES))
def test_a_listed_route_is_kept(route: str) -> None:
    assert report(route=route).route == route


@pytest.mark.parametrize(
    "route",
    ["*", "/sales/7", "/sales/", "/nowhere", "", LONE_SURROGATE, ["/sales"], None, 1],
)
def test_an_unknown_route_becomes_empty(route: object) -> None:
    assert report(route=route).route == ""


@pytest.mark.parametrize("release", ["0123abc", "a" * 40, "unknown"])
def test_a_release_the_record_accepts_is_kept(release: str) -> None:
    assert report(release=release).release == release


@pytest.mark.parametrize(
    "release",
    ["v1", "", "abcdef", "a" * 41, "ABCDEF0", "0123abc\n", LONE_SURROGATE, None, 1234567],
)
def test_any_other_release_becomes_unknown(release: object) -> None:
    assert report(release=release).release == "unknown"


@pytest.mark.parametrize("count", [0, MAX_FRAMES])
def test_frames_accept_up_to_ten(count: int) -> None:
    frames = (frame(),) * count

    assert report(frames=frames).frames == frames


@pytest.mark.parametrize(
    "frames",
    [
        (frame(),) * 11,
        [frame()],
        (frame(), {"chunk": "a.js", "line": 1, "column": 1}),
        (None,),
        None,
    ],
    ids=["eleven", "a list", "not a frame", "none item", "none"],
)
def test_frames_refuse(frames: object) -> None:
    refuse(lambda: report(frames=frames))


def test_a_built_report_cannot_be_changed() -> None:
    built = report(frames=(frame(),))

    with pytest.raises(FrozenInstanceError):
        built.__setattr__("kind", "Error")
    with pytest.raises(FrozenInstanceError):
        built.frames[0].__setattr__("chunk", "../x")


@pytest.mark.parametrize("release", ["0123abc", "not a release"])
def test_the_error_record_takes_every_report_as_it_is(release: str) -> None:
    # "/nowhere" covers the empty route an unknown one is turned into.
    for kind in FrontErrorKind:
        for route in [*ROUTE_TEMPLATES, "/nowhere"]:
            built = report(kind=kind.value, route=route, release=release)

            record = ErrorRecord(
                when=datetime(2026, 12, 25, tzinfo=UTC),
                release=built.release,
                kind=built.kind,
                place="unmapped",
                route=built.route,
            )

            assert (record.kind, record.route, record.release) == (
                built.kind,
                built.route,
                built.release,
            )

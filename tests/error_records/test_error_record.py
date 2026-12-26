"""The ErrorRecord constructor: what each field accepts, and what it refuses."""

from datetime import UTC, datetime, timedelta, timezone, tzinfo
from typing import Any

import pytest

from app.error_records.domain.record import (
    ErrorRecord,
    InvalidErrorRecord,
    is_place,
    release_or_unknown,
)

REFUSAL = "an Error record field does not have the accepted shape"
WHEN = datetime(2026, 12, 24, 10, 30, tzinfo=UTC)


def build(
    *,
    when: datetime = WHEN,
    release: str = "0123abc",
    kind: str = "ValueError",
    place: str = "app.sales.router.create",
    route: str = "/sales/{sale_id}",
) -> ErrorRecord:
    return ErrorRecord(when=when, release=release, kind=kind, place=place, route=route)


def test_a_valid_record_keeps_its_fields() -> None:
    record = build()

    assert (record.when, record.release, record.kind, record.place, record.route) == (
        WHEN,
        "0123abc",
        "ValueError",
        "app.sales.router.create",
        "/sales/{sale_id}",
    )


def test_another_offset_is_kept_as_the_same_moment_in_utc() -> None:
    elsewhere = datetime(2026, 12, 24, 7, 30, tzinfo=timezone(timedelta(hours=-3)))

    record = build(when=elsewhere)

    assert record.when == WHEN
    assert record.when.tzinfo is UTC


def refuse(**fields: Any) -> None:
    with pytest.raises(InvalidErrorRecord) as refusal:
        build(**fields)

    assert str(refusal.value) == REFUSAL
    assert refusal.value.args == (REFUSAL,)
    assert refusal.value.__cause__ is None
    assert refusal.value.__context__ is None


@pytest.mark.parametrize("release", ["unknown", "0123abc", "a" * 40])
def test_release_accepts(release: str) -> None:
    assert build(release=release).release == release


@pytest.mark.parametrize(
    "release",
    [
        "",
        "abcdef",
        "a" * 41,
        "ABCDEF0",
        "abcdefg",
        "Unknown",
        "0123abc\n",
        "0123ab\uff11",
        "v1.2.3",
    ],
)
def test_release_refuses(release: str) -> None:
    refuse(release=release)


@pytest.mark.parametrize("raw", ["unknown", "0123abc", "a" * 40])
def test_release_or_unknown_keeps_an_accepted_release(raw: str) -> None:
    assert release_or_unknown(raw) == raw


@pytest.mark.parametrize(
    "raw",
    [
        "",
        "abcdef",
        "a" * 41,
        "ABCDEF0",
        " 0123abc ",
        "0123abc\n",
        "abcdefg",
        "0123ab\uff11",
    ],
)
def test_release_or_unknown_turns_anything_else_into_unknown(raw: str) -> None:
    assert release_or_unknown(raw) == "unknown"


@pytest.mark.parametrize("kind", ["ValueError", "_Private", "E2", "K" * 100])
def test_kind_accepts(kind: str) -> None:
    assert build(kind=kind).kind == kind


@pytest.mark.parametrize(
    "kind",
    ["", "K" * 101, "2Error", "app.Error", "Value Error", "ValueError\n", "Errór", "E\u0663"],
)
def test_kind_refuses(kind: str) -> None:
    refuse(kind=kind)


@pytest.mark.parametrize(
    "place",
    [
        "src/api/stock.ts#getStock",
        "module.<locals>.name",
        "app.sales.router.create",
        "web/$lib-x/a_b.ts",
        "p" * 300,
    ],
)
def test_place_accepts(place: str) -> None:
    assert build(place=place).place == place


@pytest.mark.parametrize(
    "place",
    [
        "",
        "p" * 301,
        "/home/someone/app/main.py",
        "/",
        "app.main\n",
        "app main",
        "app.función",
        "line.\u0663",
        "app\\main.py",
        "main.py:12",
    ],
)
def test_place_refuses(place: str) -> None:
    refuse(place=place)


@pytest.mark.parametrize(
    "route",
    [
        "",
        "/",
        "/customers",
        "/sales/{sale_id}",
        "/reset/:token",
        "/api/v1/stock-items/export.csv",
        "/" + "r" * 199,
    ],
)
def test_route_accepts(route: str) -> None:
    assert build(route=route).route == route


@pytest.mark.parametrize(
    "route",
    [
        "/" + "r" * 200,
        "customers",
        "/customers/7",
        "/7/lines",
        "//",
        "//customers",
        "/customers/",
        "/customers//lines",
        "/customers?name=ana",
        "/customers/ana perez",
        "/files/{path:path}",
        "/customers/{7}",
        "/customers/:",
        "/customers/{}",
        "/customers\n",
        "/clientes/año",
        "/customers/\u0663",
    ],
)
def test_route_refuses(route: str) -> None:
    refuse(route=route)


@pytest.mark.parametrize("field", ["release", "kind", "place", "route"])
@pytest.mark.parametrize("value", [None, 7, b"abcdef0"])
def test_a_text_field_refuses_another_type(field: str, value: object) -> None:
    wrong: Any = value

    refuse(**{field: wrong})


class Text(str):
    """A subclass can override what its length or its printed form says."""


@pytest.mark.parametrize(
    "fields",
    [
        {"release": Text("0123abc")},
        {"kind": Text("ValueError")},
        {"place": Text("app.main.run")},
        {"route": Text("/sales")},
    ],
)
def test_a_text_field_refuses_a_str_subclass(fields: dict[str, Any]) -> None:
    refuse(**fields)


@pytest.mark.parametrize(
    "fields",
    [
        {"release": "secret-release"},
        {"kind": "secret kind"},
        {"place": "/home/secret"},
        {"route": "/secret/7"},
    ],
)
def test_the_refusal_never_holds_the_refused_value(fields: dict[str, Any]) -> None:
    with pytest.raises(InvalidErrorRecord) as refusal:
        build(**fields)

    assert "secret" not in str(refusal.value) + repr(refusal.value)


class NoOffset(tzinfo):
    def utcoffset(self, when: datetime | None) -> None:
        return None

    def dst(self, when: datetime | None) -> None:
        return None

    def tzname(self, when: datetime | None) -> None:
        return None


class BrokenOffset(NoOffset):
    def utcoffset(self, when: datetime | None) -> None:
        raise RuntimeError("secret zone")


@pytest.mark.parametrize(
    "when",
    [
        None,
        7,
        "2026-12-24T10:30:00+00:00",
        WHEN.replace(tzinfo=None),
        WHEN.replace(tzinfo=NoOffset()),
        WHEN.replace(tzinfo=BrokenOffset()),
        datetime.min.replace(tzinfo=timezone(timedelta(hours=1))),
    ],
    ids=["none", "int", "text", "naive", "no-offset", "raising-zone", "before-year-one"],
)
def test_when_refuses(when: object) -> None:
    wrong: Any = when

    refuse(when=wrong)


@pytest.mark.parametrize(
    ("value", "expected"),
    [
        ("src/api/stock.ts#getStock", True),
        ("a" * 300, True),
        ("a" * 301, False),
        ("/home/user/app.py", False),
        ("two words", False),
        (None, False),
    ],
    ids=["a place", "longest", "too long", "absolute", "a space", "not text"],
)
def test_is_place_answers_the_records_own_place_rule(value: object, expected: bool) -> None:
    assert is_place(value) is expected

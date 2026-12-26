"""`PlaceTable` and the choice of a report's place: pure rules over parsed JSON."""

from typing import Any

import pytest

from app.error_records.domain.place_table import (
    InvalidPlaceTable,
    PlaceTable,
    chosen_place,
    is_client_place,
)

STOCK = "src/api/stock.ts#getStock"
SALES = "src/sales/Sale.tsx#Sale"
CLIENT = "src/api/client.ts#request"


def table(pairs: object, places: list[object] | None = None) -> PlaceTable:
    return PlaceTable([STOCK, SALES] if places is None else places, {"3": pairs})


@pytest.mark.parametrize(
    ("column", "expected"),
    [
        (0, None),
        (9, None),
        (10, STOCK),
        (15, STOCK),
        (19, STOCK),
        (20, SALES),
        (10_000, SALES),
    ],
    ids=["first column", "before", "at", "between", "last before", "at the next", "after all"],
)
def test_a_column_takes_the_last_pair_at_or_before_it(column: int, expected: str | None) -> None:
    assert table([[10, 0], [20, 1]]).place_at(3, column) == expected


@pytest.mark.parametrize("line", [1, 2, 4])
def test_a_line_with_no_entry_takes_nothing_from_another_line(line: int) -> None:
    assert table([[0, 0]]).place_at(line, 5) is None


@pytest.mark.parametrize("index", [-1, -2, 2, 99], ids=["not app code", "below", "end", "far"])
def test_an_index_that_names_no_place_resolves_nothing(index: int) -> None:
    assert table([[0, index]]).place_at(3, 5) is None


def test_after_app_code_comes_code_that_is_not_ours() -> None:
    assert table([[0, 0], [10, -1]]).place_at(3, 10) is None


@pytest.mark.parametrize(
    "pairs",
    [
        None,
        {"0": 0},
        [0, 0],
        [[0]],
        [[0, 0, 0]],
        [[False, 0]],
        [[0, False]],
        [[0.0, 0]],
        [["0", 0]],
        [[0, "0"]],
        [[10, 0], [0, 1]],
        [[0, 0], [0, 1]],
        [[0, 0], "x"],
    ],
)
def test_a_damaged_line_does_not_resolve(pairs: object) -> None:
    assert table(pairs).place_at(3, 50) is None


@pytest.mark.parametrize(
    "place",
    [
        STOCK,
        "src/main.ts#module",
        "src/_a/-b/c.test.tsx#$el",
        "src/a.ts#_private2",
    ],
)
def test_a_well_shaped_place_is_answered(place: str) -> None:
    assert table([[0, 0]], [place]).place_at(3, 0) == place


@pytest.mark.parametrize(
    "place",
    [
        "src/../secrets.ts#x",
        "src/api/..#x",
        "src/.hidden.ts#x",
        "src//a.ts#x",
        "/src/a.ts#x",
        "lib/a.ts#x",
        "src/a.ts",
        "src/#x",
        "src/a.ts#",
        "src/a.ts#1x",
        "src/a.ts#a.b",
        "src/a.ts#x#y",
        "src/a.ts#x\n",
        "src/a b.ts#x",
        "src/a.ts#año",
        "src/año.ts#x",
        f"src/a.ts#{'x' * 300}",
        7,
        None,
    ],
)
def test_a_place_of_another_shape_is_never_answered(place: Any) -> None:
    assert table([[0, 0]], [place]).place_at(3, 0) is None


@pytest.mark.parametrize(
    ("places", "lines"),
    [({}, {}), (None, {}), ([], []), ([], None), ("src", {})],
)
def test_a_table_with_the_wrong_top_level_types_is_refused(places: Any, lines: Any) -> None:
    with pytest.raises(InvalidPlaceTable) as refusal:
        PlaceTable(places, lines)

    assert str(refusal.value) == "a place table does not have the accepted shape"


@pytest.mark.parametrize(
    ("places", "expected"),
    [
        ([CLIENT, STOCK, SALES], STOCK),
        ([STOCK, CLIENT], STOCK),
        (["src/api/client.ts#first", CLIENT], "src/api/client.ts#first"),
        ([CLIENT], CLIENT),
        ([], "unmapped"),
    ],
    ids=["client skipped", "first wins", "only client", "client alone", "none"],
)
def test_the_chosen_place_skips_the_api_client_when_another_resolves(
    places: list[str], expected: str
) -> None:
    assert chosen_place(places) == expected


@pytest.mark.parametrize(
    "place", ["src/api/client.tsx#x", "src/api/client.test.ts#x", "src/x/api/client.ts#x"]
)
def test_only_the_api_client_file_itself_is_the_client(place: str) -> None:
    assert not is_client_place(place)

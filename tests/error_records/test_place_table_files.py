"""`PlaceTableFiles` over a temporary directory and over the table the Vite plugin's own
test writes (web/scripts/placeTables.test.ts), so both sides hold to one format."""

import json
from pathlib import Path

import pytest

from app.error_records.adapters.place_table_files import PlaceTableFiles
from app.error_records.domain.front_report import Frame
from app.error_records.domain.place_table import InvalidPlaceTable, PlaceTable

CHECKOUT = Path(__file__).resolve().parents[2]
SHARED_TABLES = CHECKOUT / "web" / "scripts" / "fixtures" / "place-tables"
STOCK = "src/api/stock.ts#getStock"
CLIENT = "src/api/client.ts#request"


def read(directory: Path, chunk: str = "a.js") -> PlaceTable | None:
    return PlaceTableFiles(directory).table_for(Frame(chunk, 1, 0))


def test_it_reads_the_table_named_after_the_chunk(tmp_path: Path) -> None:
    content = {"places": [STOCK], "lines": {"1": [[0, 0]]}}
    (tmp_path / "a.js.json").write_text(json.dumps(content), encoding="utf-8")

    assert read(tmp_path) == PlaceTable([STOCK], {"1": [[0, 0]]})


@pytest.mark.parametrize("directory", ["", "missing"], ids=["no table", "no directory"])
def test_a_missing_table_is_none(tmp_path: Path, directory: str) -> None:
    assert read(tmp_path / directory) is None


@pytest.mark.parametrize(
    ("content", "failure"),
    [
        (b'{"places": [', json.JSONDecodeError),
        (b'{"places": ["\xff"], "lines": {}}', UnicodeDecodeError),
        (b'{"places": {}, "lines": {}}', InvalidPlaceTable),
        (b'{"places": [], "lines": []}', InvalidPlaceTable),
        (b'{"places": []}', KeyError),
        (b"[]", TypeError),
    ],
    ids=["bad JSON", "bad UTF-8", "places type", "lines type", "no lines", "not an object"],
)
def test_a_damaged_table_raises(tmp_path: Path, content: bytes, failure: type[Exception]) -> None:
    (tmp_path / "a.js.json").write_bytes(content)

    with pytest.raises(failure):
        read(tmp_path)


@pytest.mark.parametrize(
    ("line", "column", "expected"),
    [
        (1, 0, None),
        (1, 9, None),
        (1, 10, STOCK),
        (1, 19, STOCK),
        (1, 20, None),
        (2, 0, CLIENT),
        (3, 0, None),
    ],
)
def test_the_shared_table_resolves_its_positions(
    line: int, column: int, expected: str | None
) -> None:
    table = read(SHARED_TABLES, "shared-table.js")

    assert table is not None
    assert table.place_at(line, column) == expected

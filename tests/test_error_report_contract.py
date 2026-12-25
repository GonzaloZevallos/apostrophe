"""The marker header is one name on both sides: `MARKER_HEADER` for the API,
`web/src/api/errorReports.json` for the front."""

import json
from pathlib import Path

import pytest

from app.error_records.adapters.api_failures import MARKER_HEADER

CONTRACT = Path(__file__).resolve().parents[1] / "web" / "src" / "api" / "errorReports.json"


def assert_declares_the_marker(source: str) -> None:
    declared = json.loads(source)
    assert declared == {"marker": MARKER_HEADER}, "errorReports.json does not declare the marker"


def test_the_front_declares_the_marker_of_the_api() -> None:
    assert_declares_the_marker(CONTRACT.read_text(encoding="utf-8"))


@pytest.mark.parametrize(
    "source",
    [json.dumps({"marker": f"{MARKER_HEADER}-Other"}), json.dumps({})],
    ids=["another name", "no marker"],
)
def test_a_front_that_differs_is_refused(source: str) -> None:
    with pytest.raises(AssertionError, match="does not declare the marker"):
        assert_declares_the_marker(source)

"""`normalised_description` and `ProductDescription.of` against
`web/src/format/description.vectors.json`, the cases the server shares with a form's
character counter: the same text, counted and stored the same way."""

import json
import sys
from pathlib import Path
from typing import Any

import pytest

from app.catalog.domain.attributes import (
    DESCRIPTION_MAX_LENGTH,
    ProductDescription,
    normalised_description,
)
from app.catalog.domain.errors import DescriptionTooLong

VECTORS: dict[str, Any] = json.loads(
    (
        Path(__file__).resolve().parents[2] / "web" / "src" / "format" / "description.vectors.json"
    ).read_text(encoding="utf-8")
)


def _id(case: dict[str, Any]) -> str:
    return ascii(case["raw"])[:40]


@pytest.mark.parametrize("case", VECTORS["cases"], ids=_id)
def test_the_count_is_the_code_points_after_normalising(case: dict[str, Any]) -> None:
    assert len(normalised_description(case["raw"])) == case["count"]


@pytest.mark.parametrize("case", VECTORS["cases"], ids=_id)
def test_a_description_is_stored_cleared_or_refused_by_its_count(case: dict[str, Any]) -> None:
    if case["count"] > DESCRIPTION_MAX_LENGTH:
        assert case["stored"] is None
        with pytest.raises(DescriptionTooLong, match="at most 500 characters"):
            ProductDescription.of(case["raw"])
    elif case["count"] == 0:
        assert case["stored"] is None
        assert ProductDescription.of(case["raw"]) is None
    else:
        assert ProductDescription.of(case["raw"]) == ProductDescription(case["stored"])


def test_the_stripped_code_points_are_every_one_python_takes_for_a_space() -> None:
    spaces = [n for n in range(sys.maxunicode + 1) if chr(n).isspace()]

    assert VECTORS["stripped_code_points"] == spaces
    assert all(chr(n).strip() == "" for n in VECTORS["stripped_code_points"])

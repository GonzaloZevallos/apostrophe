"""The front's own header is one name and value on both sides: `app/front_header.py` for the
server and the Python callers, `FRONT_HEADER` in
`web/src/api/frontHeader.ts` for the front."""

import re
from pathlib import Path

import pytest

from app.front_header import FRONT_HEADER_NAME, FRONT_HEADER_VALUE

REPO_ROOT = Path(__file__).resolve().parents[1]
FRONT_HEADER_TS = REPO_ROOT / "web" / "src" / "api" / "frontHeader.ts"


def declaration(name: str, value: str) -> str:
    return f"export const FRONT_HEADER = {{ '{name}': '{value}' }} as const"


def assert_declares_front_header(source: str) -> None:
    found = len(re.findall(re.escape(declaration(FRONT_HEADER_NAME, FRONT_HEADER_VALUE)), source))
    assert found == 1, (
        f"frontHeader.ts declares FRONT_HEADER as app/front_header.py says {found} times, not once"
    )


def test_the_front_declares_the_header_of_app_front_header() -> None:
    assert_declares_front_header(FRONT_HEADER_TS.read_text(encoding="utf-8"))


@pytest.mark.parametrize(
    ("source", "found"),
    [
        (declaration(f"{FRONT_HEADER_NAME}-Other", FRONT_HEADER_VALUE), 0),
        (declaration(FRONT_HEADER_NAME, f"{FRONT_HEADER_VALUE}0"), 0),
        ("\n".join([declaration(FRONT_HEADER_NAME, FRONT_HEADER_VALUE)] * 2), 2),
    ],
    ids=["another name", "another value", "declared twice"],
)
def test_a_front_that_differs_is_refused(source: str, found: int) -> None:
    with pytest.raises(AssertionError, match=f"says {found} times, not once"):
        assert_declares_front_header(source)

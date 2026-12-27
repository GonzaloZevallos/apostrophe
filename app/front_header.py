"""The header the front puts on every write: a request that carries it came from the app."""

from typing import Final

FRONT_HEADER_NAME: Final[str] = "X-Apostrophe-Front"
FRONT_HEADER_VALUE: Final[str] = "1"

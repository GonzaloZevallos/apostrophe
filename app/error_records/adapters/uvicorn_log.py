"""Keeps exception messages and source lines out of uvicorn's own log.

Starlette re-raises every unexpected failure, so uvicorn logs it with its traceback, and a
failed start or shutdown arrives as traceback text. Either can carry personal data.
"""

import logging
import sys
import traceback
from typing import Final

_TRACEBACK: Final = "Traceback (most recent call last)"
_FAILED: Final = "the app raised an unexpected exception"
_NOT_RUNNING: Final = "the app failed to start or stop"


def _without_frames(record: logging.LogRecord) -> str:
    """A failed start or shutdown: the class name and where it happened, taken from the
    live exception and never from the text. Chained causes are left out."""
    _, exc, trace = sys.exc_info()
    if exc is None:
        return _NOT_RUNNING
    lines = [f"{_NOT_RUNNING}: {type(exc).__name__}"]
    lines += [
        f'  File "{frame.filename}", line {frame.lineno}, in {frame.name}'
        for frame in traceback.extract_tb(trace)
    ]
    return "\n".join(lines)


class _WithoutExceptionText(logging.Filter):
    def filter(self, record: logging.LogRecord) -> bool:
        try:
            if record.exc_info:
                kind = record.exc_info[0]
                text = _FAILED if kind is None else f"{_FAILED}: {kind.__name__}"
            elif _TRACEBACK in record.getMessage():
                text = _without_frames(record)
            else:
                return True
        except Exception:
            text = _FAILED
        record.msg = text
        record.args = None
        record.exc_info = None
        record.exc_text = None
        record.stack_info = None
        return True


# One object: `addFilter` ignores one the logger already holds, so apps do not stack them.
UVICORN_FILTER: Final = _WithoutExceptionText()


def filter_server_log() -> None:
    logging.getLogger("uvicorn.error").addFilter(UVICORN_FILTER)

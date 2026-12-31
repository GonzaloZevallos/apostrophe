"""What an unexpected API failure leaves: one Error record, read from the request's scope
and the exception, and the marker header its answer carries.

No exception message, repr or request value is read here.
"""

import contextlib
import inspect
import logging
from collections.abc import Sequence
from types import TracebackType
from typing import TYPE_CHECKING, Final

from fastapi.routing import iter_route_contexts
from starlette.routing import BaseRoute
from starlette.types import Scope

from app.route_template import route_template_of

if TYPE_CHECKING:
    from app.error_records.application.recorder import ErrorRecorder

# Also in `web/src/api/errorReports.json`; the API never reads that file.
MARKER_HEADER: Final[str] = "X-Apostrophe-Api-Failure"
MARKER_HEADERS: Final[dict[str, str]] = {MARKER_HEADER: "1"}

# Functions every request passes through: they are never where a failure elsewhere happened.
PASS_THROUGH: Final[frozenset[str]] = frozenset(
    {
        "app.static_spa.FrontNavigation.__call__",
        "app.money_route.MoneyJsonRoute.get_route_handler.<locals>.read_decimals",
        "app.product_photo.adapters.limited_body_route.LimitedBodyRoute.get_route_handler."
        "<locals>.limit_body",
    }
)

_NO_PLACE = "unknown"
_LOG = logging.getLogger("apostrophe.error_records")
_NOT_READ = "an API failure was not recorded"


class RouteUnderTwoPrefixes(RuntimeError):
    def __init__(self) -> None:
        # At start: a failure of that route could not name which of the two it was.
        super().__init__("one route is served under two prefixes")


def route_templates(routes: Sequence[BaseRoute]) -> dict[int, str]:
    """Each route's full template by `id(route)`: `scope["route"].path` lacks the parent
    prefix, and a route is not hashable."""
    templates: dict[int, str] = {}
    for context in iter_route_contexts(routes):
        template = context.path_format
        if template is None:
            continue
        if templates.setdefault(id(context.original_route), template) != template:
            raise RouteUnderTwoPrefixes
    return templates


def _frames(traceback: TracebackType | None) -> list[tuple[str, str]]:
    """`(module, qualified function name)` of each frame, outermost first."""
    frames = []
    while traceback is not None:
        frame = traceback.tb_frame
        frames.append((str(frame.f_globals.get("__name__")), frame.f_code.co_qualname))
        traceback = traceback.tb_next
    return frames


def _failure(exc: BaseException) -> BaseException:
    """`exc`, or its cause when Starlette wrapped a handled exception raised after the
    response had started. No other cause is unwrapped."""
    frames = _frames(exc.__traceback__)
    wrapped = bool(frames) and frames[-1][0] == "starlette._exception_handler"
    return exc.__cause__ if wrapped and exc.__cause__ is not None else exc


def _place(scope: Scope, frames: list[tuple[str, str]], background: bool) -> str:
    ours = [
        (index, f"{module}.{function}")
        for index, (module, function) in enumerate(frames)
        if module.startswith("app.")
    ]
    for index, name in reversed(ours):
        if name not in PASS_THROUGH or index == len(frames) - 1:
            return name
    endpoint = scope.get("endpoint")
    if not background and inspect.isfunction(endpoint):
        return f"{endpoint.__module__}.{endpoint.__qualname__}"
    return ours[-1][1] if ours else _NO_PLACE


def record_failure(scope: Scope, exc: BaseException) -> None:
    """Records the failure of the request or background task of `scope`. Never raises."""
    try:
        failure = _failure(exc)
        frames = _frames(failure.__traceback__)
        background = any(module == "starlette.background" for module, _ in frames)
        state = scope["app"].state
        # Background work has no route, even though the request that scheduled it had one.
        route = "" if background else route_template_of(scope)
        recorder: ErrorRecorder = state.error_recorder  # `State` is untyped
        recorder.record(type(failure).__name__, _place(scope, frames, background), route)
        return
    except Exception:
        pass
    # Outside the `except`, so a log handler that fails has no exception to print.
    with contextlib.suppress(Exception):
        _LOG.warning(_NOT_READ)

"""The full template of a request's route, read from the map `create_app` builds."""

from __future__ import annotations

from starlette.types import Scope


def route_template_of(scope: Scope) -> str:
    """Empty when the route is not in the map. A lookup that fails raises: the caller's
    guard decides what that does."""
    templates: dict[int, str] = scope["app"].state.route_templates  # `State` is untyped
    return templates.get(id(scope.get("route")), "")

"""The browser protection headers and the cache rule of every answer (the ADR 20261224 on
them). The one place that sets these headers.

Pure ASGI, wrapped around the whole middleware stack: a layer added with `add_middleware`
sits inside Starlette's `ServerErrorMiddleware` and never sees an unhandled 500.
"""

from __future__ import annotations

from typing import TYPE_CHECKING, Any

from fastapi import FastAPI
from starlette.datastructures import MutableHeaders

if TYPE_CHECKING:
    from starlette.types import ASGIApp, Message, Receive, Scope, Send

_PROTECTIONS = (
    ("X-Content-Type-Options", "nosniff"),
    # Invitation and reset tokens travel in paths.
    ("Referrer-Policy", "no-referrer"),
    # Clipboard and web share are not restricted: the front uses them.
    ("Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=(), usb=()"),
)

_STATIC_ANSWER = "app.browser_protection.static_answer"


def mark_static_answer(scope: Scope) -> None:
    """Says the static handler wrote the answer to `scope`: its `Cache-Control`, or the
    lack of one, stays as written. A mark, never a guess by path: the front and the API
    share some (docs/adr/0024)."""
    scope[_STATIC_ANSWER] = True


class _BrowserProtection:
    def __init__(self, app: ASGIApp, send_hsts: bool) -> None:
        self._app = app
        self._headers: tuple[tuple[str, str], ...] = _PROTECTIONS
        if send_hsts:
            # No `includeSubDomains` nor `preload`: the app speaks only for its own host.
            self._headers += (("Strict-Transport-Security", "max-age=31536000"),)

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self._app(scope, receive, send)
            return

        async def protected(message: Message) -> None:
            if message["type"] == "http.response.start":
                message.setdefault("headers", [])
                headers = MutableHeaders(scope=message)
                # Assigned, never appended: whatever the answer carried is replaced.
                for name, value in self._headers:
                    headers[name] = value
                if not scope.get(_STATIC_ANSWER, False):
                    headers["Cache-Control"] = "private, no-store"
            await send(message)

        await self._app(scope, receive, protected)


class ProtectedFastAPI(FastAPI):
    """A `FastAPI` whose every HTTP answer leaves through the protection layer.
    `send_hsts` comes from configuration, never from what a request says of itself; every
    other keyword is `FastAPI`'s own."""

    def __init__(self, *, send_hsts: bool, **kwargs: Any) -> None:
        super().__init__(**kwargs)
        self._send_hsts = send_hsts

    def build_middleware_stack(self) -> ASGIApp:
        return _BrowserProtection(super().build_middleware_stack(), self._send_hsts)

"""The browser protection headers and the cache rule of every answer, and the refusal of a
write that did not come from the app's own pages (the ADR 20261224 on both). The one place
that sets these headers and checks where a write comes from.

Pure ASGI, wrapped around the whole middleware stack: a layer added with `add_middleware`
sits inside Starlette's `ServerErrorMiddleware` and never sees an unhandled 500.
"""

from __future__ import annotations

from typing import TYPE_CHECKING, Any

from fastapi import FastAPI
from fastapi.security.utils import get_authorization_scheme_param
from starlette.datastructures import Headers, MutableHeaders
from starlette.responses import JSONResponse

from app.front_header import FRONT_HEADER_NAME, FRONT_HEADER_VALUE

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

_WRITE_METHODS = frozenset({"POST", "PUT", "PATCH", "DELETE"})
_CROSS_SITE_CODE = "request.cross_site"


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


def _from_the_app(headers: Headers) -> bool:
    scheme, token = get_authorization_scheme_param(headers.get("Authorization"))
    if scheme and token and scheme.lower() == "bearer":
        return True
    # Present at all, even empty or repeated, the browser's own word decides alone.
    fetch_sites = headers.getlist("Sec-Fetch-Site")
    if fetch_sites:
        return fetch_sites == ["same-origin"]
    return headers.get(FRONT_HEADER_NAME) == FRONT_HEADER_VALUE


class _WriteCheck:
    def __init__(self, app: ASGIApp) -> None:
        self._app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if (
            scope["type"] != "http"
            or scope["method"] not in _WRITE_METHODS
            or _from_the_app(Headers(scope=scope))
        ):
            await self._app(scope, receive, send)
            return
        refusal = JSONResponse(
            status_code=403,
            content={
                "detail": "This write did not come from the app's own pages",
                "code": _CROSS_SITE_CODE,
            },
        )
        await refusal(scope, receive, send)


class ProtectedFastAPI(FastAPI):
    """A `FastAPI` whose every HTTP answer leaves through the protection layer.
    `send_hsts` comes from configuration, never from what a request says of itself; every
    other keyword is `FastAPI`'s own."""

    def __init__(self, *, send_hsts: bool, **kwargs: Any) -> None:
        super().__init__(**kwargs)
        self._send_hsts = send_hsts

    def build_middleware_stack(self) -> ASGIApp:
        return _BrowserProtection(_WriteCheck(super().build_middleware_stack()), self._send_hsts)

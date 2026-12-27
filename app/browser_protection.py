"""The browser protection headers, the Content-Security-Policy and the cache rule of every
answer, and the refusal of a write that did not come from the app's own pages (the ADR
20261224 on them). The one place that sets these headers and checks where a write comes
from.

Pure ASGI, wrapped around the whole middleware stack: a layer added with `add_middleware`
sits inside Starlette's `ServerErrorMiddleware` and never sees an unhandled 500.
"""

from __future__ import annotations

import base64
import hashlib
import re
from typing import TYPE_CHECKING, Any

from fastapi import FastAPI
from fastapi.openapi.docs import (
    get_swagger_ui_html,
    get_swagger_ui_oauth2_redirect_html,
)
from fastapi.security.utils import get_authorization_scheme_param
from starlette.datastructures import Headers, MutableHeaders
from starlette.responses import JSONResponse

from app.front_header import FRONT_HEADER_NAME, FRONT_HEADER_VALUE

if TYPE_CHECKING:
    from collections.abc import Mapping

    from starlette.responses import HTMLResponse
    from starlette.types import ASGIApp, Message, Receive, Scope, Send

_PROTECTIONS = (
    ("X-Content-Type-Options", "nosniff"),
    # Invitation and reset tokens travel in paths.
    ("Referrer-Policy", "no-referrer"),
    # Clipboard and web share are not restricted: the front uses them.
    ("Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=(), usb=()"),
)

# What no policy gives up.
_LOCKED = "object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'"

# No `unsafe-inline`, `data:` nor `blob:`: a screen that needs one widens it in its own diff.
_APP_POLICY = f"default-src 'self'; script-src 'self'; style-src 'self'; {_LOCKED}"

# Where FastAPI's two documentation pages load their library, favicon and fonts from.
_JSDELIVR = "https://cdn.jsdelivr.net"
_FAVICON = "https://fastapi.tiangolo.com"

_STATIC_ANSWER = "app.browser_protection.static_answer"

_WRITE_METHODS = frozenset({"POST", "PUT", "PATCH", "DELETE"})
_CROSS_SITE_CODE = "request.cross_site"


def mark_static_answer(scope: Scope) -> None:
    """Says the static handler wrote the answer to `scope`: its `Cache-Control`, or the
    lack of one, stays as written. A mark, never a guess by path: the front and the API
    share some (docs/adr/0024)."""
    scope[_STATIC_ANSWER] = True


def _inline_script_sources(page: HTMLResponse) -> str:
    """The `sha256-` source of each inline script of a page FastAPI generates. Only ever of
    that generator's output: hashing a body on its way out would approve whatever script
    got into it."""
    scripts = re.findall(r"<script>(.*?)</script>", bytes(page.body).decode(), re.DOTALL)
    return " ".join(
        f"'sha256-{base64.b64encode(hashlib.sha256(script.encode()).digest()).decode()}'"
        for script in scripts
    )


def _documentation_policies(app: FastAPI) -> dict[str, str]:
    """One policy per documentation page `app` serves, by exact path, under the conditions
    of `FastAPI.setup`. Built from the app's attributes, with FastAPI's own HTML."""
    policies: dict[str, str] = {}
    if app.openapi_url and app.docs_url:
        redirect = app.swagger_ui_oauth2_redirect_url
        swagger = get_swagger_ui_html(
            openapi_url=app.openapi_url,
            title=f"{app.title} - Swagger UI",
            oauth2_redirect_url=redirect,
            init_oauth=app.swagger_ui_init_oauth,
            swagger_ui_parameters=app.swagger_ui_parameters,
        )
        # No validator.swagger.io: its badge would send the schema's address there.
        policies[app.docs_url] = (
            f"default-src 'none'; script-src {_JSDELIVR} {_inline_script_sources(swagger)}; "
            f"style-src {_JSDELIVR} 'unsafe-inline'; img-src 'self' data: {_FAVICON}; "
            f"connect-src 'self'; {_LOCKED}"
        )
        if redirect:
            hashes = _inline_script_sources(get_swagger_ui_oauth2_redirect_html())
            policies[redirect] = f"default-src 'none'; script-src {hashes}; {_LOCKED}"
    if app.openapi_url and app.redoc_url:
        policies[app.redoc_url] = (
            f"default-src 'none'; script-src {_JSDELIVR}; "
            f"style-src {_JSDELIVR} https://fonts.googleapis.com 'unsafe-inline'; "
            "font-src https://fonts.gstatic.com; "
            f"img-src 'self' data: {_FAVICON} https://cdn.redoc.ly; "
            f"connect-src 'self'; worker-src blob:; {_LOCKED}"
        )
    return policies


class _BrowserProtection:
    def __init__(self, app: ASGIApp, send_hsts: bool, page_policies: Mapping[str, str]) -> None:
        self._app = app
        self._page_policies = page_policies
        self._headers: tuple[tuple[str, str], ...] = _PROTECTIONS
        if send_hsts:
            # No `includeSubDomains` nor `preload`: the app speaks only for its own host.
            self._headers += (("Strict-Transport-Security", "max-age=31536000"),)

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self._app(scope, receive, send)
            return

        policy = self._page_policies.get(scope["path"], _APP_POLICY)

        async def protected(message: Message) -> None:
            if message["type"] == "http.response.start":
                message.setdefault("headers", [])
                headers = MutableHeaders(scope=message)
                # Assigned, never appended: whatever the answer carried is replaced.
                for name, value in self._headers:
                    headers[name] = value
                headers["Content-Security-Policy"] = policy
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
        return _BrowserProtection(
            _WriteCheck(super().build_middleware_stack()),
            self._send_hsts,
            _documentation_policies(self),
        )

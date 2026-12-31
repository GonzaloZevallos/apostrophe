"""The route class of the photo router: a request body is read only up to
`MAX_REQUEST_BODY_BYTES` (docs/product/product-photo.md).

FastAPI reads the whole body before any of our code runs, so the count is on the stream it
reads from: on the bytes received, never on `Content-Length`.
"""

from __future__ import annotations

from collections.abc import AsyncGenerator, Callable, Coroutine
from typing import Any

from fastapi import Request, Response
from fastapi.routing import APIRoute

from app.http_errors import Refused
from app.product_photo.domain.photo import MAX_REQUEST_BODY_BYTES, PhotoTooBig


class _LimitedBodyRequest(Request):
    async def stream(self) -> AsyncGenerator[bytes]:
        received = 0
        async for chunk in super().stream():
            received += len(chunk)
            if received > MAX_REQUEST_BODY_BYTES:
                # An `HTTPException`: FastAPI answers any other exception raised while it
                # reads the body with a 400 that has no code.
                raise Refused(413, str(PhotoTooBig()), PhotoTooBig.code)
            yield chunk


class LimitedBodyRoute(APIRoute):
    def get_route_handler(self) -> Callable[[Request], Coroutine[Any, Any, Response]]:
        handler = super().get_route_handler()

        async def limit_body(request: Request) -> Response:
            return await handler(_LimitedBodyRequest(request.scope, request.receive))

        return limit_body

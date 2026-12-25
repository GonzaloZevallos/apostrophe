"""The Front report: what the front may say about an error, checked before anything is
recorded. It is not the Error record: its frames are never stored.

The API's 422 returns a refusal's text, so every refusal has one fixed text and no cause
or context: nothing the client sent can leave through it.
"""

import re
from dataclasses import dataclass
from enum import StrEnum

from app.error_records.domain.record import release_or_unknown

MAX_FRAMES = 10

# Spelled out in ASCII, and the first character is never a dot.
_CHUNK = re.compile(r"[A-Za-z0-9_-][A-Za-z0-9_.-]*\.js")
_MAX_CHUNK = 200


class FrontErrorKind(StrEnum):
    """NetworkError and AbortError are left out on purpose: they are never Error records."""

    ERROR = "Error"
    AGGREGATE_ERROR = "AggregateError"
    EVAL_ERROR = "EvalError"
    RANGE_ERROR = "RangeError"
    REFERENCE_ERROR = "ReferenceError"
    SYNTAX_ERROR = "SyntaxError"
    TYPE_ERROR = "TypeError"
    URI_ERROR = "URIError"
    DOM_EXCEPTION = "DOMException"
    UNREADABLE_ANSWER = "UnreadableAnswer"
    SERVER_ERROR_NOT_FROM_API = "ServerErrorNotFromApi"
    UNKNOWN_REFUSAL = "UnknownRefusal"
    OTHER_THROWN = "OtherThrown"


_KINDS = frozenset(kind.value for kind in FrontErrorKind)

# Every screen of `web/src/routes.ts` and the public pages, never the catch-all `*`: the
# Error record refuses it, so the whole record would be lost.
ROUTE_TEMPLATES: frozenset[str] = frozenset(
    {
        "/",
        "/login",
        "/invitation/:token",
        "/reset/:token",
        "/sales",
        "/sales/new",
        "/sales/:id",
        "/customers",
        "/customers/new",
        "/customers/:id",
        "/customers/:id/edit",
        "/customers/:id/payment",
        "/varieties",
        "/varieties/new",
        "/varieties/archived",
        "/varieties/:id",
        "/varieties/:id/prices",
        "/varieties/:id/prices/new",
        "/varieties/:id/entries",
        "/varieties/catalog",
        "/varieties/entries",
        "/varieties/entries/new",
        "/varieties/entries/:id",
        "/withdrawals/new",
        "/withdrawals/:id",
        "/withdrawals/:id/edit",
        "/expenses",
        "/expenses/new",
        "/analysis",
        "/settings",
        "/settings/business",
        "/settings/users",
        "/settings/prices",
        "/settings/prices/customer-types",
        "/settings/payments",
        "/settings/payments/methods",
        "/settings/payments/methods/archived",
        "/settings/integrations",
        "/settings/catalog-message",
        "/settings/expense-categories",
        "/settings/currency",
        "/settings/withdrawal-reasons",
        "/settings/appearance",
        "/settings/account",
        "/onboarding",
        "/onboarding/variety",
        "/onboarding/stock",
        "/onboarding/catalog-message",
        "/onboarding/bot",
        "/onboarding/partner",
        "/onboarding/categories",
        "/onboarding/done",
    }
)


class InvalidFrontReport(ValueError):
    def __init__(self) -> None:
        super().__init__("a front error report field does not have the accepted shape")


def _is_position(value: object) -> bool:
    return type(value) is int and value >= 0


@dataclass(frozen=True)
class Frame:
    chunk: str
    line: int
    column: int

    def __post_init__(self) -> None:
        if not (
            type(self.chunk) is str
            and len(self.chunk) <= _MAX_CHUNK
            and _CHUNK.fullmatch(self.chunk)
            and _is_position(self.line)
            and _is_position(self.column)
        ):
            raise InvalidFrontReport()


@dataclass(frozen=True)
class FrontReport:
    """`kind` is a plain `str`, never a `FrontErrorKind` member: the Error record takes
    only an exact `str`. An unknown route or a bad release costs that value alone."""

    kind: str
    route: str
    release: str
    frames: tuple[Frame, ...]

    def __post_init__(self) -> None:
        # The type is checked first: an unhashable kind would raise TypeError.
        if not (
            type(self.kind) is str
            and self.kind in _KINDS
            and type(self.frames) is tuple
            and len(self.frames) <= MAX_FRAMES
            and all(type(item) is Frame for item in self.frames)
        ):
            raise InvalidFrontReport()
        if not (type(self.route) is str and self.route in ROUTE_TEMPLATES):
            object.__setattr__(self, "route", "")
        object.__setattr__(self, "release", release_or_unknown(self.release))

"""The trace of a sale whose payment facts cannot be reconciled (CONTEXT.md: Payment
state): one log line per sale for the Operator, naming the Business id and the Sale
number and nothing else, and one Error record per response, naming neither. No Note,
name, phone, amount or Balance, and never the exception or its traceback."""

import contextlib
import logging
from collections.abc import Sequence

from starlette.types import Scope

from app.route_template import route_template_of
from app.sales.application.ports import UnexpectedStates
from app.sales.application.sale_bill import view_payment

logger = logging.getLogger("apostrophe.sales")


def log_unreconciled(business_id: int, number: int) -> None:
    logger.warning(
        "sale payment facts cannot be reconciled: business %d, sale %d", business_id, number
    )


class UnreconciledReporter:
    """What one response reports of its broken sales. Built for one request."""

    def __init__(self, scope: Scope, business_id: int) -> None:
        self._scope = scope
        self._business_id = business_id

    def report(self, numbers: Sequence[int]) -> None:
        """Called once per response, with the Sale number of each broken sale in it."""
        for number in numbers:
            log_unreconciled(self._business_id, number)
        if not numbers:
            return
        # A record that cannot be kept changes nothing for the answer.
        with contextlib.suppress(Exception):
            # Starlette's `State` is untyped; `create_app` always assigns the port.
            states: UnexpectedStates = self._scope["app"].state.sales_unexpected_states
            route = route_template_of(self._scope)
            if route:
                place = f"{view_payment.__module__}.{view_payment.__qualname__}"
                states.record("UnreconciledSale", place, route)

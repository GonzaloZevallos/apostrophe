"""What Voiding a sale would do to the money (CONTEXT.md: Void effect,
docs/product/void-effect.md). Pure: nothing is read, computed from a Balance or stored."""

from dataclasses import dataclass

from app.sales.application.ports import BalanceAfter, SaleView
from app.sales.domain.sale_bill import SalePayment


@dataclass(frozen=True)
class OnTheSpotEffect:
    """The On-the-spot payment deleted with the sale: what was paid, never the sale's
    total, and its method's current name."""

    amount: int
    method: str


@dataclass(frozen=True)
class VoidEffect:
    """A figure that cannot be given is `None`, never 0."""

    on_the_spot: OnTheSpotEffect | None
    balance_after: BalanceAfter | None


def void_effect_of(
    view: SaleView, payment: SalePayment | None, without_sale: BalanceAfter | None
) -> VoidEffect:
    """`payment` is the sale's reconciled payment facts, `None` when they cannot be, and
    then neither figure is given. `without_sale` is Settlement's Balance with the sale
    taken out, `None` when there is none to give."""
    if payment is None:
        return VoidEffect(None, None)
    spot = view.sale.payment
    if spot is None:
        return VoidEffect(None, without_sale)
    assert spot.label is not None, "a sale read for a screen labels its payment method"
    return VoidEffect(OnTheSpotEffect(spot.amount, spot.label.name), without_sale)

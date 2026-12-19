"""The summed quantities a panel period, an analysis month header and a week or month row
still carry on the wire while consumers move off them: declared once, subtracted by the key-set
checks instead of being listed in them."""

from typing import Any

SUMMED_PERIOD_KEYS = {"quantity", "quantity_sold", "quantity_gifted"}


def without_summed(container: dict[str, Any]) -> dict[str, Any]:
    """A panel period, analysis month header or week/month row without its summed quantities;
    what a Product row inside holds is left whole."""
    return {key: value for key, value in container.items() if key not in SUMMED_PERIOD_KEYS}

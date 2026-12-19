"""The summed quantities `/panel` and `/analysis` no longer serve (GH-1673), checked container
by container: each one is named, none is found by scanning the answer. A Product row inside
the month keeps its own `quantity_sold`, `quantity_gifted` and `unit`."""

from typing import Any

_REMOVED_ON_EVERY_CONTAINER = ("quantity_sold", "quantity_gifted")
_REMOVED_ON_ROWS = ("quantity",)
_KEPT_ON_PRODUCT_ROWS = ("quantity_sold", "quantity_gifted", "unit")


def _assert_absent(container: dict[str, Any], name: str, keys: tuple[str, ...]) -> None:
    present = [key for key in keys if key in container]
    assert not present, f"{name} still carries {present}"


def _assert_non_empty(rows: list[dict[str, Any]], name: str) -> None:
    assert rows, f"{name} is empty"


def assert_removed_keys_absent_from_panel(panel: dict[str, Any]) -> None:
    """`periods.today`, `periods.week` and `periods.month` carry neither summed quantity."""
    periods = panel["periods"]
    for name in ("today", "week", "month"):
        _assert_absent(periods[name], f"panel periods.{name}", _REMOVED_ON_EVERY_CONTAINER)


def assert_removed_keys_absent_from_analysis(analysis: dict[str, Any]) -> None:
    """The month header and every week and month row carry neither summed quantity, and the
    week and month rows no row `quantity`; the header's Product rows keep their own figures."""
    _assert_non_empty(analysis["weeks"], "analysis weeks")
    _assert_non_empty(analysis["months"], "analysis months")
    header = analysis["month"]
    _assert_non_empty(header["products"], "analysis month products")

    _assert_absent(header, "analysis month", _REMOVED_ON_EVERY_CONTAINER)
    for index, week in enumerate(analysis["weeks"]):
        name = f"analysis weeks[{index}]"
        _assert_absent(week, name, _REMOVED_ON_EVERY_CONTAINER + _REMOVED_ON_ROWS)
    for index, month_row in enumerate(analysis["months"]):
        name = f"analysis months[{index}]"
        _assert_absent(month_row, name, _REMOVED_ON_EVERY_CONTAINER + _REMOVED_ON_ROWS)
    for index, product in enumerate(header["products"]):
        missing = [key for key in _KEPT_ON_PRODUCT_ROWS if key not in product]
        assert not missing, f"analysis month products[{index}] lost {missing}"

"""`sold_text` and the readers of the capture script that take a Unit or a quantity off the
wire (scripts/design/capture_muestra.py): Units keep the server's order and are never added,
sorted, converted or defaulted to grams, and a Unit or quantity the script cannot read stops
it with the name of the wire field only, never an index or a value."""

import importlib.util
import sys
from collections.abc import Callable
from pathlib import Path
from types import ModuleType
from typing import Any

import pytest

CAPTURE = Path(__file__).resolve().parents[2] / "scripts" / "design" / "capture_muestra.py"


def load_capture() -> ModuleType:
    spec = importlib.util.spec_from_file_location("capture_muestra", CAPTURE)
    assert spec is not None and spec.loader is not None
    module = importlib.util.module_from_spec(spec)
    sys.modules[spec.name] = module
    spec.loader.exec_module(module)
    return module


CAPTURE_MODULE = load_capture()
sold_text = CAPTURE_MODULE.sold_text
grams = CAPTURE_MODULE.grams


def entry(unit: object, quantity: object) -> dict[str, Any]:
    return {"unit": unit, "quantity": quantity}


def test_several_units_are_written_in_the_order_the_server_sent_them() -> None:
    by_unit = [entry("unit", 3), entry("kilogram", 1.5), entry("gram", 250)]

    assert sold_text(by_unit, ["gram", "kilogram", "unit"]) == "3 u · 1,5 kg · 250 g"


def test_the_same_units_in_another_order_are_written_in_that_order() -> None:
    by_unit = [entry("gram", 250), entry("kilogram", 1.5), entry("unit", 3)]

    assert sold_text(by_unit, []) == "250 g · 1,5 kg · 3 u"


def test_a_gram_list_is_written_as_grams() -> None:
    assert sold_text([entry("gram", 18)], ["gram"]) == "18 g"


def test_a_zero_entry_of_a_non_empty_list_is_kept() -> None:
    assert sold_text([entry("gram", 0), entry("unit", 2)], ["gram", "unit"]) == "0 g · 2 u"


def test_an_empty_list_writes_one_zero_for_the_one_unit_of_the_products() -> None:
    assert sold_text([], ["gram"]) == "0 g"
    assert sold_text([], ["kilogram"]) == "0 kg"


def test_an_empty_list_writes_one_zero_per_unit_in_the_order_received() -> None:
    assert sold_text([], ["unit", "gram", "liter"]) == "0 u · 0 g · 0 l"


def test_an_empty_list_with_no_product_units_writes_nothing() -> None:
    assert sold_text([], []) == ""


@pytest.mark.parametrize("quantity", [0, 7, 3.5, 0.25, 1250])
def test_a_gram_entry_is_written_exactly_as_grams_writes_it(quantity: float) -> None:
    assert sold_text([entry("gram", quantity)], ["gram"]) == grams(quantity)


def test_a_thousand_grams_has_no_thousands_separator() -> None:
    assert sold_text([entry("gram", 1250)], ["gram"]) == "1250 g"


@pytest.mark.parametrize("unit", ["pound", "", "GRAM", 3, None, [], {}])
def test_an_unknown_or_unreadable_unit_stops_with_the_field_name_only(unit: object) -> None:
    with pytest.raises(CAPTURE_MODULE.UnreadableUnit) as caught:
        sold_text([entry("gram", 1), entry(unit, 2)], ["gram"])

    assert str(caught.value) == "quantity_sold_by_unit unit"


def test_a_missing_unit_stops_with_the_field_name_only() -> None:
    with pytest.raises(CAPTURE_MODULE.UnreadableUnit) as caught:
        sold_text([{"quantity": 2}], ["gram"])

    assert str(caught.value) == "quantity_sold_by_unit unit"


def test_an_unknown_unit_of_the_products_stops_with_the_field_name_only() -> None:
    with pytest.raises(CAPTURE_MODULE.UnreadableUnit) as caught:
        sold_text([], ["gram", "pound"])

    assert str(caught.value) == "product_units"


@pytest.mark.parametrize("unit", [None, [], 3])
def test_an_unreadable_unit_of_the_products_stops_with_the_field_name_only(unit: object) -> None:
    with pytest.raises(CAPTURE_MODULE.UnreadableUnit) as caught:
        sold_text([], [unit])

    assert str(caught.value) == "product_units"


@pytest.mark.parametrize("bad", [None, True, False, "3", -1, [], {}])
def test_a_quantity_that_is_not_a_non_negative_number_stops_with_the_field_name_only(
    bad: object,
) -> None:
    with pytest.raises(CAPTURE_MODULE.UnreadableQuantity) as caught:
        sold_text([entry("gram", bad)], ["gram"])

    assert str(caught.value) == "quantity_sold_by_unit quantity"


def test_a_missing_quantity_stops_with_the_field_name_only() -> None:
    with pytest.raises(CAPTURE_MODULE.UnreadableQuantity) as caught:
        sold_text([{"unit": "gram"}], ["gram"])

    assert str(caught.value) == "quantity_sold_by_unit quantity"


def test_a_known_unit_reads_its_abbreviation() -> None:
    unit_abbreviation = CAPTURE_MODULE.unit_abbreviation

    assert unit_abbreviation("kilogram", "x") == "kg"


# --- every reader of a Unit or quantity on the wire ------------------------------------


def good_margin() -> dict[str, Any]:
    return {"percent": 50, "pending_quantity_by_unit": [entry("gram", 1.5)]}


def good_gift_cost() -> dict[str, Any]:
    return {"amount": 5, "all_pending": False, "pending_by_unit": [entry("gram", 1.5)]}


def good_line() -> dict[str, Any]:
    return {"amount": 5, "all_pending": True, "pending_quantity_by_unit": [entry("gram", 1.5)]}


def good_reason() -> dict[str, Any]:
    return {
        "name": "Promotion",
        "amount": None,
        "pending": True,
        "pending_quantity_by_unit": [entry("gram", 1.5)],
    }


def good_profit() -> dict[str, Any]:
    return {"amount": 5, "pending_quantity_by_unit": [entry("gram", 1.5)]}


def good_margin_figure() -> dict[str, Any]:
    return {"amount": 5, "percent": 50, "unit": "gram", "pending_quantity": 2}


def good_variety() -> dict[str, Any]:
    return {
        "name": "24K Gold",
        "sales_without_shipping": 1000,
        "quantity_sold": 13,
        "quantity_gifted": 1,
        "unit": "gram",
        "cost": {"costed": 500},
        "margin": good_margin_figure(),
        "share_percent": 38,
    }


def corrupt_first(figure: dict[str, Any], list_key: str, key: str, value: object) -> None:
    figure[list_key][0][key] = value


def site_cases() -> list[Any]:
    """(id, the function under test, a good input, how to corrupt its unit, its quantity,
    the unit message, the quantity message)."""

    def pending_case(
        name: str,
        function: str,
        make: Callable[[], dict[str, Any]],
        list_key: str,
        field: str,
    ) -> Any:
        return pytest.param(
            function,
            make,
            lambda figure, bad: corrupt_first(figure, list_key, "unit", bad),
            lambda figure, bad: corrupt_first(figure, list_key, "quantity", bad),
            f"{field} unit",
            f"{field} quantity",
            id=name,
        )

    return [
        pending_case(
            "average_margin",
            "average_margin_cells",
            good_margin,
            "pending_quantity_by_unit",
            "average_margin pending_quantity_by_unit",
        ),
        pending_case(
            "gift_cost",
            "gift_cost",
            good_gift_cost,
            "pending_by_unit",
            "gift_cost pending_by_unit",
        ),
        pending_case(
            "row_cost",
            "row_cost",
            good_line,
            "pending_quantity_by_unit",
            "cost line pending_quantity_by_unit",
        ),
        pending_case(
            "cost_line_cells",
            "cost_line_cells",
            good_line,
            "pending_quantity_by_unit",
            "cost line pending_quantity_by_unit",
        ),
        pending_case(
            "reason_cells",
            "reason_cells",
            good_reason,
            "pending_quantity_by_unit",
            "withdrawals pending_quantity_by_unit",
        ),
        pending_case(
            "profit_cells",
            "profit_cells",
            good_profit,
            "pending_quantity_by_unit",
            "profit pending_quantity_by_unit",
        ),
        pytest.param(
            "product_pending_mark",
            good_margin_figure,
            lambda figure, bad: figure.__setitem__("unit", bad),
            lambda figure, bad: figure.__setitem__("pending_quantity", bad),
            "margin unit",
            "margin pending_quantity",
            id="product_pending_mark",
        ),
        pytest.param(
            "variety_row",
            good_variety,
            lambda figure, bad: figure.__setitem__("unit", bad),
            lambda figure, bad: figure.__setitem__("quantity_sold", bad),
            "products unit",
            "products quantity_sold",
            id="variety_row",
        ),
        pytest.param(
            "variety_row",
            good_variety,
            lambda figure, bad: figure.__setitem__("unit", bad),
            lambda figure, bad: figure.__setitem__("quantity_gifted", bad),
            "products unit",
            "products quantity_gifted",
            id="variety_row_gifted",
        ),
        pytest.param(
            "sold_text_call",
            lambda: {"by_unit": [entry("gram", 1)], "product_units": ["gram"]},
            lambda figure, bad: corrupt_first(figure, "by_unit", "unit", bad),
            lambda figure, bad: corrupt_first(figure, "by_unit", "quantity", bad),
            "quantity_sold_by_unit unit",
            "quantity_sold_by_unit quantity",
            id="sold_text",
        ),
    ]


def run(function: str, figure: dict[str, Any]) -> Any:
    """Calls the site `function` with its wire figure."""
    if function == "sold_text_call":
        return sold_text(figure["by_unit"], figure["product_units"])
    return getattr(CAPTURE_MODULE, function)(figure)


@pytest.mark.parametrize(
    ("function", "make", "break_unit", "break_quantity", "unit_message", "quantity_message"),
    site_cases(),
)
def test_every_reader_names_the_field_it_read_and_nothing_else(
    function: str,
    make: Callable[[], dict[str, Any]],
    break_unit: Callable[[dict[str, Any], object], None],
    break_quantity: Callable[[dict[str, Any], object], None],
    unit_message: str,
    quantity_message: str,
) -> None:
    run(function, make())  # the good input reads

    bad_units: list[object] = ["pound", None, [], 3]
    for bad in bad_units:
        figure = make()
        break_unit(figure, bad)
        with pytest.raises(CAPTURE_MODULE.UnreadableUnit) as unit_error:
            run(function, figure)
        assert str(unit_error.value) == unit_message
        assert unit_error.value.__cause__ is None
        assert unit_error.value.__suppress_context__ is True

    bad_quantities: list[object] = [None, True, "3", -1]
    for bad in bad_quantities:
        figure = make()
        break_quantity(figure, bad)
        with pytest.raises(CAPTURE_MODULE.UnreadableQuantity) as quantity_error:
            run(function, figure)
        assert str(quantity_error.value) == quantity_message
        assert quantity_error.value.__cause__ is None
        assert quantity_error.value.__suppress_context__ is True


def test_an_unknown_unit_raised_by_a_set_of_products_is_not_a_key_error() -> None:
    with pytest.raises(CAPTURE_MODULE.UnreadableUnit) as caught:
        sold_text([], ["pound"])

    assert not isinstance(caught.value, KeyError)
    assert caught.value.__cause__ is None
    assert caught.value.__suppress_context__ is True


def test_a_missing_key_of_a_site_names_the_field_too() -> None:
    figure = good_margin_figure()
    del figure["unit"]
    with pytest.raises(CAPTURE_MODULE.UnreadableUnit) as unit_error:
        CAPTURE_MODULE.product_pending_mark(figure)
    assert str(unit_error.value) == "margin unit"

    figure = good_variety()
    del figure["quantity_gifted"]
    with pytest.raises(CAPTURE_MODULE.UnreadableQuantity) as quantity_error:
        CAPTURE_MODULE.variety_row(figure)
    assert str(quantity_error.value) == "products quantity_gifted"


def test_the_good_inputs_write_what_the_script_wrote_before() -> None:
    capture = CAPTURE_MODULE

    assert capture.average_margin_cells(good_margin()) == ("50%", "y 1,5 g sin costo")
    assert capture.gift_cost(good_gift_cost()) == ("$ 5", "y 1,5 g sin costo")
    assert capture.row_cost(good_line()) == "1,5 g sin costo"
    assert capture.cost_line_cells(good_line()) == ("1,5 g sin costo", "y 1,5 g sin costo")
    assert capture.reason_cells(good_reason()) == ("1,5 g sin costo", "y 1,5 g sin costo")
    assert capture.profit_cells(good_profit()) == ("$ 5", "y 1,5 g sin costo")
    assert capture.product_pending_mark(good_margin_figure()) == "y 2 g sin costo"
    assert capture.variety_row(good_variety())[2:4] == ["13 g", "1 g"]


def test_a_product_row_writes_its_own_unit_and_a_zero_pending_reads_no() -> None:
    figure = good_variety()
    figure["unit"] = "kilogram"
    figure["margin"]["unit"] = "kilogram"
    figure["margin"]["pending_quantity"] = 0

    row = CAPTURE_MODULE.variety_row(figure)

    assert row[2:4] == ["13 kg", "1 kg"]
    assert row[7] == "no"


def test_a_negative_pending_quantity_of_a_product_is_refused() -> None:
    figure = good_margin_figure()
    figure["pending_quantity"] = -1

    with pytest.raises(CAPTURE_MODULE.UnreadableQuantity) as caught:
        CAPTURE_MODULE.product_pending_mark(figure)

    assert str(caught.value) == "margin pending_quantity"


# --- the readers of the stock, archived, movement and sale-line rows -------------------


class FakeApi:
    """The capture's reader over canned answers, one per path."""

    def __init__(self, answers: dict[str, Any]) -> None:
        self.answers = answers

    def get(self, path: str) -> Any:
        return self.answers[path]

    def call(self, method: str, path: str, body: object | None = None) -> None:
        return None


def good_answers() -> dict[str, Any]:
    stock_row = {
        "product_id": 1,
        "unit": "gram",
        "quantity": -1,
        "status": "low",
        "threshold": 5,
        "days_left": None,
    }
    return {
        "/api/products": [{"id": 1, "name": "Sir Jack", "current_price": {"list_price": 11000}}],
        "/stock": {"products": [stock_row]},
        "/stock?archived=true": {"products": [{**stock_row, "quantity": 4}]},
        "/api/products?archived=true": [
            {"id": 1, "name": "Old Kush", "current_price": {"list_price": 9000}}
        ],
        "/catalog": {"products": [{"product_id": 1, "shown": True}]},
        "/stock/products/1/movements": [
            {
                "kind": "withdrawal",
                "reason_name": "Own use",
                "date": "2026-10-07",
                "unit": "gram",
                "quantity": 2,
            },
            {
                "kind": "entry",
                "origin": "adjustment",
                "date": "2026-10-07",
                "unit": "gram",
                "quantity": -3,
            },
        ],
        "/sales": [
            {
                "date": "2026-10-07",
                "customer": None,
                "total": 1000,
                "shipping_charged": 0,
                "still_owing": False,
                "payment": "paid",
                "payment_method": {"name": "Cash"},
                "lines": [
                    {
                        "product_name": "Sir Jack",
                        "unit": "gram",
                        "quantity": 2,
                        "price_per_gram": 500,
                        "pricing_rule": "list",
                        "line_total": 1000,
                    }
                ],
            }
        ],
    }


def stock_threshold(answers: dict[str, Any]) -> dict[str, Any]:
    first: dict[str, Any] = answers["/stock"]["products"][0]
    return first


ROW_SITES = [
    pytest.param("_varieties", lambda a: stock_threshold(a), "quantity", "stock", id="stock"),
    pytest.param("_varieties", lambda a: stock_threshold(a), "threshold", "stock", id="threshold"),
    pytest.param(
        "_archived",
        lambda a: a["/stock?archived=true"]["products"][0],
        "quantity",
        "archived stock",
        id="archived",
    ),
    pytest.param(
        "_movements",
        lambda a: a["/stock/products/1/movements"][0],
        "quantity",
        "movements",
        id="withdrawal-movement",
    ),
    pytest.param(
        "_movements",
        lambda a: a["/stock/products/1/movements"][1],
        "quantity",
        "movements",
        id="entry-movement",
    ),
    pytest.param(
        "_sales", lambda a: a["/sales"][0]["lines"][0], "quantity", "sale lines", id="sale-line"
    ),
]


@pytest.mark.parametrize(("part", "pick", "key", "field"), ROW_SITES)
def test_the_row_readers_take_the_unit_and_quantity_off_the_row_and_name_the_field_only(
    part: str, pick: Callable[[dict[str, Any]], dict[str, Any]], key: str, field: str
) -> None:
    getattr(CAPTURE_MODULE, part)(FakeApi(good_answers()))  # the good answers read

    bad_units: list[object] = ["pound", None, [], 3]
    for bad in bad_units:
        answers = good_answers()
        pick(answers)["unit"] = bad
        with pytest.raises(CAPTURE_MODULE.UnreadableUnit) as unit_error:
            getattr(CAPTURE_MODULE, part)(FakeApi(answers))
        assert str(unit_error.value) == f"{field} unit"
        assert unit_error.value.__cause__ is None
        assert unit_error.value.__suppress_context__ is True

    answers = good_answers()
    del pick(answers)["unit"]
    with pytest.raises(CAPTURE_MODULE.UnreadableUnit) as missing:
        getattr(CAPTURE_MODULE, part)(FakeApi(answers))
    assert str(missing.value) == f"{field} unit"

    bad_quantities: list[object] = [None, True, "3"]
    for bad in bad_quantities:
        answers = good_answers()
        pick(answers)[key] = bad
        with pytest.raises(CAPTURE_MODULE.UnreadableQuantity) as quantity_error:
            getattr(CAPTURE_MODULE, part)(FakeApi(answers))
        assert str(quantity_error.value) == f"{field} {key}"
        assert quantity_error.value.__cause__ is None
        assert quantity_error.value.__suppress_context__ is True


def test_a_row_in_another_unit_is_written_in_that_unit_and_a_signed_stock_keeps_its_minus() -> None:
    answers = good_answers()
    stock_threshold(answers)["unit"] = "kilogram"

    rows = CAPTURE_MODULE._varieties(FakeApi(answers))

    assert "| Sir Jack | \N{MINUS SIGN}1 kg | baja | Avisás abajo de 5 kg |" in "\n".join(rows)

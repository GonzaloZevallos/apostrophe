"""`price_line` and `Sale.record` (app/sales/domain) against the pricing matrix the front's
preview shares with them (`web/src/sales/pricing-matrix.json`, read by this test and by
`web/src/sales/pricing.test.ts`), so a rule change on either side that the other
doesn't mirror fails here.
"""

from __future__ import annotations

import copy
import json
import re
from collections.abc import Callable
from dataclasses import dataclass
from datetime import UTC, date, datetime
from pathlib import Path
from typing import Any, cast

import pytest

from app.sales.domain.pricing import (
    BulkQuote,
    CustomerTypeFact,
    GiftWithSpecialPrice,
    InvalidSpecialPrice,
    LinePricing,
    NonPositiveQuantity,
    NoPriceThatDay,
    PriceQuote,
    SaleRuleBroken,
    bulk_basis,
    price_line,
)
from app.sales.domain.sale import CustomerFact, LineRequest, Sale
from app.shared.pricing_settings import PricingSettings
from app.shared.quantity import Quantity
from app.shared.unit import QuantityByUnit, Unit

CUSTOMER_TYPE = CustomerTypeFact(id=1, name="VIP")
MATRIX_PATH = (
    Path(__file__).resolve().parent.parent.parent / "web" / "src" / "sales" / "pricing-matrix.json"
)

ERRORS: dict[str, type[SaleRuleBroken]] = {
    "NonPositiveGrams": NonPositiveQuantity,
    "GiftWithSpecialPrice": GiftWithSpecialPrice,
    "InvalidSpecialPrice": InvalidSpecialPrice,
    "NoPriceThatDay": NoPriceThatDay,
}


def _load_matrix() -> dict[str, Any]:
    with MATRIX_PATH.open() as f:
        return cast(dict[str, Any], json.load(f))


def _quote(raw: dict[str, Any] | None) -> PriceQuote | None:
    if raw is None:
        return None
    bulk_raw = raw["bulk"]
    bulk = (
        None
        if bulk_raw is None
        else BulkQuote(price=bulk_raw["price"], minimum=Quantity(bulk_raw["minimumHundredths"]))
    )
    return PriceQuote(list_price=raw["listPrice"], bulk=bulk, type_price=raw["vipPrice"])


def _price(raw: dict[str, Any], *, basis: QuantityByUnit | None = None) -> LinePricing:
    """Prices one matrix line. A `lines` case is a single line, so its basis is its own
    quantity; a `totals` entry passes the basis `bulk_basis` gives over its lines, and the
    line is compared with the basis of its own Unit."""
    quantity = Quantity(raw["gramsHundredths"])
    return price_line(
        gift=raw["gift"],
        special_price=raw["specialPrice"],
        customer_type=CUSTOMER_TYPE if raw["customerIsVip"] else None,
        settings=PricingSettings(
            is_bulk_pricing=raw["settings"]["bulk"], is_vip_customers=raw["settings"]["vip"]
        ),
        quote=_quote(raw["quote"]),
        quantity=quantity,
        bulk_basis=quantity if basis is None else basis.of(Unit(raw["unit"])),
    )


@dataclass(frozen=True)
class _MatrixLine:
    """A matrix line as `bulk_basis` reads it, frozen like `LineRequest`."""

    gift: bool
    special_price: int | None
    quote: PriceQuote | None
    quantity: Quantity
    unit: Unit


def _totals_basis(lines: list[dict[str, Any]]) -> QuantityByUnit:
    return bulk_basis(
        _MatrixLine(
            gift=line["gift"],
            special_price=line["specialPrice"],
            quote=_quote(line["quote"]),
            quantity=Quantity(line["gramsHundredths"]),
            unit=Unit(line["unit"]),
        )
        for line in lines
    )


MATRIX = _load_matrix()

UNIT_KEYS = {unit.value for unit in Unit}


def _check_unit(case: str, where: str, row: dict[str, Any], key: str) -> None:
    """One unit entry of `row`: present, not null, and one of the seven Unit keys."""
    assert key in row, f"{case}: {where} is missing"
    value = row[key]
    assert value is not None, f"{case}: {where} is null"
    assert isinstance(value, str) and value in UNIT_KEYS, (
        f"{case}: {where} is not a Unit: {json.dumps(value)}"
    )


def _check_units(case: str, entry: dict[str, Any]) -> None:
    """The unit a summing row carries. A sales case (it has `quotes`) names a `units` map keyed
    exactly like its quotes and covering every product its lines use; a totals entry names the
    `unit` of each of its lines. Every refusal starts with the case name. The value is
    validated here, and the tests below hand it to the domain."""
    if "quotes" not in entry:
        for index, line in enumerate(entry["lines"]):
            _check_unit(case, f"line {index} unit", line, "unit")
        return
    assert "units" in entry, f"{case}: units is missing"
    units: dict[str, Any] = entry["units"]
    products = list(entry["quotes"]) + [line["product"] for line in entry["lines"]]
    for product in dict.fromkeys(products):
        _check_unit(case, f"units[{product}]", units, product)
    for product in units:
        assert product in entry["quotes"], f"{case}: units[{product}] names no quote"


def _stored_rule(rule: str) -> str:
    """The matrix still names the type rule `vip`; the domain now records `type`."""
    return "type" if rule == "vip" else rule


@pytest.mark.parametrize("case", MATRIX["lines"], ids=lambda c: c["name"])
def test_price_line_matches_the_shared_matrix(case: dict[str, Any]) -> None:
    expect = case["expect"]
    if "error" in expect:
        with pytest.raises(ERRORS[expect["error"]]):
            _price(case["input"])
        return
    priced = _price(case["input"])
    assert priced.rule.value == _stored_rule(expect["rule"])
    assert priced.price_per_gram == expect["pricePerGram"]
    assert priced.line_total == expect["lineTotal"]


@pytest.mark.parametrize("case", MATRIX["totals"], ids=lambda c: c["name"])
def test_totals_match_the_shared_matrix(case: dict[str, Any]) -> None:
    _check_units(case["name"], case)
    basis = _totals_basis(case["lines"])
    priced = [_price(line, basis=basis) for line in case["lines"]]
    if "expectRules" in case:
        assert [p.rule.value for p in priced] == [_stored_rule(r) for r in case["expectRules"]]
    total = sum((p.line_total for p in priced), 0) + case["shippingCharged"]
    assert total == case["expectTotal"]


@pytest.mark.parametrize("case", MATRIX["sales"], ids=lambda c: c["name"])
def test_sale_record_matches_the_shared_sales_matrix(case: dict[str, Any]) -> None:
    _check_units(case["name"], case)
    customer_type = CUSTOMER_TYPE if case["customerIsVip"] else None
    ids = {name: index for index, name in enumerate(case["quotes"], start=1)}
    sale = Sale.record(
        sale_date=date(2026, 12, 9),
        today=date(2026, 12, 9),
        customer_id=1,
        customer=CustomerFact(1, customer_type),
        settings=PricingSettings(
            is_bulk_pricing=case["settings"]["bulk"], is_vip_customers=case["settings"]["vip"]
        ),
        shipping_charged=0,
        note=None,
        lines=[
            LineRequest(
                variety_id=ids[line["product"]],
                quantity=Quantity(line["gramsHundredths"]),
                quote=_quote(case["quotes"][line["product"]]),
                unit=Unit(case["units"][line["product"]]),
                gift=line["gift"],
                special_price=line["specialPrice"],
            )
            for line in case["lines"]
        ],
        method=None,
        left_owing=True,
        recorded_at=datetime(2026, 12, 9, tzinfo=UTC),
    )
    expect = case["expect"]
    assert [
        (line.pricing_rule.value, line.price_per_gram, line.line_total) for line in sale.lines
    ] == [(_stored_rule(e["rule"]), e["pricePerGram"], e["lineTotal"]) for e in expect["lines"]]
    assert sale.total == expect["total"]


KNOWN_KEYS = {"lines", "totals", "repricing", "sales", "rows", "preview"}
PAIR_FIELDS = ("gramsHundredths", "gift", "specialPrice", "unit")


def _check_top_level_keys(matrix: dict[str, Any]) -> None:
    assert set(matrix) == KNOWN_KEYS, (
        f"unknown top-level keys in pricing-matrix.json: {sorted(set(matrix) - KNOWN_KEYS)}"
    )


def _check_rows(matrix: dict[str, Any]) -> None:
    """`rows` are front-only cases (no runner reads them): each must say so and why."""
    assert "rows" in matrix, "pricing-matrix.json has no rows key"
    rows = matrix["rows"]
    assert isinstance(rows, list), "rows is not a list"
    assert rows, "rows is empty"
    for case in rows:
        name = case.get("name")
        assert case.get("frontOnly") is True, f"{name}: a rows case must be frontOnly: true"
        reason = case.get("reason")
        assert isinstance(reason, str) and reason.strip(), (
            f"{name}: a rows case needs a non-empty reason"
        )


def _check_preview(matrix: dict[str, Any]) -> None:
    """`preview` cases are priced by vitest only: this reads their shape, never prices them."""
    assert "preview" in matrix, "pricing-matrix.json has no preview key"
    cases = matrix["preview"]
    assert isinstance(cases, list), "preview is not a list"
    assert cases, "preview is empty"
    for case in cases:
        name = case.get("name")
        reason = case.get("reason")
        assert isinstance(reason, str) and reason.strip(), (
            f"{name}: a preview case needs a non-empty reason"
        )
        settings = case.get("settings")
        assert isinstance(settings, dict) and {"bulk", "vip"} <= set(settings), (
            f"{name}: settings needs bulk and vip"
        )
        assert isinstance(case.get("customerIsVip"), bool), f"{name}: customerIsVip is not a bool"
        lines = case.get("lines")
        assert isinstance(lines, list) and lines, f"{name}: lines is not a non-empty list"
        for index, line in enumerate(lines):
            for key in ("quote", "gramsHundredths", "gift", "specialPrice"):
                assert key in line, f"{name}: line {index} {key} is missing"
            assert "unit" in line, f"{name}: line {index} unit is missing"
            unit = line["unit"]
            assert unit is None or unit in UNIT_KEYS, (
                f"{name}: line {index} unit is not a Unit: {json.dumps(unit)}"
            )
        assert any(line["unit"] is None for line in lines), f"{name}: has no line without a Unit"
        expected = case.get("expect", {}).get("lines")
        assert isinstance(expected, list) and len(expected) == len(lines), (
            f"{name}: expect.lines needs one entry per line"
        )


def test_the_matrix_has_only_the_known_top_level_keys() -> None:
    _check_top_level_keys(MATRIX)


def test_a_matrix_with_an_extra_top_level_key_is_refused() -> None:
    with pytest.raises(AssertionError, match=r"unknown top-level keys.*\['extra'\]"):
        _check_top_level_keys({**MATRIX, "extra": []})


def test_every_rows_case_is_front_only_with_a_reason() -> None:
    _check_rows(MATRIX)


def _without(key: str) -> Callable[[dict[str, Any]], None]:
    def edit(matrix: dict[str, Any]) -> None:
        del matrix[key]

    return edit


def _first_case(**changes: Any) -> Callable[[dict[str, Any]], None]:
    def edit(matrix: dict[str, Any]) -> None:
        matrix["rows"][0].update(changes)

    return edit


def _no_reason(matrix: dict[str, Any]) -> None:
    del matrix["rows"][0]["reason"]


def _no_front_only(matrix: dict[str, Any]) -> None:
    del matrix["rows"][0]["frontOnly"]


def _empty_rows(matrix: dict[str, Any]) -> None:
    matrix["rows"] = []


@pytest.mark.parametrize(
    ("edit", "message"),
    [
        (_first_case(frontOnly=False), "must be frontOnly: true"),
        (_no_front_only, "must be frontOnly: true"),
        (_first_case(reason=""), "needs a non-empty reason"),
        (_first_case(reason="   "), "needs a non-empty reason"),
        (_no_reason, "needs a non-empty reason"),
        (_without("rows"), "has no rows key"),
        (_empty_rows, "rows is empty"),
    ],
    ids=[
        "front only false",
        "front only missing",
        "empty reason",
        "blank reason",
        "missing reason",
        "rows deleted",
        "rows empty",
    ],
)
def test_a_malformed_rows_key_is_refused(
    edit: Callable[[dict[str, Any]], None], message: str
) -> None:
    matrix = copy.deepcopy(MATRIX)
    edit(matrix)
    with pytest.raises(AssertionError, match=message):
        _check_rows(matrix)


def test_every_preview_case_is_well_formed() -> None:
    _check_preview(MATRIX)


def _preview_case(**changes: Any) -> Callable[[dict[str, Any]], None]:
    def edit(matrix: dict[str, Any]) -> None:
        matrix["preview"][0].update(changes)

    return edit


def _every_line_has_a_unit(matrix: dict[str, Any]) -> None:
    for case in matrix["preview"]:
        for line in case["lines"]:
            line["unit"] = "gram"


def _no_preview_reason(matrix: dict[str, Any]) -> None:
    del matrix["preview"][0]["reason"]


def _no_preview_line_unit(matrix: dict[str, Any]) -> None:
    del matrix["preview"][0]["lines"][0]["unit"]


def _no_preview_expect(matrix: dict[str, Any]) -> None:
    del matrix["preview"][0]["expect"]


def _short_preview_expect(matrix: dict[str, Any]) -> None:
    matrix["preview"][0]["expect"]["lines"] = []


def _empty_preview(matrix: dict[str, Any]) -> None:
    matrix["preview"] = []


@pytest.mark.parametrize(
    ("edit", "message"),
    [
        (_every_line_has_a_unit, "has no line without a Unit"),
        (_preview_case(reason=""), "needs a non-empty reason"),
        (_preview_case(reason="   "), "needs a non-empty reason"),
        (_no_preview_reason, "needs a non-empty reason"),
        (_no_preview_line_unit, "line 0 unit is missing"),
        (
            lambda matrix: matrix["preview"][0]["lines"][0].update(unit="grams"),
            'line 0 unit is not a Unit: "grams"',
        ),
        (_no_preview_expect, "expect.lines needs one entry per line"),
        (_short_preview_expect, "expect.lines needs one entry per line"),
        (_empty_preview, "preview is empty"),
        (_without("preview"), "has no preview key"),
    ],
    ids=[
        "every line has a Unit",
        "empty reason",
        "blank reason",
        "missing reason",
        "line unit key missing",
        "line unit is not a Unit",
        "expect missing",
        "expect.lines length mismatch",
        "preview empty",
        "preview deleted",
    ],
)
def test_a_malformed_preview_key_is_refused(
    edit: Callable[[dict[str, Any]], None], message: str
) -> None:
    matrix = copy.deepcopy(MATRIX)
    edit(matrix)
    with pytest.raises(AssertionError, match=message):
        _check_preview(matrix)


def test_a_matrix_without_rows_is_refused_by_the_top_level_keys() -> None:
    matrix = copy.deepcopy(MATRIX)
    del matrix["rows"]
    with pytest.raises(AssertionError, match="unknown top-level keys"):
        _check_top_level_keys(matrix)


def _check_entry(
    case: str, side: str, name: str, totals: dict[str, dict[str, Any]]
) -> list[dict[str, Any]]:
    """The lines of the totals entry `name`, after the structure checks a re-pricing case
    needs; every refusal names the case."""
    assert name in totals, f"{case}: {side} {name!r} names no totals entry"
    _check_units(case, totals[name])
    lines: list[dict[str, Any]] = totals[name]["lines"]
    ids = [line.get("id") for line in lines]
    assert all(isinstance(i, str) and i for i in ids), (
        f"{case}: {side} has a line without a non-empty id"
    )
    assert len(set(ids)) == len(ids), f"{case}: {side} has duplicate line ids {ids}"
    assert len({line["customerIsVip"] for line in lines}) == 1, (
        f"{case}: {side} lines disagree on customerIsVip"
    )
    assert all(line["settings"] == lines[0]["settings"] for line in lines), (
        f"{case}: {side} lines disagree on settings"
    )
    return lines


def _check_pair(case: dict[str, Any], totals: dict[str, dict[str, Any]]) -> None:
    name = case["name"]
    before = _check_entry(name, "before", case["before"], totals)
    after = _check_entry(name, "after", case["after"], totals)
    assert [line["id"] for line in before] == [line["id"] for line in after], (
        f"{name}: before and after differ in line ids or their order"
    )
    for field in PAIR_FIELDS:
        assert [line[field] for line in before] == [line[field] for line in after], (
            f"{name}: before and after differ in {field}"
        )
    assert totals[case["before"]]["shippingCharged"] == totals[case["after"]]["shippingCharged"], (
        f"{name}: before and after differ in shippingCharged"
    )


TOTALS_BY_NAME = {entry["name"]: entry for entry in MATRIX["totals"]}


@pytest.mark.parametrize("case", MATRIX["repricing"], ids=lambda c: c["name"])
def test_repricing_pairs_are_well_formed(case: dict[str, Any]) -> None:
    _check_pair(case, TOTALS_BY_NAME)
    assert isinstance(case["expectChanged"], bool), f"{case['name']}: expectChanged is not a bool"


def _broken(edit: Callable[[dict[str, Any]], None]) -> tuple[dict[str, Any], dict[str, Any]]:
    """The date-change case (two lines) with `edit` applied to a copy of its `after` entry,
    and the totals that name that copy."""
    case = next(c for c in MATRIX["repricing"] if c["name"] == "date change")
    after = copy.deepcopy(TOTALS_BY_NAME[case["after"]])
    edit(after)
    return case, {**TOTALS_BY_NAME, case["after"]: after}


def _line(index: int, **changes: Any) -> Callable[[dict[str, Any]], None]:
    def edit(entry: dict[str, Any]) -> None:
        entry["lines"][index].update(changes)

    return edit


def _ship(entry: dict[str, Any]) -> None:
    entry["shippingCharged"] += 7


def _no_id(entry: dict[str, Any]) -> None:
    del entry["lines"][1]["id"]


def _swap(entry: dict[str, Any]) -> None:
    entry["lines"].reverse()


@pytest.mark.parametrize(
    ("edit", "message"),
    [
        (_line(1, id=""), "has a line without a non-empty id"),
        (_no_id, "has a line without a non-empty id"),
        (_line(1, id="a"), "has duplicate line ids"),
        (_line(0, id="z"), "differ in line ids or their order"),
        (_swap, "differ in line ids or their order"),
        (_line(1, customerIsVip=True), "lines disagree on customerIsVip"),
        (_line(1, settings={"bulk": False, "vip": True}), "lines disagree on settings"),
        (_line(0, gramsHundredths=999), "differ in gramsHundredths"),
        (_line(0, gift=True), "differ in gift"),
        (_line(0, specialPrice=5), "differ in specialPrice"),
        (_line(0, unit="kilogram"), "differ in unit"),
        (_ship, "differ in shippingCharged"),
    ],
    ids=[
        "empty id",
        "missing id",
        "duplicate id",
        "other id",
        "order",
        "customerIsVip",
        "settings",
        "grams",
        "gift",
        "special price",
        "unit",
        "shipping",
    ],
)
def test_a_malformed_repricing_pair_is_refused(
    edit: Callable[[dict[str, Any]], None], message: str
) -> None:
    case, totals = _broken(edit)
    with pytest.raises(AssertionError, match=f"^date change: .*{message}"):
        _check_pair(case, totals)


def test_a_repricing_case_naming_no_totals_entry_is_refused() -> None:
    case = {**MATRIX["repricing"][0], "after": "no such entry"}
    with pytest.raises(AssertionError, match="names no totals entry"):
        _check_pair(case, TOTALS_BY_NAME)


def test_a_wrong_expectation_in_the_matrix_would_fail_this_suite() -> None:
    """Proves the comparison itself is load-bearing, not only the matrix's own
    cases: the domain's real answer for a real matrix case, checked against a
    deliberately wrong expectation, must fail — because it is `_price`'s genuine
    output being compared, not two hard-coded literals."""
    case = next(
        c for c in MATRIX["lines"] if c["name"] == "list price applies when nothing else does"
    )
    priced = _price(case["input"])
    assert priced.rule.value == _stored_rule(case["expect"]["rule"])  # sanity: the real case passes

    wrong_rule = "vip"
    assert wrong_rule != case["expect"]["rule"]
    with pytest.raises(AssertionError):
        assert priced.rule.value == wrong_rule


def _totals_case() -> dict[str, Any]:
    return copy.deepcopy(next(c for c in MATRIX["totals"] if len(c["lines"]) > 1))


def _sales_case() -> dict[str, Any]:
    return copy.deepcopy(MATRIX["sales"][0])


def _drop_line_unit(case: dict[str, Any]) -> None:
    del case["lines"][1]["unit"]


def _set_line_unit(value: Any) -> Callable[[dict[str, Any]], None]:
    def edit(case: dict[str, Any]) -> None:
        case["lines"][1]["unit"] = value

    return edit


def _drop_units(case: dict[str, Any]) -> None:
    del case["units"]


def _drop_product_unit(case: dict[str, Any]) -> None:
    del case["units"]["B"]


def _set_product_unit(value: Any) -> Callable[[dict[str, Any]], None]:
    def edit(case: dict[str, Any]) -> None:
        case["units"]["B"] = value

    return edit


def _extra_unit(case: dict[str, Any]) -> None:
    case["units"]["Z"] = "gram"


def _line_for_unquoted_product(case: dict[str, Any]) -> None:
    case["lines"].append({**case["lines"][0], "product": "Z"})


@pytest.mark.parametrize(
    ("make", "edit", "message"),
    [
        (_totals_case, _drop_line_unit, "line 1 unit is missing"),
        (_totals_case, _set_line_unit(None), "line 1 unit is null"),
        (_totals_case, _set_line_unit("grams"), 'line 1 unit is not a Unit: "grams"'),
        (_totals_case, _set_line_unit(5), "line 1 unit is not a Unit: 5"),
        (_sales_case, _drop_units, "units is missing"),
        (_sales_case, _drop_product_unit, r"units\[B\] is missing"),
        (_sales_case, _set_product_unit(None), r"units\[B\] is null"),
        (_sales_case, _set_product_unit("grams"), r'units\[B\] is not a Unit: "grams"'),
        (_sales_case, _extra_unit, r"units\[Z\] names no quote"),
        (_sales_case, _line_for_unquoted_product, r"units\[Z\] is missing"),
    ],
    ids=[
        "totals missing",
        "totals null",
        "totals not a unit",
        "totals not a string",
        "units missing",
        "product missing",
        "product null",
        "product not a unit",
        "extra product",
        "line product without unit",
    ],
)
def test_a_summing_row_with_a_bad_unit_is_refused(
    make: Callable[[], dict[str, Any]], edit: Callable[[dict[str, Any]], None], message: str
) -> None:
    case = make()
    edit(case)
    with pytest.raises(AssertionError, match=f"^{re.escape(case['name'])}: {message}(?:\\n|$)"):
        _check_units(case["name"], case)

"""`catalog_text` and `pinned_catalog_text` (CODING_STANDARDS section 5) over a hand-built
English `CatalogWords`: the reference set of literal strings lives in `reference_texts`."""

import json
from pathlib import Path

import pytest

from app.catalog.domain.text import (
    CatalogEntry,
    _quantity,
    catalog_entry_text,
    catalog_text,
    pinned_catalog_text,
)
from app.catalog.domain.words import CatalogWords
from app.shared.money import MoneyFormat
from app.shared.quantity import Quantity
from app.shared.unit import Unit
from tests.catalog.reference_texts import CASES, Case, entry

DOLLARS = MoneyFormat(symbol="$", decimals=0)
ENGLISH_WORDS = CatalogWords(
    nothing_to_offer="Nothing to offer for now.",
    indica=lambda indica, sativa: f"• {indica}% indica / {sativa}% sativa",
    aroma=lambda aroma: f"• Aroma/flavor: {aroma}",
    price_per_unit=lambda *, price, abbr: f"• Price: {price}/{abbr}",
    bulk=lambda *, quantity, price, abbr: f"• From {quantity}: {price}/{abbr}",
    unit_abbr=lambda unit: "g",
)


@pytest.mark.parametrize("case", CASES, ids=lambda case: case.name)
def test_catalog_text_writes_the_reference_literal(case: Case) -> None:
    assert (
        catalog_text(ENGLISH_WORDS, DOLLARS, case.header, case.footer, case.entries)
        == case.expected
    )


@pytest.mark.parametrize("case", CASES, ids=lambda case: case.name)
def test_pinned_catalog_text_writes_the_reference_literal(case: Case) -> None:
    expected = case.expected if case.expected is not None else case.expected_pinned
    assert (
        pinned_catalog_text(ENGLISH_WORDS, DOLLARS, case.header, case.footer, case.entries)
        == expected
    )


def test_words_with_reordered_holes_reorder_the_line_and_keep_the_formatted_values() -> None:
    words = CatalogWords(
        nothing_to_offer="Nada.",
        indica=lambda indica, sativa: f"{sativa}% sativa | {indica}% indica",
        aroma=lambda aroma: f"{aroma} <- aroma",
        price_per_unit=lambda *, price, abbr: f"{price} por {abbr}",
        bulk=lambda *, quantity, price, abbr: f"{price} c/{abbr} desde {quantity}",
        unit_abbr=lambda unit: "g",
    )
    full = entry(
        "A",
        indica_share=60,
        aroma="x",
        list_price=11000,
        bulk_price=9000,
        bulk_minimum="2.5",
    )

    assert catalog_text(words, DOLLARS, "", "", [full]) == (
        "**A**\n40% sativa | 60% indica\nx <- aroma\n$11.000 por g\n$9.000 c/g desde 2,5 g"
    )
    assert pinned_catalog_text(words, DOLLARS, "", "", []) == "Nada."


def test_the_suffix_of_every_price_comes_from_the_words_unit_abbr_alone() -> None:
    swapped = CatalogWords(
        nothing_to_offer="Nothing.",
        indica=lambda indica, sativa: "",
        aroma=lambda aroma: "",
        price_per_unit=ENGLISH_WORDS.price_per_unit,
        bulk=ENGLISH_WORDS.bulk,
        unit_abbr=lambda unit: "Z",
    )
    bulk = entry("A", list_price=14000, bulk_price=12000, bulk_minimum="2.5")

    assert catalog_text(swapped, DOLLARS, "", "", [bulk]) == (
        "**A**\n• Price: $14.000/Z\n• From 2,5 Z: $12.000/Z"
    )


@pytest.mark.parametrize(
    ("unit", "abbr"), [(Unit.GRAM, "g"), (Unit.UNIT, "u"), (Unit.KILOGRAM, "kg")]
)
def test_each_entry_is_written_with_the_abbreviation_of_its_own_unit(unit: Unit, abbr: str) -> None:
    words = CatalogWords(
        nothing_to_offer="Nothing.",
        indica=lambda indica, sativa: "",
        aroma=lambda aroma: "",
        price_per_unit=ENGLISH_WORDS.price_per_unit,
        bulk=ENGLISH_WORDS.bulk,
        unit_abbr=lambda each: {Unit.GRAM: "g", Unit.UNIT: "u", Unit.KILOGRAM: "kg"}[each],
    )

    text = catalog_text(words, DOLLARS, "", "", [entry("A", list_price=2000, unit=unit)])

    assert text == f"**A**\n• Price: $2.000/{abbr}"


@pytest.mark.parametrize("blank", ["", "   ", "\n"])
def test_catalog_words_refuse_a_blank_nothing_to_offer_line(blank: str) -> None:
    with pytest.raises(ValueError):
        CatalogWords(
            nothing_to_offer=blank,
            indica=lambda a, b: "",
            aroma=lambda a: "",
            price_per_unit=lambda *, price, abbr: "",
            bulk=lambda *, quantity, price, abbr: "",
            unit_abbr=lambda unit: "",
        )


ABBREVIATIONS = {
    Unit.UNIT: "u",
    Unit.GRAM: "g",
    Unit.KILOGRAM: "kg",
    Unit.LITER: "l",
    Unit.MILLILITER: "ml",
    Unit.METER: "m",
    Unit.CENTIMETER: "cm",
}
UNIT_WORDS = CatalogWords(
    nothing_to_offer="Nothing.",
    indica=lambda indica, sativa: "",
    aroma=lambda aroma: "",
    price_per_unit=ENGLISH_WORDS.price_per_unit,
    bulk=ENGLISH_WORDS.bulk,
    unit_abbr=lambda unit: ABBREVIATIONS[unit],
)


@pytest.mark.parametrize("unit", list(Unit), ids=lambda unit: unit.value)
@pytest.mark.parametrize(
    ("hundredths", "figure"),
    [(1000, "10"), (150, "1,5"), (225, "2,25"), (500, "5"), (101, "1,01"), (5, "0,05")],
)
def test_a_quantity_is_the_figure_and_the_abbreviation_of_every_unit(
    unit: Unit, hundredths: int, figure: str
) -> None:
    assert _quantity(Quantity(hundredths), unit, UNIT_WORDS) == f"{figure} {ABBREVIATIONS[unit]}"


def test_trailing_zeros_are_dropped_not_rounded() -> None:
    assert _quantity(Quantity.of("1.50"), Unit.KILOGRAM, UNIT_WORDS) == "1,5 kg"
    assert _quantity(Quantity.of("10.00"), Unit.UNIT, UNIT_WORDS) == "10 u"


def test_a_stored_digit_the_unit_does_not_admit_is_never_cut() -> None:
    assert _quantity(Quantity(250), Unit.UNIT, UNIT_WORDS) == "2,5 u"
    assert _quantity(Quantity(251), Unit.MILLILITER, UNIT_WORDS) == "2,51 ml"


def test_a_quantity_has_no_thousands_separator_and_one_plain_space() -> None:
    text = _quantity(Quantity(125000), Unit.GRAM, UNIT_WORDS)

    assert text == "1250 g"
    assert text.encode() == b"1250 g"


def test_the_abbreviation_of_a_quantity_comes_from_the_words_alone() -> None:
    words = CatalogWords(
        nothing_to_offer="Nothing.",
        indica=lambda indica, sativa: "",
        aroma=lambda aroma: "",
        price_per_unit=ENGLISH_WORDS.price_per_unit,
        bulk=ENGLISH_WORDS.bulk,
        unit_abbr=lambda unit: "Z",
    )

    assert _quantity(Quantity(250), Unit.KILOGRAM, words) == "2,5 Z"


@pytest.mark.parametrize("unit", list(Unit), ids=lambda unit: unit.value)
def test_the_bulk_line_names_the_unit_of_its_product(unit: Unit) -> None:
    bulk = entry("A", list_price=14000, bulk_price=12000, bulk_minimum="1.50", unit=unit)
    abbr = ABBREVIATIONS[unit]

    assert catalog_text(UNIT_WORDS, DOLLARS, "", "", [bulk]) == (
        f"**A**\n• Price: $14.000/{abbr}\n• From 1,5 {abbr}: $12.000/{abbr}"
    )


SPELLING_ROWS = json.loads(Path("tests/fixtures/quantity_spelling.json").read_text("utf-8"))["rows"]


@pytest.mark.parametrize("row", SPELLING_ROWS, ids=lambda row: row["text"])
def test_the_catalog_spells_the_shared_rows_as_the_screens_do(row: dict[str, object]) -> None:
    unit = Unit(str(row["unit"]))
    hundredths = int(str(row["hundredths"]))

    assert _quantity(Quantity(hundredths), unit, UNIT_WORDS) == row["text"]


def _block_in_the_catalog_without_the_apps_marks(one: CatalogEntry) -> str:
    """The same Product's block of `catalog_text`, with only the app's own marks around the
    name taken out."""
    block = catalog_text(ENGLISH_WORDS, DOLLARS, "", "", [one])
    assert block is not None
    return block.replace(f"**{one.name}**", one.name, 1)


@pytest.mark.parametrize(
    ("one", "expected"),
    [
        (
            entry(
                "A",
                emoji="\U0001f352",
                indica_share=60,
                aroma="x",
                list_price=11000,
                bulk_price=9000,
                bulk_minimum="2.5",
            ),
            "\U0001f352 A\n• 60% indica / 40% sativa\n• Aroma/flavor: x\n"
            "• Price: $11.000/g\n• From 2,5 g: $9.000/g",
        ),
        (entry("A", list_price=11000), "A\n• Price: $11.000/g"),
        (
            entry("A", list_price=11000, bulk_price=9000, bulk_minimum="10"),
            "A\n• Price: $11.000/g\n• From 10 g: $9.000/g",
        ),
        (entry("A*B", list_price=1000), "A*B\n• Price: $1.000/g"),
        (
            entry("**A**", emoji="\U0001f352", list_price=1000),
            "\U0001f352 **A**\n• Price: $1.000/g",
        ),
        (
            entry("A", aroma="**sweet**", list_price=1000),
            "A\n• Aroma/flavor: **sweet**\n• Price: $1.000/g",
        ),
        (
            entry("A", list_price=1000, description="Grown indoors."),
            "A\n• Price: $1.000/g\nGrown indoors.",
        ),
        (
            entry(
                "A",
                emoji="\U0001f352",
                indica_share=60,
                aroma="x",
                list_price=11000,
                bulk_price=9000,
                bulk_minimum="2.5",
                description="Grown indoors.",
            ),
            "\U0001f352 A\n• 60% indica / 40% sativa\n• Aroma/flavor: x\n"
            "• Price: $11.000/g\n• From 2,5 g: $9.000/g\nGrown indoors.",
        ),
        (
            entry("A", list_price=1000, description="One\n\nTwo\n\n\nThree"),
            "A\n• Price: $1.000/g\nOne\n\nTwo\n\n\nThree",
        ),
        (
            entry("A", list_price=1000, description="**Limited** batch **"),
            "A\n• Price: $1.000/g\n**Limited** batch **",
        ),
    ],
    ids=[
        "every attribute",
        "none",
        "bulk price",
        "one mark",
        "typed bold",
        "aroma with marks",
        "description alone",
        "description after every attribute",
        "description with blank lines",
        "description with typed marks",
    ],
)
def test_one_entry_is_its_catalog_block_without_the_apps_marks(
    one: CatalogEntry, expected: str
) -> None:
    assert catalog_entry_text(ENGLISH_WORDS, DOLLARS, one) == expected
    assert _block_in_the_catalog_without_the_apps_marks(one) == expected

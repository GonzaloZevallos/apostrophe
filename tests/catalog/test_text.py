"""`catalog_text` and `pinned_catalog_text` (CODING_STANDARDS section 5) over a hand-built
English `CatalogWords`: the reference set of literal strings lives in `reference_texts`."""

import pytest

from app.catalog.domain.text import catalog_text, pinned_catalog_text
from app.catalog.domain.words import CatalogWords
from app.shared.money import MoneyFormat
from app.shared.unit import Unit
from tests.catalog.reference_texts import CASES, Case, entry

DOLLARS = MoneyFormat(symbol="$", decimals=0)
ENGLISH_WORDS = CatalogWords(
    nothing_to_offer="Nothing to offer for now.",
    indica=lambda indica, sativa: f"• {indica}% indica / {sativa}% sativa",
    aroma=lambda aroma: f"• Aroma/flavor: {aroma}",
    price_per_unit=lambda *, price, abbr: f"• Price: {price}/{abbr}",
    bulk=lambda *, grams, price, abbr: f"• From {grams}: {price}/{abbr}",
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
        bulk=lambda *, grams, price, abbr: f"{price} c/{abbr} desde {grams}",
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
        "**A**\n• Price: $14.000/Z\n• From 2,5 g: $12.000/Z"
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
            bulk=lambda *, grams, price, abbr: "",
            unit_abbr=lambda unit: "",
        )

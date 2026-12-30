"""`catalog_text` and `pinned_catalog_text` over `SpanishWords` (CODING_STANDARDS section 5):
the hand-typed reference set lives in `spanish_reference_texts`."""

from collections import Counter

import pytest

from app.catalog.domain.spanish_layout import SpanishWords
from app.catalog.domain.text import (
    CatalogEntry,
    catalog_entry_text,
    catalog_text,
    pinned_catalog_text,
)
from app.catalog.domain.words import CatalogWords
from app.shared.money import MoneyFormat
from app.shared.unit import Unit
from tests.catalog.reference_texts import entry
from tests.catalog.spanish_reference_texts import (
    CASES,
    DOLLARS,
    FOOTER,
    HEADER,
    HIBRIDA,
    INDICA,
    SATIVA,
    SpanishCase,
)

NOTHING = "Nothing to offer for now."
WORDS = SpanishWords(nothing_to_offer=NOTHING)
ABBREVIATIONS = {
    Unit.GRAM: "g",
    Unit.KILOGRAM: "kg",
    Unit.LITER: "l",
    Unit.MILLILITER: "ml",
    Unit.METER: "m",
    Unit.CENTIMETER: "cm",
}
PRICE_LINES = {
    Unit.UNIT: "$700 c/u",
    Unit.GRAM: "$700 x g",
    Unit.KILOGRAM: "$700 x kg",
    Unit.LITER: "$700 x l",
    Unit.MILLILITER: "$700 x ml",
    Unit.METER: "$700 x m",
    Unit.CENTIMETER: "$700 x cm",
}

Offer = tuple[str, str | None, str | None]
"""One Product's figures: price, Bulk price and Bulk minimum, with no unit and no words."""


@pytest.mark.parametrize("case", CASES, ids=lambda case: case.name)
def test_catalog_text_writes_the_spanish_reference_literal(case: SpanishCase) -> None:
    assert (
        catalog_text(WORDS, case.money, case.header, case.footer, case.entries) == case.expected
    )


@pytest.mark.parametrize("case", CASES, ids=lambda case: case.name)
def test_pinned_catalog_text_writes_the_spanish_reference_literal(case: SpanishCase) -> None:
    assert (
        pinned_catalog_text(WORDS, case.money, case.header, case.footer, case.entries)
        == case.expected
    )


@pytest.mark.parametrize(
    ("header", "footer", "pinned"),
    [
        (HEADER, FOOTER, f"{HEADER}\n\n{FOOTER}"),
        (HEADER, "", HEADER),
        ("", FOOTER, FOOTER),
        ("", "", NOTHING),
    ],
    ids=["header and footer", "header only", "footer only", "neither"],
)
def test_nothing_to_offer_pins_the_sellers_own_texts_or_the_english_line(
    header: str, footer: str, pinned: str
) -> None:
    assert catalog_text(WORDS, DOLLARS, header, footer, []) is None
    assert pinned_catalog_text(WORDS, DOLLARS, header, footer, []) == pinned


def test_a_blank_nothing_to_offer_line_is_refused() -> None:
    with pytest.raises(ValueError, match="A SpanishWords needs a non-blank nothing_to_offer line"):
        SpanishWords(nothing_to_offer="  ")


@pytest.mark.parametrize("unit", list(Unit))
def test_every_unit_has_its_own_price_line(unit: Unit) -> None:
    one = entry("A", list_price=700, unit=unit)

    assert catalog_text(WORDS, DOLLARS, "", "", [one]) == f"A\n{PRICE_LINES[unit]}"


def test_a_measured_unit_missing_from_the_abbreviations_is_refused() -> None:
    words = SpanishWords(nothing_to_offer=NOTHING, unit_abbr={Unit.GRAM: "g"})

    with pytest.raises(KeyError) as refused:
        catalog_text(words, DOLLARS, "", "", [entry("A", list_price=700, unit=Unit.LITER)])

    assert refused.value.args == (Unit.LITER,)


def _english_offer(one: CatalogEntry, money: MoneyFormat) -> Offer:
    """The figures the English layout hands its words, recorded as it writes the block."""
    abbr = "@"
    prices: list[str] = []
    bulks: list[tuple[str, str]] = []

    def price_per_unit(*, price: str, abbr: str) -> str:
        prices.append(price)
        return price

    def bulk(*, quantity: str, price: str, abbr: str) -> str:
        assert quantity.endswith(f" {abbr}")
        bulks.append((price, quantity.removesuffix(f" {abbr}")))
        return price

    words = CatalogWords(
        nothing_to_offer=NOTHING,
        indica=lambda indica, sativa: "",
        aroma=lambda aroma: "",
        price_per_unit=price_per_unit,
        bulk=bulk,
        unit_abbr=lambda unit: abbr,
    )
    catalog_text(words, money, "", "", [one])
    (price,) = prices
    bulk_price, minimum = bulks[0] if bulks else (None, None)
    return price, bulk_price, minimum


def _spanish_offer(one: CatalogEntry, money: MoneyFormat) -> Offer:
    """The figures read back from the Spanish price line by splitting on its separators."""
    text = catalog_text(WORDS, money, "", "", [one])
    assert text is not None
    price_part, separator, bulk_part = text.splitlines()[-1].partition(" · desde ")
    if one.unit is Unit.UNIT:
        suffix = ""
        assert price_part.endswith(" c/u")
        price = price_part.removesuffix(" c/u")
    else:
        suffix = f" {ABBREVIATIONS[one.unit]}"
        price, _, abbr = price_part.partition(" x ")
        assert abbr == ABBREVIATIONS[one.unit]
    if not separator:
        return price, None, None
    minimum, _, bulk_price = bulk_part.partition(": ")
    assert minimum.endswith(suffix)
    return price, bulk_price, minimum.removesuffix(suffix)


@pytest.mark.parametrize("case", CASES, ids=lambda case: case.name)
def test_both_layouts_make_the_same_offer(case: SpanishCase) -> None:
    for one in case.entries:
        assert _spanish_offer(one, case.money) == _english_offer(one, case.money)


@pytest.mark.parametrize("case", CASES, ids=lambda case: case.name)
def test_grouping_loses_and_repeats_no_product(case: SpanishCase) -> None:
    text = catalog_text(WORDS, case.money, case.header, case.footer, case.entries)
    assert text is not None
    sections = text.split("\n\n")
    if case.header:
        assert sections.pop(0) == case.header
    if case.footer:
        assert sections.pop() == case.footer
    products = [section for section in sections if section not in {SATIVA, HIBRIDA, INDICA}]
    own_blocks = []
    for one in case.entries:
        alone = catalog_text(WORDS, case.money, "", "", [one])
        assert alone is not None
        own_blocks.append(alone.split("\n\n")[-1])

    assert Counter(products) == Counter(own_blocks)


@pytest.mark.parametrize(
    ("one", "expected"),
    [
        (
            entry("Limón", emoji="\U0001f34b", indica_share=30, aroma="x", list_price=700),
            "\U0001f34b Limón (70%)\n$700 x g",
        ),
        (entry("Limón", indica_share=50, list_price=700), "Limón (50/50)\n$700 x g"),
        (entry("Limón", indica_share=80, list_price=700), "Limón (80%)\n$700 x g"),
        (
            entry("Limón*", list_price=700, bulk_price=600, bulk_minimum="10"),
            "LIMÓN*\n$700 x g · desde 10 g: $600",
        ),
    ],
    ids=["sativa", "hybrid", "indica", "no share"],
)
def test_one_entry_is_its_spanish_catalog_block_without_a_heading(
    one: CatalogEntry, expected: str
) -> None:
    catalog = catalog_text(WORDS, DOLLARS, "", "", [one])
    assert catalog is not None

    assert catalog_entry_text(WORDS, DOLLARS, one) == expected
    assert catalog.split("\n\n")[-1] == expected


def test_the_spanish_layout_never_shows_a_description() -> None:
    def one(description: str | None) -> CatalogEntry:
        return entry(
            "A",
            indica_share=60,
            aroma="x",
            list_price=11000,
            bulk_price=9000,
            bulk_minimum="10",
            description=description,
        )

    plain, described = one(None), one("Grown indoors.")

    assert catalog_text(WORDS, DOLLARS, HEADER, FOOTER, [described]) == catalog_text(
        WORDS, DOLLARS, HEADER, FOOTER, [plain]
    )
    assert catalog_entry_text(WORDS, DOLLARS, described) == catalog_entry_text(
        WORDS, DOLLARS, plain
    )

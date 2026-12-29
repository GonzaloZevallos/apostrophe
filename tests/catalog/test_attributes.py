"""`Aroma.of`, `ProductDescription.of`, `IndicaShare` and `CatalogAttributes.of` / `.default`
(CODING_STANDARDS section 5: domain unit test, no infrastructure)."""

import pytest

from app.catalog.domain.attributes import (
    Aroma,
    CatalogAttributes,
    IndicaShare,
    ProductDescription,
)
from app.catalog.domain.errors import AromaTooLong, DescriptionTooLong, IndicaShareInvalid


def test_aroma_collapses_whitespace_runs_line_breaks_included_and_trims() -> None:
    aroma = Aroma.of("  cítrico,\nmandarina   dulce  \n")

    assert aroma is not None
    assert aroma.text == "cítrico, mandarina dulce"


def test_an_empty_aroma_is_none() -> None:
    assert Aroma.of("   \n\t  ") is None


def test_aroma_refuses_direct_construction_with_empty_text() -> None:
    """The enforcement artefact: `Aroma` holds the invariant `.of` guarantees even
    against direct construction, never just by convention."""
    with pytest.raises(ValueError):
        Aroma("")


def test_aroma_refuses_direct_construction_with_uncollapsed_text() -> None:
    with pytest.raises(ValueError):
        Aroma("a\nb")


def test_aroma_at_200_code_points_is_accepted() -> None:
    aroma = Aroma.of("a" * 200)

    assert aroma is not None
    assert len(aroma.text) == 200


def test_aroma_at_201_code_points_is_refused() -> None:
    """The enforcement artefact: one code point over the limit is rejected."""
    with pytest.raises(AromaTooLong):
        Aroma.of("a" * 201)


def test_indica_share_accepts_0_and_100() -> None:
    assert IndicaShare(0).percent == 0
    assert IndicaShare(100).percent == 100


def test_indica_share_refuses_below_0() -> None:
    with pytest.raises(IndicaShareInvalid):
        IndicaShare(-1)


def test_indica_share_refuses_above_100() -> None:
    with pytest.raises(IndicaShareInvalid):
        IndicaShare(101)


def test_default_attributes_are_shown_with_nothing_filled_in() -> None:
    """The only place `CatalogAttributes.default()` is written: shown, no emoji, no
    share, no aroma."""
    attributes = CatalogAttributes.default()

    assert attributes.shown is True
    assert attributes.emoji is None
    assert attributes.indica_share is None
    assert attributes.aroma is None


def test_of_builds_every_field_from_raw_input() -> None:
    attributes = CatalogAttributes.of(
        shown=False, emoji="\U0001f947", indica_share=60, aroma="cítrico"
    )

    assert attributes.shown is False
    assert attributes.emoji is not None
    assert attributes.emoji.value == "\U0001f947"
    assert attributes.indica_share is not None
    assert attributes.indica_share.percent == 60
    assert attributes.aroma is not None
    assert attributes.aroma.text == "cítrico"


def test_of_with_nothing_set_leaves_every_optional_field_none() -> None:
    attributes = CatalogAttributes.of(shown=True, emoji=None, indica_share=None, aroma=None)

    assert attributes.emoji is None
    assert attributes.indica_share is None
    assert attributes.aroma is None


def test_a_description_turns_crlf_and_lone_cr_into_lf_and_keeps_inner_blank_lines() -> None:
    description = ProductDescription.of("  \r\n one\r\ntwo\r\rthree  four\r\n\r\n ")

    assert description is not None
    assert description.text == "one\ntwo\n\nthree  four"


@pytest.mark.parametrize("raw", ["", "   \r\n\t\r  "], ids=["empty", "blank"])
def test_a_blank_description_is_none(raw: str) -> None:
    assert ProductDescription.of(raw) is None


@pytest.mark.parametrize(
    "raw",
    ["a" * 500, "\U0001f352" * 500, "a\n" * 249 + "ab"],
    ids=["letters", "emoji", "line breaks"],
)
def test_a_description_of_500_code_points_is_accepted(raw: str) -> None:
    assert len(raw) == 500

    description = ProductDescription.of(raw)

    assert description is not None
    assert description.text == raw


def test_a_descriptions_length_is_counted_after_normalising() -> None:
    description = ProductDescription.of("  " + "a\r\n" * 249 + "ab  ")

    assert description is not None
    assert len(description.text) == 500


@pytest.mark.parametrize(
    "raw",
    ["a" * 501, "\U0001f352" * 501, "a\n" * 250 + "b"],
    ids=["letters", "emoji", "line breaks"],
)
def test_a_description_of_501_code_points_is_refused_without_repeating_it(raw: str) -> None:
    assert len(raw) == 501

    with pytest.raises(DescriptionTooLong) as refused:
        ProductDescription.of(raw)

    assert str(refused.value) == "a product description has at most 500 characters"


@pytest.mark.parametrize(
    "raw",
    ["", " secret", "secret\n", "one\r\nsecret", "secret\rtwo"],
    ids=["empty", "leading space", "trailing break", "crlf", "lone cr"],
)
def test_a_description_refuses_direct_construction_with_non_normalised_text(raw: str) -> None:
    with pytest.raises(ValueError) as refused:
        ProductDescription(raw)

    assert not isinstance(refused.value, DescriptionTooLong)
    assert str(refused.value) == (
        "a ProductDescription holds normalised, non-empty text; "
        "build it through ProductDescription.of"
    )


def test_of_builds_the_description_and_is_none_without_one() -> None:
    described = CatalogAttributes.of(
        shown=True, emoji=None, indica_share=None, aroma=None, description=" one\r\ntwo "
    )

    assert described.description == ProductDescription("one\ntwo")
    assert CatalogAttributes.of(True, None, None, None).description is None
    assert CatalogAttributes.default().description is None

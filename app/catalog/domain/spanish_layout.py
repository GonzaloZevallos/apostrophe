"""The Catalog's Spanish layout (docs/product/catalog.md) and every Spanish literal it has.
The words are kept together because they will become a per-Business template; they live in
the domain and not in the copy module (ADR-0050). The layout returns blocks: joining them with
the header and the footer is `text.py`'s alone (ADR-0022)."""

from __future__ import annotations

from collections.abc import Mapping, Sequence
from dataclasses import dataclass, field
from types import MappingProxyType

from app.catalog.domain.entry import CatalogEntry
from app.catalog.domain.figures import money_figure, quantity_figure
from app.shared.money import MoneyFormat
from app.shared.unit import Unit


def _abbreviations() -> Mapping[Unit, str]:
    """`Unit.UNIT` has none: it is written as `per_unit`."""
    return MappingProxyType(
        {
            Unit.GRAM: "g",
            Unit.KILOGRAM: "kg",
            Unit.LITER: "l",
            Unit.MILLILITER: "ml",
            Unit.METER: "m",
            Unit.CENTIMETER: "cm",
        }
    )


@dataclass(frozen=True)
class SpanishWords:
    nothing_to_offer: str
    """The English line, handed over by whoever builds this value: the layout has no Spanish
    one, and Telegram needs some text when the header and the footer are both blank."""
    sativa_heading: str = "\u2600\ufe0f SATIVA"
    hybrid_heading: str = "\u2696\ufe0f HÍBRIDA"
    indica_heading: str = "\U0001f319 ÍNDICA"
    per_measure: str = "x"
    per_unit: str = "c/u"
    bulk_from: str = "desde"
    unit_abbr: Mapping[Unit, str] = field(default_factory=_abbreviations)

    def __post_init__(self) -> None:
        if self.nothing_to_offer.strip() == "":
            raise ValueError("A SpanishWords needs a non-blank nothing_to_offer line")


def spanish_blocks(
    words: SpanishWords, money: MoneyFormat, entries: Sequence[CatalogEntry]
) -> list[str]:
    """Sativa, hybrid and indica, each under its heading unless empty, then the Products with
    no Indica share under none. Each group keeps the order given."""
    shared = [
        (entry, entry.attributes.indica_share.percent)
        for entry in entries
        if entry.attributes.indica_share is not None
    ]
    groups = (
        (words.sativa_heading, [entry for entry, percent in shared if percent < 50]),
        (words.hybrid_heading, [entry for entry, percent in shared if percent == 50]),
        (words.indica_heading, [entry for entry, percent in shared if percent > 50]),
    )
    blocks: list[str] = []
    for heading, group in groups:
        if group:
            blocks.append(heading)
            blocks.extend(spanish_block(words, money, entry) for entry in group)
    blocks.extend(
        spanish_block(words, money, entry)
        for entry in entries
        if entry.attributes.indica_share is None
    )
    return blocks


def spanish_block(words: SpanishWords, money: MoneyFormat, entry: CatalogEntry) -> str:
    """One Product's block, with no group heading: the name with the larger share, or in
    capitals without an Indica share, and the price line."""
    share = entry.attributes.indica_share
    title = entry.name.upper() if share is None else f"{entry.name} {_larger_share(share.percent)}"
    emoji = entry.attributes.emoji
    name_line = title if emoji is None else f"{emoji.value} {title}"
    return f"{name_line}\n{_price_line(words, money, entry)}"


def _larger_share(indica_percent: int) -> str:
    if indica_percent == 50:
        return "(50/50)"
    return f"({max(indica_percent, 100 - indica_percent)}%)"


def _price_line(words: SpanishWords, money: MoneyFormat, entry: CatalogEntry) -> str:
    price = money_figure(entry.price.list_price, money)
    if entry.unit is Unit.UNIT:
        line, suffix = f"{price} {words.per_unit}", ""
    else:
        abbr = words.unit_abbr[entry.unit]
        line, suffix = f"{price} {words.per_measure} {abbr}", f" {abbr}"
    if entry.price.bulk_price is not None and entry.price.bulk_minimum is not None:
        minimum = f"{quantity_figure(entry.price.bulk_minimum)}{suffix}"
        line += f" · {words.bulk_from} {minimum}: {money_figure(entry.price.bulk_price, money)}"
    return line

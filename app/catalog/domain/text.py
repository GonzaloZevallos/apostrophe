"""The one entry point to the catalog text (CONTEXT.md: Catalog; ADR-0022): no other module,
front included, formats an attached amount such as `$11.000`, a catalog quantity or assembles
a variety block. The figures live in `figures.py`, the Spanish layout in `spanish_layout.py`,
and the English one here. The layout follows from the type of the words value handed over.
The symbol and decimals are the business's own `MoneyFormat`; none is written here.
"""

from __future__ import annotations

from collections.abc import Sequence

from app.catalog.domain.entry import CatalogEntry
from app.catalog.domain.figures import money_figure, quantity_figure
from app.catalog.domain.spanish_layout import SpanishWords, spanish_blocks
from app.catalog.domain.words import CatalogWords
from app.shared.money import MoneyFormat
from app.shared.quantity import Quantity
from app.shared.unit import Unit

__all__ = ["CatalogEntry", "catalog_text", "pinned_catalog_text"]


def catalog_text(
    words: CatalogWords | SpanishWords,
    money: MoneyFormat,
    header: str,
    footer: str,
    entries: Sequence[CatalogEntry],
) -> str | None:
    """`None` with no entries, even if the header or footer is not blank. Otherwise the
    header (if not `""`), the layout's blocks (in English one per entry in the order given),
    the footer (if not `""`), every section joined by exactly one blank line."""
    if not entries:
        return None
    return _join(header, _blocks(words, money, entries), footer)


def pinned_catalog_text(
    words: CatalogWords | SpanishWords,
    money: MoneyFormat,
    header: str,
    footer: str,
    entries: Sequence[CatalogEntry],
) -> str:
    """What Telegram needs (#10): `catalog_text`'s text, or — when nothing qualifies —
    the header, the layout's empty blocks and the footer, so the pin
    always has something to show. `GET /catalog` and Copiar keep `catalog_text`'s own
    `None` and their own empty state; this is the only other caller of `_join`."""
    text = catalog_text(words, money, header, footer, entries)
    if text is not None:
        return text
    return _join(header, _empty_blocks(words, header, footer), footer)


def _blocks(
    words: CatalogWords | SpanishWords, money: MoneyFormat, entries: Sequence[CatalogEntry]
) -> list[str]:
    if isinstance(words, SpanishWords):
        return spanish_blocks(words, money, entries)
    return [_block(words, money, entry) for entry in entries]


def _empty_blocks(words: CatalogWords | SpanishWords, header: str, footer: str) -> list[str]:
    """English always says there is nothing to offer. The Spanish layout has no line of its
    own for it, so it writes the English one only when Telegram would get no text at all."""
    if isinstance(words, SpanishWords) and (header != "" or footer != ""):
        return []
    return [words.nothing_to_offer]


def _join(header: str, blocks: Sequence[str], footer: str) -> str:
    """The one place that lays out header, blocks and footer (the plan's invariant):
    every section blank-line separated, a blank header or footer left out."""
    sections: list[str] = []
    if header != "":
        sections.append(header)
    sections.extend(blocks)
    if footer != "":
        sections.append(footer)
    return "\n\n".join(sections)


def _block(words: CatalogWords, money: MoneyFormat, entry: CatalogEntry) -> str:
    lines = [_name_line(entry)]
    if entry.attributes.indica_share is not None:
        percent = entry.attributes.indica_share.percent
        lines.append(words.indica(str(percent), str(100 - percent)))
    if entry.attributes.aroma is not None:
        lines.append(words.aroma(entry.attributes.aroma.text))
    abbr = words.unit_abbr(entry.unit)
    lines.append(words.price_per_unit(price=money_figure(entry.price.list_price, money), abbr=abbr))
    if entry.price.bulk_price is not None and entry.price.bulk_minimum is not None:
        lines.append(
            words.bulk(
                quantity=_quantity(entry.price.bulk_minimum, entry.unit, words),
                price=money_figure(entry.price.bulk_price, money),
                abbr=abbr,
            )
        )
    return "\n".join(lines)


def _name_line(entry: CatalogEntry) -> str:
    if entry.attributes.emoji is not None:
        return f"{entry.attributes.emoji.value} **{entry.name}**"
    return f"**{entry.name}**"


def _quantity(quantity: Quantity, unit: Unit, words: CatalogWords) -> str:
    """`10 kg`, `2,5 u`: `quantity_figure`, a plain space and the abbreviation, which is the
    words' alone. No thousands separator (`1250 g`): #1363 criterion 2 keeps gram text
    byte-identical. Aligning with the screens' `1.250 g` is a separate follow-up."""
    return f"{quantity_figure(quantity)} {words.unit_abbr(unit)}"

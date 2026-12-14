"""The one place the catalog text is written (CONTEXT.md: Catalog; the plan's
invariant): no other module, front included, formats an attached amount such as
`$11.000`, a catalog quantity or assembles a variety block. The symbol and decimals are the
business's own `MoneyFormat`; none is written here.
"""

from __future__ import annotations

from collections.abc import Sequence
from dataclasses import dataclass

from app.catalog.domain.attributes import CatalogAttributes
from app.catalog.domain.product import CatalogPrice
from app.catalog.domain.words import CatalogWords
from app.shared.money import HUNDREDTHS_PER_UNIT, MAX_DECIMALS, Money, MoneyFormat
from app.shared.quantity import Quantity
from app.shared.unit import Unit


@dataclass(frozen=True)
class CatalogEntry:
    name: str
    attributes: CatalogAttributes
    price: CatalogPrice
    unit: Unit


def catalog_text(
    words: CatalogWords,
    money: MoneyFormat,
    header: str,
    footer: str,
    entries: Sequence[CatalogEntry],
) -> str | None:
    """`None` with no entries, even if the header or footer is not blank. Otherwise the
    header (if not `""`), one block per entry in the order given, the footer (if not
    `""`), every section joined by exactly one blank line."""
    if not entries:
        return None
    return _join(header, [_block(words, money, entry) for entry in entries], footer)


def pinned_catalog_text(
    words: CatalogWords,
    money: MoneyFormat,
    header: str,
    footer: str,
    entries: Sequence[CatalogEntry],
) -> str:
    """What Telegram needs (#10): `catalog_text`'s text, or — when nothing qualifies —
    the header, the words' nothing-to-offer line and the footer, so the pin
    always has something to show. `GET /catalog` and Copiar keep `catalog_text`'s own
    `None` and their own empty state; this is the only other caller of `_join`."""
    text = catalog_text(words, money, header, footer, entries)
    if text is not None:
        return text
    return _join(header, [words.nothing_to_offer], footer)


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
    lines.append(words.price_per_unit(price=_money(entry.price.list_price, money), abbr=abbr))
    if entry.price.bulk_price is not None and entry.price.bulk_minimum is not None:
        lines.append(
            words.bulk(
                quantity=_quantity(entry.price.bulk_minimum, entry.unit, words),
                price=_money(entry.price.bulk_price, money),
                abbr=abbr,
            )
        )
    return "\n".join(lines)


def _name_line(entry: CatalogEntry) -> str:
    if entry.attributes.emoji is not None:
        return f"{entry.attributes.emoji.value} **{entry.name}**"
    return f"**{entry.name}**"


def _money(amount: Money, money: MoneyFormat) -> str:
    """`$11.000`, `US$11.000,50`: the business's symbol attached to the figure, a dot every
    three digits and exactly the business's decimals after a comma. Integer arithmetic
    only: no `float`, `round()` or `Decimal`. A stored amount never has more decimals than the
    format shows (lowering is refused otherwise), so the places cut off are always zeros."""
    sign = "-" if amount.hundredths < 0 else ""
    units, cents = divmod(abs(amount.hundredths), HUNDREDTHS_PER_UNIT)
    figure = f"{units:,}".replace(",", ".")
    if money.decimals > 0:
        figure += "," + f"{cents:0{MAX_DECIMALS}d}"[: money.decimals]
    return f"{money.symbol}{sign}{figure}"


def _quantity(quantity: Quantity, unit: Unit, words: CatalogWords) -> str:
    """`10 kg` when whole; otherwise a comma with the trailing zeros dropped: `2,5 u`,
    `2,25 g`. The abbreviation is the words' alone. Reads `Quantity.hundredths`, never a float
    and never `unit.decimals`: `Unit.check` keeps stored digits within the Unit, and a digit
    it did not admit is shown, never cut or rounded. No thousands separator and a plain space
    before the abbreviation (`1250 g`): #1363 criterion 2 keeps gram text byte-identical.
    Aligning with the screens' `1.250 g` is a separate follow-up."""
    whole, remainder = divmod(quantity.hundredths, 100)
    abbr = words.unit_abbr(unit)
    if remainder == 0:
        return f"{whole} {abbr}"
    decimal = f"{remainder:02d}".rstrip("0")
    return f"{whole},{decimal} {abbr}"

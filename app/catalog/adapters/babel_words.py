"""`CatalogWordsSource` over the copy module's gettext catalogs (docs/adr/0050). Built once
per language when the app is created, so each catalog read is a dict lookup; the domain
gets plain strings and callables and never sees Babel. The Spanish layout's words are the
domain's own literals, except the nothing-to-offer line, which is the English copy's.
"""

from __future__ import annotations

from typing import Literal, overload

from babel.support import Translations

from app.catalog.application.ports import CatalogTextLanguage
from app.catalog.domain.header_footer import CatalogLanguageChoice
from app.catalog.domain.spanish_layout import SpanishWords
from app.catalog.domain.text import LayoutWords
from app.catalog.domain.words import CatalogWords
from app.shared.copy import CopyCatalog, required_text
from app.shared.language import ENGLISH, Language
from app.shared.unit import Unit

NOTHING_TO_OFFER = "catalog.nothing_to_offer"
INDICA = "catalog.indica_line"
AROMA = "catalog.aroma_line"
PRICE_PER_GRAM = "catalog.price_per_gram_line"
BULK = "catalog.bulk_line"
UNIT_ABBR_PREFIX = "catalog.unit_abbr."


def _words(translations: Translations) -> CatalogWords:
    indica = required_text(translations, INDICA)
    aroma = required_text(translations, AROMA)
    price_per_gram = required_text(translations, PRICE_PER_GRAM)
    bulk = required_text(translations, BULK)
    abbreviations = {
        unit: required_text(translations, f"{UNIT_ABBR_PREFIX}{unit.value}") for unit in Unit
    }

    def price_line(*, price: str, abbr: str) -> str:
        return price_per_gram.format(price=price, unit=abbr)

    def bulk_line(*, quantity: str, price: str, abbr: str) -> str:
        return bulk.format(quantity=quantity, price=price, unit=abbr)

    return CatalogWords(
        nothing_to_offer=required_text(translations, NOTHING_TO_OFFER),
        indica=lambda share, other: indica.format(indica=share, sativa=other),
        aroma=lambda text: aroma.format(aroma=text),
        price_per_unit=price_line,
        bulk=bulk_line,
        unit_abbr=lambda unit: abbreviations[unit],
    )


class BabelCatalogWords:
    def __init__(self, copy_catalog: CopyCatalog) -> None:
        self._copy_catalog = copy_catalog
        languages = copy_catalog.languages() | {ENGLISH}
        self._words = {
            language: _words(copy_catalog.translations_or_english(language))
            for language in languages
        }
        self._spanish = SpanishWords(nothing_to_offer=self._words[ENGLISH].nothing_to_offer)

    @overload
    def words_for(self, language: Language) -> CatalogWords: ...

    @overload
    def words_for(self, language: Literal[CatalogLanguageChoice.SPANISH]) -> LayoutWords: ...

    def words_for(self, language: CatalogTextLanguage) -> LayoutWords:
        if language is CatalogLanguageChoice.SPANISH:
            return self._spanish
        if language not in self._words:
            # A language the copy had no catalog for when this was built: the copy
            # module decides what it renders (English), not this adapter.
            self._words[language] = _words(self._copy_catalog.translations_or_english(language))
        return self._words[language]

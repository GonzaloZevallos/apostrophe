"""Ports the catalog declares over the other hexagons and its own storage
(docs/adr/0006). No implementation lives here; `app/catalog/adapters/` implements each
one, the only place in the catalog allowed to import `app.products`, `app.stock` or
`app.accounts`.
"""

from __future__ import annotations

from datetime import date
from enum import Enum, auto
from typing import Literal, Protocol, overload

from app.catalog.domain.attributes import CatalogAttributes, ProductDescription
from app.catalog.domain.header_footer import CatalogHeaderFooter, CatalogLanguageChoice
from app.catalog.domain.product import ArchivedCatalogProduct, CatalogProduct, StockStatus
from app.catalog.domain.text import LayoutWords
from app.catalog.domain.words import CatalogWords
from app.shared.language import Language
from app.shared.money import MoneyFormat
from app.shared.pricing_settings import PricingSettings

CatalogTextLanguage = Language | Literal[CatalogLanguageChoice.SPANISH]
"""What a catalog text is written in: Spanish, with its own layout, or the language the lines
of the English layout are written in."""


class Keep(Enum):
    """The choice that leaves a stored value as it is."""

    KEEP = auto()


class CatalogVarieties(Protocol):
    def on(self, day: date) -> list[CatalogProduct]:
        """Every variety of the business, in name-key order, with its current price on
        `day` or `None`."""
        ...

    def archived(self) -> list[ArchivedCatalogProduct]:
        """Every archived variety of the business, in name-key order."""
        ...

    def exists(self, variety_id: int) -> bool:
        """The variety is this business's, archived or not."""
        ...

    def usable(self, variety_id: int) -> bool:
        """The variety is this business's and not archived: only such a variety takes
        attributes (docs/adr/0032)."""
        ...


class CatalogStock(Protocol):
    def statuses(self, day: date) -> dict[int, StockStatus]:
        """Every variety's stock status, by variety id, as of `day`."""
        ...


class CatalogAttributesRepository(Protocol):
    def all(self) -> dict[int, CatalogAttributes]:
        """Every variety that has an attributes row, by variety id. A variety absent
        here reads as `CatalogAttributes.default()`."""
        ...

    def put(
        self,
        variety_id: int,
        attributes: CatalogAttributes,
        description: ProductDescription | None | Keep,
    ) -> None:
        """Writes `attributes`, all but their description, which is the `description`
        argument: `Keep.KEEP` leaves the stored one (none on a new row), `None` clears it
        and a `ProductDescription` sets it."""
        ...


class CatalogHeaderFooterRepository(Protocol):
    def get(self) -> CatalogHeaderFooter: ...

    def get_language(self) -> CatalogLanguageChoice:
        """The stored Catalog language. A stored value outside the enum raises."""
        ...

    def put(
        self, header_footer: CatalogHeaderFooter, language: CatalogLanguageChoice | None
    ) -> None:
        """Replaces the header and footer. `language` replaces the stored Catalog
        language; `None` keeps the stored value, and raises if it is outside the enum."""
        ...


class CatalogPricingSettings(Protocol):
    def current(self) -> PricingSettings:
        """The business's pricing switches. Read once per catalog read."""
        ...


class CatalogMoneyFormat(Protocol):
    def current(self) -> MoneyFormat:
        """How the business shows money: its symbol and decimals, never the scale it
        stores amounts at. Read once per catalog read (docs/adr/0055, docs/adr/0058)."""
        ...


class HeaderFooterDefaults(Protocol):
    def for_language(self, language: Language) -> CatalogHeaderFooter:
        """The header and footer a business opened in `language` starts with, English for
        a language the copy has no catalog for."""
        ...


class CatalogWordsSource(Protocol):
    @overload
    def words_for(self, language: Language) -> CatalogWords: ...

    @overload
    def words_for(self, language: Literal[CatalogLanguageChoice.SPANISH]) -> LayoutWords: ...

    def words_for(self, language: CatalogTextLanguage) -> LayoutWords:
        """The words of the catalog text in `language`: those of the Spanish layout for
        Spanish, else the English layout's fixed lines in that language, English for a
        language the copy has no catalog for."""
        ...


class CatalogLanguage(Protocol):
    def language_of(self, business_id: int) -> CatalogTextLanguage:
        """What the business's catalog texts are written in: Spanish, or the language the
        English layout's lines are written in. The adapter decides which. A business with no
        stored Catalog language, or one that no longer exists, answers as `english` does."""
        ...

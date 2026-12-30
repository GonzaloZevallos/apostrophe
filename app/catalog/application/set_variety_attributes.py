"""`PUT /catalog/products/{product_id}`'s use case (CONTEXT.md: Catalog attributes).
The variety is checked through `CatalogVarieties.exists` (404) and `usable` (an archived
variety's attributes are read-only) before any write (the plan's invariant); the write
replaces whether it is shown, its emoji, its indica share and its aroma in one upsert, and
keeps, clears or sets its description as the caller chooses. Then the use case commits once
and answers the full catalog, the same shape `read_catalog` does.
"""

from __future__ import annotations

from datetime import date

from app.catalog.application.errors import CatalogVarietyArchived, CatalogVarietyNotFound
from app.catalog.application.ports import (
    CatalogAttributesRepository,
    CatalogHeaderFooterRepository,
    CatalogLanguage,
    CatalogMoneyFormat,
    CatalogPricingSettings,
    CatalogStock,
    CatalogVarieties,
    CatalogWordsSource,
    Keep,
)
from app.catalog.application.read_catalog import CatalogView, read_catalog
from app.catalog.domain.attributes import CatalogAttributes, ProductDescription
from app.shared.transaction import Transaction


def write_variety_attributes(
    varieties: CatalogVarieties,
    attributes_repo: CatalogAttributesRepository,
    transaction: Transaction,
    variety_id: int,
    shown: bool,
    emoji: str | None,
    indica_share: int | None,
    aroma: str | None,
    description: str | None | Keep,
) -> None:
    """The write alone, with no catalog read after it: what the spreadsheet import needs,
    since it discards the answer."""
    if not varieties.exists(variety_id):
        raise CatalogVarietyNotFound(variety_id)
    if not varieties.usable(variety_id):
        raise CatalogVarietyArchived(variety_id)
    attributes = CatalogAttributes.of(shown, emoji, indica_share, aroma)
    new_description = (
        ProductDescription.of(description) if isinstance(description, str) else description
    )
    attributes_repo.put(variety_id, attributes, new_description)
    transaction.commit()


def set_variety_attributes(
    varieties: CatalogVarieties,
    stock: CatalogStock,
    attributes_repo: CatalogAttributesRepository,
    header_footer_repo: CatalogHeaderFooterRepository,
    pricing_settings: CatalogPricingSettings,
    money_format: CatalogMoneyFormat,
    words: CatalogWordsSource,
    language: CatalogLanguage,
    business_id: int,
    transaction: Transaction,
    variety_id: int,
    shown: bool,
    emoji: str | None,
    indica_share: int | None,
    aroma: str | None,
    description: str | None | Keep,
    today: date,
) -> CatalogView:
    write_variety_attributes(
        varieties,
        attributes_repo,
        transaction,
        variety_id,
        shown,
        emoji,
        indica_share,
        aroma,
        description,
    )
    return read_catalog(
        varieties,
        stock,
        attributes_repo,
        header_footer_repo,
        pricing_settings,
        money_format,
        words,
        language,
        business_id,
        today,
    )

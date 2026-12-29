"""`GET /api/catalog/products/{product_id}/text`'s use case
(docs/product/product-catalog-text.md): one Product's Catalog block, computed fresh from
today's price and stock status. Nothing is written.
"""

from __future__ import annotations

from dataclasses import dataclass, replace
from datetime import date

from app.catalog.application.errors import CatalogVarietyArchived, CatalogVarietyNotFound
from app.catalog.application.ports import (
    CatalogAttributesRepository,
    CatalogLanguage,
    CatalogMoneyFormat,
    CatalogPricingSettings,
    CatalogStock,
    CatalogVarieties,
    CatalogWordsSource,
)
from app.catalog.application.read_catalog import qualify_product
from app.catalog.domain.attributes import CatalogAttributes
from app.catalog.domain.product import CatalogState
from app.catalog.domain.text import catalog_entry_text


@dataclass(frozen=True)
class ProductTextView:
    state: CatalogState
    text: str | None


def read_product_text(
    varieties: CatalogVarieties,
    stock: CatalogStock,
    attributes_repo: CatalogAttributesRepository,
    pricing_settings: CatalogPricingSettings,
    money_format: CatalogMoneyFormat,
    words: CatalogWordsSource,
    language: CatalogLanguage,
    business_id: int,
    product_id: int,
    today: date,
) -> ProductTextView:
    """A Hidden product is qualified as if shown; its stored mark stays as it is."""
    product = next((each for each in varieties.on(today) if each.id == product_id), None)
    if product is None:
        if not varieties.exists(product_id):
            raise CatalogVarietyNotFound(product_id)
        raise CatalogVarietyArchived(product_id)
    attributes = attributes_repo.all().get(product_id, CatalogAttributes.default())
    status = stock.statuses(today).get(product_id, "no_entries")
    state, entry = qualify_product(
        product,
        replace(attributes, shown=True),
        status,
        pricing_settings.current().is_bulk_pricing,
    )
    if entry is None:
        return ProductTextView(state=state, text=None)
    text = catalog_entry_text(
        words.words_for(language.language_of(business_id)), money_format.current(), entry
    )
    return ProductTextView(state=state, text=text)

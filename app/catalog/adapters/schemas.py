from __future__ import annotations

from pydantic import BaseModel, field_validator

from app.catalog.application.read_archived import ArchivedCatalogVarietyView
from app.catalog.application.read_catalog import CatalogVarietyView, CatalogView
from app.catalog.application.read_product_text import ProductTextView
from app.catalog.domain.header_footer import CatalogLanguageChoice
from app.catalog.domain.product import CatalogState


class CatalogAttributesIn(BaseModel):
    shown: bool
    emoji: str | None
    indica_share: int | None
    aroma: str | None
    # No length rule here: `ProductDescription` owns it. Omitted is told apart from
    # `null` through `model_fields_set`.
    description: str | None = None

    @field_validator("description")
    @classmethod
    def _encodable(cls, value: str | None) -> str | None:
        """Refuses a lone surrogate. `UnicodeEncodeError` is a `ValueError` whose text
        quotes the character and `app/main.py` returns `msg`, hence the fixed text and
        `from None`."""
        if value is not None:
            try:
                value.encode("utf-8")
            except UnicodeEncodeError:
                raise ValueError("the text is not valid Unicode") from None
        return value


class HeaderFooterIn(BaseModel):
    header: str
    footer: str
    catalog_language: CatalogLanguageChoice | None = None


class CatalogProductOut(BaseModel):
    product_id: int
    name: str
    emoji: str | None
    indica_share: int | None
    aroma: str | None
    description: str | None
    shown: bool
    state: CatalogState

    @classmethod
    def of(cls, view: CatalogVarietyView) -> CatalogProductOut:
        return cls(
            product_id=view.id,
            name=view.name,
            emoji=view.emoji,
            indica_share=view.indica_share,
            aroma=view.aroma,
            description=view.description,
            shown=view.shown,
            state=view.state,
        )


class CatalogOut(BaseModel):
    text: str | None
    header: str
    footer: str
    catalog_language: CatalogLanguageChoice
    products: list[CatalogProductOut]

    @classmethod
    def of(cls, view: CatalogView) -> CatalogOut:
        return cls(
            text=view.text,
            header=view.header,
            footer=view.footer,
            catalog_language=view.catalog_language,
            products=[CatalogProductOut.of(v) for v in view.varieties],
        )


class ProductTextOut(BaseModel):
    state: CatalogState
    text: str | None

    @classmethod
    def of(cls, view: ProductTextView) -> ProductTextOut:
        return cls(state=view.state, text=view.text)


class ArchivedCatalogProductOut(BaseModel):
    product_id: int
    name: str
    shown: bool
    emoji: str | None
    indica_share: int | None
    aroma: str | None
    description: str | None

    @classmethod
    def of(cls, view: ArchivedCatalogVarietyView) -> ArchivedCatalogProductOut:
        return cls(
            product_id=view.variety_id,
            name=view.name,
            shown=view.shown,
            emoji=view.emoji,
            indica_share=view.indica_share,
            aroma=view.aroma,
            description=view.description,
        )

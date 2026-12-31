from collections.abc import Callable
from datetime import date
from typing import Annotated, cast

from fastapi import APIRouter, Depends, Request
from sqlalchemy.orm import Session

from app.accounts.adapters.deps import CurrentBusinessId
from app.catalog.adapters.schemas import (
    ArchivedCatalogProductOut,
    CatalogAttributesIn,
    CatalogOut,
    HeaderFooterIn,
    ProductTextOut,
)
from app.catalog.adapters.sql_attributes import SqlCatalogAttributes
from app.catalog.adapters.sql_catalog_varieties import SqlCatalogVarieties
from app.catalog.adapters.sql_header_footer import SqlCatalogHeaderFooter
from app.catalog.adapters.stock_status import StockStatusesFromStock
from app.catalog.application import set_header_footer as set_header_footer_uc
from app.catalog.application import set_variety_attributes as set_variety_attributes_uc
from app.catalog.application.errors import CatalogVarietyArchived, CatalogVarietyNotFound
from app.catalog.application.ports import (
    CatalogLanguage,
    CatalogMoneyFormat,
    CatalogPricingSettings,
    CatalogWordsSource,
    Keep,
)
from app.catalog.application.read_archived import read_archived
from app.catalog.application.read_catalog import read_catalog
from app.catalog.application.read_product_text import read_product_text
from app.catalog.domain.errors import (
    AromaTooLong,
    DescriptionTooLong,
    EmojiInvalid,
    FooterTooLong,
    HeaderTooLong,
    IndicaShareInvalid,
)
from app.clock import get_today
from app.db import get_session
from app.http_errors import TranslateErrors
from app.products.application.errors import ProductArchived, ProductNotFound

router = APIRouter(prefix="/catalog", tags=["catalog"])
product_text_router = APIRouter(prefix="/api/catalog", tags=["catalog"])

SessionDep = Annotated[Session, Depends(get_session)]
TodayDep = Annotated[date, Depends(get_today)]


def get_varieties(session: SessionDep, business_id: CurrentBusinessId) -> SqlCatalogVarieties:
    return SqlCatalogVarieties(session, business_id)


def get_stock(session: SessionDep, business_id: CurrentBusinessId) -> StockStatusesFromStock:
    return StockStatusesFromStock(session, business_id)


def get_attributes(session: SessionDep, business_id: CurrentBusinessId) -> SqlCatalogAttributes:
    return SqlCatalogAttributes(session, business_id)


def get_header_footer(
    session: SessionDep, business_id: CurrentBusinessId
) -> SqlCatalogHeaderFooter:
    return SqlCatalogHeaderFooter(session, business_id)


def get_pricing_settings(
    request: Request, session: SessionDep, business_id: CurrentBusinessId
) -> CatalogPricingSettings:
    # The catalog reaches the switches only through its own port; `app/main.py` puts the
    # real implementation on `app.state.catalog_pricing_settings` as a factory (ADR-0006).
    factory = cast(
        Callable[[Session, int], CatalogPricingSettings],
        request.app.state.catalog_pricing_settings,
    )
    return factory(session, business_id)


def get_money_format(
    request: Request, session: SessionDep, business_id: CurrentBusinessId
) -> CatalogMoneyFormat:
    # The catalog reads how money is shown only through its own port; `app/main.py` puts
    # the real implementation on `app.state.catalog_money_format` as a factory (ADR-0055).
    factory = cast(
        Callable[[Session, int], CatalogMoneyFormat], request.app.state.catalog_money_format
    )
    return factory(session, business_id)


def get_words(request: Request) -> CatalogWordsSource:
    # Built once by `app/main.py`: the words of every language, a dict lookup per read.
    return cast(CatalogWordsSource, request.app.state.catalog_words)


def get_language(request: Request, session: SessionDep) -> CatalogLanguage:
    # The forced language is applied inside the factory `app/main.py` built, never here.
    factory = cast(Callable[[Session], CatalogLanguage], request.app.state.catalog_language)
    return factory(session)


VarietiesDep = Annotated[SqlCatalogVarieties, Depends(get_varieties)]
StockDep = Annotated[StockStatusesFromStock, Depends(get_stock)]
AttributesDep = Annotated[SqlCatalogAttributes, Depends(get_attributes)]
HeaderFooterDep = Annotated[SqlCatalogHeaderFooter, Depends(get_header_footer)]
PricingSettingsDep = Annotated[CatalogPricingSettings, Depends(get_pricing_settings)]
MoneyFormatDep = Annotated[CatalogMoneyFormat, Depends(get_money_format)]
WordsDep = Annotated[CatalogWordsSource, Depends(get_words)]
LanguageDep = Annotated[CatalogLanguage, Depends(get_language)]


as_http = TranslateErrors(
    [
        (404, (CatalogVarietyNotFound, ProductNotFound, ProductArchived)),
        (
            422,
            (
                EmojiInvalid,
                IndicaShareInvalid,
                AromaTooLong,
                DescriptionTooLong,
                HeaderTooLong,
                FooterTooLong,
            ),
        ),
    ]
)


@router.get("")
def get_catalog(
    varieties: VarietiesDep,
    stock: StockDep,
    attributes: AttributesDep,
    header_footer: HeaderFooterDep,
    pricing_settings: PricingSettingsDep,
    money_format: MoneyFormatDep,
    words: WordsDep,
    language: LanguageDep,
    business_id: CurrentBusinessId,
    today: TodayDep,
) -> CatalogOut:
    view = read_catalog(
        varieties,
        stock,
        attributes,
        header_footer,
        pricing_settings,
        money_format,
        words,
        language,
        business_id,
        today,
    )
    return CatalogOut.of(view)


@router.get("/archived")
def get_archived(
    varieties: VarietiesDep, attributes: AttributesDep
) -> list[ArchivedCatalogProductOut]:
    return [ArchivedCatalogProductOut.of(view) for view in read_archived(varieties, attributes)]


@router.put("/products/{product_id}")
def put_variety_attributes(
    product_id: int,
    body: CatalogAttributesIn,
    varieties: VarietiesDep,
    stock: StockDep,
    attributes: AttributesDep,
    header_footer: HeaderFooterDep,
    pricing_settings: PricingSettingsDep,
    money_format: MoneyFormatDep,
    words: WordsDep,
    language: LanguageDep,
    business_id: CurrentBusinessId,
    session: SessionDep,
    today: TodayDep,
) -> CatalogOut:
    with as_http:
        try:
            view = set_variety_attributes_uc.set_variety_attributes(
                varieties,
                stock,
                attributes,
                header_footer,
                pricing_settings,
                money_format,
                words,
                language,
                business_id,
                session,
                product_id,
                body.shown,
                body.emoji,
                body.indica_share,
                body.aroma,
                body.description if "description" in body.model_fields_set else Keep.KEEP,
                today,
            )
        except CatalogVarietyArchived as exc:
            raise ProductArchived(product_id) from exc
        return CatalogOut.of(view)


@router.put("/header-footer")
def put_header_footer(
    body: HeaderFooterIn,
    varieties: VarietiesDep,
    stock: StockDep,
    attributes: AttributesDep,
    header_footer: HeaderFooterDep,
    pricing_settings: PricingSettingsDep,
    money_format: MoneyFormatDep,
    words: WordsDep,
    language: LanguageDep,
    business_id: CurrentBusinessId,
    session: SessionDep,
    today: TodayDep,
) -> CatalogOut:
    with as_http:
        view = set_header_footer_uc.set_header_footer(
            varieties,
            stock,
            attributes,
            header_footer,
            pricing_settings,
            money_format,
            words,
            language,
            business_id,
            session,
            body.header,
            body.footer,
            today,
            body.catalog_language,
        )
        return CatalogOut.of(view)


@product_text_router.get("/products/{product_id}/text")
def get_product_text(
    product_id: int,
    varieties: VarietiesDep,
    stock: StockDep,
    attributes: AttributesDep,
    pricing_settings: PricingSettingsDep,
    money_format: MoneyFormatDep,
    words: WordsDep,
    language: LanguageDep,
    business_id: CurrentBusinessId,
    today: TodayDep,
) -> ProductTextOut:
    with as_http:
        try:
            view = read_product_text(
                varieties,
                stock,
                attributes,
                pricing_settings,
                money_format,
                words,
                language,
                business_id,
                product_id,
                today,
            )
        except CatalogVarietyNotFound as exc:
            raise ProductNotFound(product_id) from exc
        except CatalogVarietyArchived as exc:
            raise ProductArchived(product_id) from exc
        return ProductTextOut.of(view)

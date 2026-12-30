from collections.abc import Callable
from datetime import date
from typing import Annotated, cast

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.orm import Session

from app.accounts.adapters.deps import CurrentBusinessId
from app.clock import Clock, get_clock, get_today
from app.db import get_session
from app.http_errors import TranslateErrors
from app.money_route import MoneyJsonRoute
from app.products.adapters.schemas import (
    PriceEntryIn,
    PriceEntryOut,
    ProductCostOut,
    ProductDetailOut,
    ProductEditIn,
    ProductIn,
    ProductOut,
)
from app.products.adapters.sql_products import SqlProducts
from app.products.adapters.vip_type_prices import SqlVipTypePrices
from app.products.application import manage_prices, manage_products
from app.products.application.cost_and_margins import cost_and_margins_of
from app.products.application.errors import (
    NameHeldByArchived,
    NameTaken,
    ProductHasHistory,
    ProductNotFound,
    ProductUnitLocked,
)
from app.products.application.ports import (
    LatestCostedPurchase,
    MoneyFormatReader,
    PhotoVersions,
    PricingSettingsReader,
    ProductLeaving,
    ProductThresholds,
    VipTypePrices,
)
from app.products.domain.product import (
    CustomerTypePriceNotBelowList,
    DuplicateEffectiveDate,
    Product,
    ProductArchived,
    ProductRuleBroken,
    UnknownPriceEntry,
)
from app.shared.money import TooManyDecimals
from app.shared.quantity import InvalidQuantity, Quantity

router = APIRouter(prefix="/api/products", tags=["products"], route_class=MoneyJsonRoute)


SessionDep = Annotated[Session, Depends(get_session)]


def get_products(session: SessionDep, business_id: CurrentBusinessId) -> SqlProducts:
    return SqlProducts(session, business_id)


def get_pricing_settings(
    request: Request, session: SessionDep, business_id: CurrentBusinessId
) -> PricingSettingsReader:
    # Varieties never imports `app.pricing_settings`: `app/main.py` hangs the real
    # reader on `app.state` as a `(Session, business_id)` factory (docs/adr/0006).
    factory = cast(
        Callable[[Session, int], PricingSettingsReader],
        request.app.state.varieties_pricing_settings,
    )
    return factory(session, business_id)


def get_money_format(
    request: Request, session: SessionDep, business_id: CurrentBusinessId
) -> MoneyFormatReader:
    # Products never imports `app.money_format` (docs/adr/0055): `app/main.py` hangs
    # `SqlMoneyFormat` on `app.state.products_money_format` as a factory.
    factory = cast(
        Callable[[Session, int], MoneyFormatReader], request.app.state.products_money_format
    )
    return factory(session, business_id)


def get_leaving(
    request: Request, session: SessionDep, business_id: CurrentBusinessId
) -> ProductLeaving:
    # Varieties never imports stock or the catalog (CODING_STANDARDS section 1):
    # `app/main.py` hangs their composite on `app.state.variety_leaving` as a factory,
    # the same shape `line_costs` uses.
    factory = cast(Callable[[Session, int], ProductLeaving], request.app.state.variety_leaving)
    return factory(session, business_id)


def get_latest_costed_purchase(
    request: Request, session: SessionDep, business_id: CurrentBusinessId
) -> LatestCostedPurchase:
    # Products never imports `app.stock`: `app/main.py` hangs the stock reader of the latest
    # costed Purchase on `app.state` as a `(Session, business_id)` factory.
    factory = cast(
        Callable[[Session, int], LatestCostedPurchase],
        request.app.state.products_latest_costed_purchase,
    )
    return factory(session, business_id)


def get_product_thresholds(
    request: Request, session: SessionDep, business_id: CurrentBusinessId
) -> ProductThresholds:
    # Products never imports `app.stock`: `app/main.py` hangs the stock reader of the
    # Low-stock threshold on `app.state` as a `(Session, business_id)` factory.
    factory = cast(
        Callable[[Session, int], ProductThresholds], request.app.state.products_thresholds
    )
    return factory(session, business_id)


def get_photo_versions(
    request: Request, session: SessionDep, business_id: CurrentBusinessId
) -> PhotoVersions:
    # Products never imports `app.product_photo`: `app/main.py` hangs its reader of photo
    # versions on `app.state` as a `(Session, business_id)` factory.
    factory = cast(
        Callable[[Session, int], PhotoVersions], request.app.state.products_photo_versions
    )
    return factory(session, business_id)


def get_vip_type_prices(session: SessionDep, business_id: CurrentBusinessId) -> VipTypePrices:
    return SqlVipTypePrices(session, business_id)


def get_vip_type_id(
    vip_prices: Annotated[VipTypePrices, Depends(get_vip_type_prices)],
) -> int | None:
    return vip_prices.vip_type_id()


ProductsDep = Annotated[SqlProducts, Depends(get_products)]
VipPricesDep = Annotated[VipTypePrices, Depends(get_vip_type_prices)]
VipTypeIdDep = Annotated[int | None, Depends(get_vip_type_id)]
SettingsDep = Annotated[PricingSettingsReader, Depends(get_pricing_settings)]
MoneyFormatDep = Annotated[MoneyFormatReader, Depends(get_money_format)]
LeavingDep = Annotated[ProductLeaving, Depends(get_leaving)]
LatestCostedPurchaseDep = Annotated[LatestCostedPurchase, Depends(get_latest_costed_purchase)]
ProductThresholdsDep = Annotated[ProductThresholds, Depends(get_product_thresholds)]
PhotoVersionsDep = Annotated[PhotoVersions, Depends(get_photo_versions)]
TodayDep = Annotated[date, Depends(get_today)]
ClockDep = Annotated[Clock, Depends(get_clock)]


as_http = TranslateErrors(
    [
        (404, (ProductNotFound, ProductArchived, UnknownPriceEntry)),
        (
            409,
            (
                NameTaken,
                NameHeldByArchived,
                ProductHasHistory,
                ProductUnitLocked,
                DuplicateEffectiveDate,
            ),
        ),
        (422, (ProductRuleBroken, CustomerTypePriceNotBelowList, InvalidQuantity, TooManyDecimals)),
    ]
)


def _unit_locked(products: SqlProducts, product: Product) -> bool:
    return product.id in manage_products.unit_locked_ids(products, [product])


def _stored_id(product: Product) -> int:
    assert product.id is not None, "only stored products go out"
    return product.id


def _photo_version(photo_versions: PhotoVersions, product: Product) -> str | None:
    product_id = _stored_id(product)
    return photo_versions.versions_of([product_id]).get(product_id)


@router.get("")
def list_all_products(
    products: ProductsDep,
    today: TodayDep,
    vip_type_id: VipTypeIdDep,
    photo_versions: PhotoVersionsDep,
    on: date | None = None,
    archived: bool = False,
) -> list[ProductOut]:
    """Each product's current price as of `on` (today when omitted, docs/adr/0011),
    inside the session's own business. Archived products only with `archived=true`."""
    day = on or today
    listed = manage_products.list_products(products, archived=archived)
    locked = manage_products.unit_locked_ids(products, listed)
    versions = photo_versions.versions_of([_stored_id(v) for v in listed])
    return [
        ProductOut.of(
            v,
            day,
            vip_type_id,
            unit_locked=v.id in locked,
            photo_version=versions.get(_stored_id(v)),
        )
        for v in listed
    ]


@router.post("", status_code=201)
def register_product(
    body: ProductIn,
    products: ProductsDep,
    session: SessionDep,
    today: TodayDep,
    vip_type_id: VipTypeIdDep,
) -> ProductOut:
    with as_http:
        product = manage_products.register_product(products, session, body.name, body.unit)
        return ProductOut.of(
            product, today, vip_type_id, unit_locked=False, photo_version=None
        )


@router.get("/{product_id}")
def get_product(
    product_id: int,
    products: ProductsDep,
    today: TodayDep,
    vip_type_id: VipTypeIdDep,
    settings: SettingsDep,
    purchases: LatestCostedPurchaseDep,
    photo_versions: PhotoVersionsDep,
) -> ProductDetailOut:
    with as_http:
        product = manage_products.get_product(products, product_id=product_id)
        removal = manage_products.removal_offered(products, product)
        cost = cost_and_margins_of(product, settings.current(), purchases, today)
        unit_locked = _unit_locked(products, product)
        out = ProductOut.of(
            product,
            today,
            vip_type_id,
            unit_locked=unit_locked,
            photo_version=_photo_version(photo_versions, product),
        )
        return ProductDetailOut(
            **out.model_dump(),
            removal=removal,
            cost=ProductCostOut.of(cost),
        )


@router.delete("/{product_id}", status_code=204)
def delete_product(
    product_id: int,
    products: ProductsDep,
    leaving: LeavingDep,
    vip_prices: VipPricesDep,
    session: SessionDep,
) -> None:
    with as_http:
        manage_products.delete_product(
            products, leaving, vip_prices, session, product_id=product_id
        )


@router.patch("/{product_id}")
def edit_product(
    product_id: int,
    body: ProductEditIn,
    products: ProductsDep,
    thresholds: ProductThresholdsDep,
    session: SessionDep,
    today: TodayDep,
    vip_type_id: VipTypeIdDep,
    photo_versions: PhotoVersionsDep,
) -> ProductOut:
    with as_http:
        product = manage_products.edit_product(
            products,
            session,
            product_id=product_id,
            raw_name=body.name,
            unit=body.unit,
            thresholds=thresholds,
        )
        unit_locked = _unit_locked(products, product)
        return ProductOut.of(
            product,
            today,
            vip_type_id,
            unit_locked=unit_locked,
            photo_version=_photo_version(photo_versions, product),
        )


@router.post("/{product_id}/archive")
def archive_product(
    product_id: int,
    products: ProductsDep,
    session: SessionDep,
    today: TodayDep,
    clock: ClockDep,
    vip_type_id: VipTypeIdDep,
    photo_versions: PhotoVersionsDep,
) -> ProductOut:
    with as_http:
        product = manage_products.archive_product(
            products, session, product_id=product_id, at=clock()
        )
        unit_locked = _unit_locked(products, product)
        return ProductOut.of(
            product,
            today,
            vip_type_id,
            unit_locked=unit_locked,
            photo_version=_photo_version(photo_versions, product),
        )


@router.post("/{product_id}/restore")
def restore_product(
    product_id: int,
    products: ProductsDep,
    session: SessionDep,
    today: TodayDep,
    vip_type_id: VipTypeIdDep,
    photo_versions: PhotoVersionsDep,
) -> ProductOut:
    with as_http:
        product = manage_products.restore_product(products, session, product_id=product_id)
        unit_locked = _unit_locked(products, product)
        return ProductOut.of(
            product,
            today,
            vip_type_id,
            unit_locked=unit_locked,
            photo_version=_photo_version(photo_versions, product),
        )


@router.get("/{product_id}/prices")
def price_history(product_id: int, products: ProductsDep) -> list[PriceEntryOut]:
    with as_http:
        product = manage_products.get_product(products, product_id=product_id)
        return [PriceEntryOut.of(e) for e in product.price_history()]


@router.post("/{product_id}/prices", status_code=201)
def record_price_entry(
    product_id: int,
    body: PriceEntryIn,
    products: ProductsDep,
    settings: SettingsDep,
    money_format: MoneyFormatDep,
    vip_prices: VipPricesDep,
    session: SessionDep,
) -> PriceEntryOut:
    with as_http:
        bulk_minimum = None if body.bulk_minimum is None else Quantity.of(body.bulk_minimum)
        entry = manage_prices.record_price_entry(
            products,
            settings,
            money_format,
            session,
            product_id=product_id,
            effective_from=body.effective_from,
            list_price=body.list_price,
            bulk_price=body.bulk_price,
            bulk_minimum=bulk_minimum,
            vip_price=body.vip_price,
            vip_prices=vip_prices,
        )
        return PriceEntryOut.of(entry)


@router.delete("/{product_id}/prices/{entry_id}", status_code=204)
def delete_price_entry(
    product_id: int,
    entry_id: int,
    products: ProductsDep,
    vip_prices: VipPricesDep,
    session: SessionDep,
) -> None:
    with as_http:
        manage_prices.delete_price_entry(
            products, vip_prices, session, product_id=product_id, entry_id=entry_id
        )


@router.get("/{product_id}/current-price")
def current_price(
    product_id: int, products: ProductsDep, today: TodayDep, on: date | None = None
) -> PriceEntryOut:
    """The price entry in force on `on` (today when omitted); 404 when there is none."""
    with as_http:
        day = on or today
        entry = manage_prices.current_price(products, product_id=product_id, on=day)
    if entry is None:
        raise HTTPException(status_code=404, detail=f"no price in force on {day}")
    return PriceEntryOut.of(entry)

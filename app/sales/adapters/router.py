from collections.abc import Callable
from datetime import date
from typing import Annotated, cast

from fastapi import APIRouter, Depends, Request, Response
from sqlalchemy.orm import Session

from app.accounts.adapters.deps import CurrentBusinessId
from app.clock import Clock, get_clock, get_today
from app.db import get_session
from app.http_errors import TranslateErrors
from app.money_route import MoneyJsonRoute
from app.sales.adapters.business_name import SqlBusinessNames
from app.sales.adapters.customer_facts import SqlCustomerFacts
from app.sales.adapters.price_book import SqlPriceBook
from app.sales.adapters.schemas import (
    AssignCustomerIn,
    DeleteSaleOut,
    LineIn,
    OwingIn,
    PaidIn,
    ReturnedQuantityOut,
    SaleDetailOut,
    SaleIn,
    SaleOut,
    StrictDay,
    SuggestionsOut,
)
from app.sales.adapters.sql_sales import SqlSales
from app.sales.adapters.sql_save_keys import SqlSaveKeys
from app.sales.adapters.sql_suggestions import SqlNewSaleSuggestions
from app.sales.adapters.unreconciled import UnreconciledReporter
from app.sales.application import view_sales
from app.sales.application.assign_customer import assign_customer as assign_customer_use_case
from app.sales.application.delete_sale import delete_sale as delete_sale_use_case
from app.sales.application.errors import SaleNotFound, SaveKeyAlreadyUsed
from app.sales.application.ports import (
    BusinessNames,
    LineCosts,
    MoneyFormatReader,
    OwingSales,
    PricingSettingsReader,
    SaleView,
)
from app.sales.application.record_sale import LineInput
from app.sales.application.record_sale import record_sale as record_sale_use_case
from app.sales.application.record_sale_once import record_sale_once as record_sale_once_use_case
from app.sales.application.suggest_for_new_sale import suggest_for_new_sale
from app.sales.application.view_sales import ListedSale
from app.sales.domain.pricing import SaleRuleBroken
from app.sales.domain.sale import (
    CustomerAlreadyAssigned,
    UnknownCustomer,
    UnknownVariety,
)
from app.sales.domain.save_key import (
    NoPayment,
    Owing,
    PaidWith,
    SaleContent,
    SaleContentLine,
    SalePaymentChoice,
    SaveKey,
)
from app.shared.money import TooManyDecimals
from app.shared.payment_method import PaymentMethodId, PaymentMethodUnavailable
from app.shared.quantity import InvalidQuantity, Quantity

router = APIRouter(prefix="/sales", tags=["sales"], route_class=MoneyJsonRoute)


SessionDep = Annotated[Session, Depends(get_session)]
TodayDep = Annotated[date, Depends(get_today)]
ClockDep = Annotated[Clock, Depends(get_clock)]


def get_sales(session: SessionDep, business_id: CurrentBusinessId) -> SqlSales:
    return SqlSales(session, business_id)


def get_price_book(session: SessionDep, business_id: CurrentBusinessId) -> SqlPriceBook:
    return SqlPriceBook(session, business_id)


def get_customer_facts(session: SessionDep, business_id: CurrentBusinessId) -> SqlCustomerFacts:
    return SqlCustomerFacts(session, business_id)


def get_line_costs(
    request: Request, session: SessionDep, business_id: CurrentBusinessId
) -> LineCosts:
    # Sales never imports `app.stock` (CODING_STANDARDS section 1): `app/main.py` hangs
    # the real implementation (`SqlLineCosts`) on `app.state.line_costs` as a factory,
    # the same shape `get_business_opening` uses for `business_opening`.
    factory = cast(Callable[[Session, int], LineCosts], request.app.state.line_costs)
    return factory(session, business_id)


def get_money_format(
    request: Request, session: SessionDep, business_id: CurrentBusinessId
) -> MoneyFormatReader:
    # Sales never imports `app.money_format` (docs/adr/0055): `app/main.py` hangs
    # `SqlMoneyFormat` on `app.state.sales_money_format` as a factory.
    factory = cast(
        Callable[[Session, int], MoneyFormatReader], request.app.state.sales_money_format
    )
    return factory(session, business_id)


def get_suggestions(session: SessionDep, business_id: CurrentBusinessId) -> SqlNewSaleSuggestions:
    return SqlNewSaleSuggestions(session, business_id)


SalesDep = Annotated[SqlSales, Depends(get_sales)]
SuggestionsDep = Annotated[SqlNewSaleSuggestions, Depends(get_suggestions)]
PriceBookDep = Annotated[SqlPriceBook, Depends(get_price_book)]
CustomerFactsDep = Annotated[SqlCustomerFacts, Depends(get_customer_facts)]


def get_owing_sales(
    request: Request, session: SessionDep, business_id: CurrentBusinessId
) -> OwingSales:
    # Sales never imports `app.payments` (CODING_STANDARDS section 1): `app/main.py`
    # hangs the real implementation (`SqlOwingSales`) on `app.state.owing_sales` as a
    # factory, the same shape used for `line_costs`.
    factory = cast(Callable[[Session, int], OwingSales], request.app.state.owing_sales)
    return factory(session, business_id)


def get_pricing_settings(
    request: Request, session: SessionDep, business_id: CurrentBusinessId
) -> PricingSettingsReader:
    # Sales never imports `app.pricing_settings` (docs/adr/0034): `app/main.py` hangs
    # `SqlPricingSettings` on `app.state.pricing_settings` as a factory, the same shape
    # used for `line_costs`.
    factory = cast(
        Callable[[Session, int], PricingSettingsReader], request.app.state.pricing_settings
    )
    return factory(session, business_id)


def get_business_names(session: SessionDep, business_id: CurrentBusinessId) -> BusinessNames:
    return SqlBusinessNames(session, business_id)


def get_unreconciled_reporter(
    request: Request, business_id: CurrentBusinessId
) -> UnreconciledReporter:
    # Reads nothing of `app.state`: the reporter does, and only for a broken sale.
    return UnreconciledReporter(request.scope, business_id)


MoneyFormatDep = Annotated[MoneyFormatReader, Depends(get_money_format)]
LineCostsDep = Annotated[LineCosts, Depends(get_line_costs)]
PricingSettingsDep = Annotated[PricingSettingsReader, Depends(get_pricing_settings)]
OwingSalesDep = Annotated[OwingSales, Depends(get_owing_sales)]
BusinessNamesDep = Annotated[BusinessNames, Depends(get_business_names)]
UnreconciledDep = Annotated[UnreconciledReporter, Depends(get_unreconciled_reporter)]


as_http = TranslateErrors(
    [
        (404, (SaleNotFound, UnknownCustomer, UnknownVariety, PaymentMethodUnavailable)),
        (409, (CustomerAlreadyAssigned, SaveKeyAlreadyUsed)),
        (422, (SaleRuleBroken, InvalidQuantity, TooManyDecimals)),
    ]
)


def _line_input(line: LineIn) -> LineInput:
    return LineInput(
        variety_id=line.product_id,
        quantity=Quantity.of(line.quantity),
        gift=line.gift,
        special_price=line.special_price,
    )


def _payment_choice(payment: PaidIn | OwingIn | None) -> SalePaymentChoice:
    if isinstance(payment, PaidIn):
        return PaidWith(PaymentMethodId(payment.payment_method_id))
    if isinstance(payment, OwingIn):
        return Owing()
    return NoPayment()


def _content_of(body: SaleIn) -> SaleContent:
    """The request as sent, the only place a Save key's content is built: the date stays
    `None` when absent, and nothing is resolved against a clock, a price or a format."""
    return SaleContent(
        date=body.date,
        customer_id=body.customer_id,
        shipping_charged=body.shipping_charged,
        note=body.note,
        lines=tuple(
            SaleContentLine(
                product_id=line.product_id,
                quantity=Quantity.of(line.quantity),
                gift=line.gift,
                special_price=line.special_price,
            )
            for line in body.lines
        ),
        payment=_payment_choice(body.payment),
    )


def _record_keyed(
    body: SaleIn,
    save_key: SaveKey,
    sales: SqlSales,
    price_book: SqlPriceBook,
    customer_facts: SqlCustomerFacts,
    pricing_settings: PricingSettingsReader,
    owing_sales: OwingSales,
    money_format: MoneyFormatReader,
    session: Session,
    today: date,
    clock: Clock,
    business_id: int,
    unreconciled: UnreconciledReporter,
) -> Response:
    # `save_key` is built by the caller before any line is read, so an invalid key is
    # refused first.
    once = record_sale_once_use_case(
        sales,
        price_book,
        customer_facts,
        pricing_settings,
        money_format,
        session,
        sale_date=body.date or today,
        today=today,
        customer_id=body.customer_id,
        shipping_charged=body.shipping_charged,
        note=body.note,
        lines=[_line_input(line) for line in body.lines],
        method=(
            PaymentMethodId(body.payment.payment_method_id)
            if isinstance(body.payment, PaidIn)
            else None
        ),
        left_owing=isinstance(body.payment, OwingIn),
        recorded_at=clock(),
        content=_content_of(body),
        save_key=save_key,
        save_keys=SqlSaveKeys(session, business_id),
        render_answer=lambda stored: _sale_out(
            sales, owing_sales, pricing_settings, stored.id, unreconciled
        ).model_dump_json(),
    )
    # The same raw string for the first success and for every replay.
    return Response(once.answer, status_code=201, media_type="application/json")


@router.post("", status_code=201, response_model=SaleOut)
def record_sale(
    body: SaleIn,
    sales: SalesDep,
    price_book: PriceBookDep,
    customer_facts: CustomerFactsDep,
    pricing_settings: PricingSettingsDep,
    owing_sales: OwingSalesDep,
    money_format: MoneyFormatDep,
    session: SessionDep,
    today: TodayDep,
    clock: ClockDep,
    business_id: CurrentBusinessId,
    unreconciled: UnreconciledDep,
) -> SaleOut | Response:
    with as_http:
        if body.save_key is not None:
            return _record_keyed(
                body,
                SaveKey(body.save_key),
                sales,
                price_book,
                customer_facts,
                pricing_settings,
                owing_sales,
                money_format,
                session,
                today,
                clock,
                business_id,
                unreconciled,
            )
        method = (
            PaymentMethodId(body.payment.payment_method_id)
            if isinstance(body.payment, PaidIn)
            else None
        )
        sale = record_sale_use_case(
            sales,
            price_book,
            customer_facts,
            pricing_settings,
            money_format,
            session,
            sale_date=body.date or today,
            today=today,
            customer_id=body.customer_id,
            shipping_charged=body.shipping_charged,
            note=body.note,
            lines=[_line_input(line) for line in body.lines],
            method=method,
            left_owing=isinstance(body.payment, OwingIn),
            recorded_at=clock(),
        )
        return _sale_out(sales, owing_sales, pricing_settings, sale.id, unreconciled)


@router.get("")
def list_sales(
    sales: SalesDep,
    owing_sales: OwingSalesDep,
    pricing_settings: PricingSettingsDep,
    unreconciled: UnreconciledDep,
    date_from: date | None = None,
    date_to: date | None = None,
) -> list[SaleOut]:
    listed = view_sales.list_sales(sales, owing_sales, pricing_settings, date_from, date_to)
    unreconciled.report([item.view.number for item in listed if item.payment is None])
    return [_out(item) for item in listed]


@router.get("/suggestions")
def new_sale_suggestions(on: StrictDay, suggestions: SuggestionsDep) -> SuggestionsOut:
    # Declared before `/{sale_id}`, or "suggestions" would be read as a sale id. There is
    # no limit parameter: the cap is the use case's alone.
    return SuggestionsOut.of(suggest_for_new_sale(suggestions, on))


@router.get("/{sale_id}")
def get_sale(
    sale_id: int,
    sales: SalesDep,
    line_costs: LineCostsDep,
    owing_sales: OwingSalesDep,
    business_names: BusinessNamesDep,
    unreconciled: UnreconciledDep,
) -> SaleDetailOut:
    with as_http:
        detail = view_sales.get_sale_detail(sales, line_costs, owing_sales, business_names, sale_id)
        unreconciled.report([detail.view.number] if detail.payment is None else [])
        return SaleDetailOut.of(detail)


@router.put("/{sale_id}/customer")
def assign_customer(
    sale_id: int,
    body: AssignCustomerIn,
    sales: SalesDep,
    customer_facts: CustomerFactsDep,
    owing_sales: OwingSalesDep,
    pricing_settings: PricingSettingsDep,
    session: SessionDep,
    unreconciled: UnreconciledDep,
) -> SaleOut:
    with as_http:
        sale = assign_customer_use_case(sales, customer_facts, session, sale_id, body.customer_id)
        return _sale_out(sales, owing_sales, pricing_settings, sale.id, unreconciled)


def _view_of(sales: SqlSales, sale_id: int | None) -> SaleView:
    assert sale_id is not None, "only a stored sale is read back"
    view = sales.get_view(sale_id)
    assert view is not None, "the sale just written or updated still exists"
    return view


def _out(listed: ListedSale) -> SaleOut:
    return SaleOut.of(listed.view, listed.still_owing, listed.payment, listed.customer_type_name)


def _sale_out(
    sales: SqlSales,
    owing_sales: OwingSales,
    pricing_settings: PricingSettingsReader,
    sale_id: int | None,
    unreconciled: UnreconciledReporter,
) -> SaleOut:
    view = _view_of(sales, sale_id)
    listed = view_sales.read_sale(view, owing_sales, pricing_settings)
    unreconciled.report([view.number] if listed.payment is None else [])
    return _out(listed)


@router.delete("/{sale_id}", status_code=200)
def delete_sale(sale_id: int, sales: SalesDep, session: SessionDep) -> DeleteSaleOut:
    with as_http:
        returned = delete_sale_use_case(sales, session, sale_id)
        return DeleteSaleOut(
            returned=[
                ReturnedQuantityOut(product_id=r.variety_id, quantity=r.quantity.as_decimal())
                for r in returned
            ]
        )

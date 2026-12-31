"""The app factory. `scripts/serve.sh` runs it with `uvicorn --factory`, so importing
this module reads nothing from the environment; tests build the app with their own
settings, engine and clock."""

import asyncio
import contextlib
from collections.abc import AsyncIterator, Callable, Sequence
from contextlib import asynccontextmanager
from datetime import date
from functools import partial
from pathlib import Path
from typing import Protocol, cast

from fastapi import Depends, FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse, PlainTextResponse
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session

from app.accounts.adapters.deps import require_session
from app.accounts.adapters.language_router import router as language_router
from app.accounts.adapters.onboarding_facts import SqlUserFacts
from app.accounts.adapters.router import public_router as accounts_public_router
from app.accounts.adapters.router import router as accounts_router
from app.accounts.domain.password import PasswordHasher
from app.accounts.domain.session_token import SessionSigner
from app.browser_protection import ProtectedFastAPI
from app.catalog.adapters.babel_defaults import BabelHeaderFooterDefaults
from app.catalog.adapters.babel_words import BabelCatalogWords
from app.catalog.adapters.leaving import SqlCatalogLeaving
from app.catalog.adapters.onboarding_facts import SqlCatalogFacts
from app.catalog.adapters.opening import CatalogHeaderFooterOpening
from app.catalog.adapters.router import product_text_router
from app.catalog.adapters.router import router as catalog_router
from app.catalog.adapters.sql_catalog_language import SqlCatalogLanguage
from app.clock import Clock, system_clock
from app.customer_types.adapters.router import build_router as build_customer_types_router
from app.customers.adapters.customers_in_type import SqlCustomersInType
from app.customers.adapters.phone_countries_router import router as phone_countries_router
from app.customers.adapters.router import router as customers_router
from app.customers.application.ports import LastSales
from app.db import make_engine
from app.error_records.adapters.api_failures import MARKER_HEADERS, record_failure, route_templates
from app.error_records.adapters.file_store import FileErrorRecords
from app.error_records.adapters.front_reports_router import router as front_reports_router
from app.error_records.adapters.place_table_files import PlaceTableFiles
from app.error_records.adapters.uvicorn_log import filter_server_log
from app.error_records.application.front_reports import (
    FrontReports,
    NoPlaceTables,
    PlaceTables,
)
from app.error_records.application.recorder import ErrorRecorder, ErrorRecords, NoErrorRecords
from app.expenses.adapters.babel_defaults import BabelCategoryDefaults
from app.expenses.adapters.default_categories import ExpenseCategoriesOpening
from app.expenses.adapters.expenses_ledger import SqlExpensesLedger
from app.expenses.adapters.method_usage import ExpensesUsingAMethod
from app.expenses.adapters.router import router as expenses_router
from app.http_errors import Refused
from app.migrations.runner import upgrade_to_head
from app.money_context import bind_money_decimals
from app.money_format.adapters.opening import MoneyFormatOpening
from app.money_format.adapters.reader import SqlMoneyFormat
from app.money_format.adapters.router import router as money_format_router
from app.onboarding.adapters.first_run_router import router as first_run_router
from app.onboarding.adapters.opening import OnboardingOpening
from app.onboarding.adapters.router import router as onboarding_router
from app.onboarding.application.ports import UnexpectedFailures as OnboardingUnexpectedFailures
from app.payment_methods.adapters.any_usage import AnyUsage
from app.payment_methods.adapters.babel_defaults import BabelMethodDefaults
from app.payment_methods.adapters.opening import PaymentMethodsOpening
from app.payment_methods.adapters.results_methods import SqlResultsPaymentMethods
from app.payment_methods.adapters.router import router as payment_methods_router
from app.payment_methods.application.ports import PaymentMethodUsage
from app.payments.adapters.method_usage import PaymentsUsingAMethod
from app.payments.adapters.payments_ledger import SqlPaymentsLedger
from app.payments.adapters.results_ports import SqlDebtSummary
from app.payments.adapters.router import customers_router as payments_customers_router
from app.payments.adapters.router import router as payments_router
from app.payments.adapters.settlements import SqlBalances, SqlOwingSales
from app.pinned_catalog.adapters.onboarding_facts import SqlBotFacts
from app.pinned_catalog.adapters.router import router as pinned_catalog_router
from app.pinned_catalog.adapters.telegram_holder import PinnedCatalogTelegram, TelegramBackend
from app.pinned_catalog.adapters.telegram_http import HttpTelegram
from app.pinned_catalog.adapters.ticker import run_ticker
from app.pinned_catalog.adapters.token_cipher import TokenCipher
from app.pinned_catalog.adapters.upkeep_trigger import schedule_upkeep
from app.pinned_catalog.application.channel_telegram import ChannelTelegram
from app.pinned_catalog.application.ports import UnexpectedFailures
from app.pinned_catalog.application.push import BusinessLocks
from app.pricing_settings.adapters.opening import PricingSettingsOpening
from app.pricing_settings.adapters.router import router as pricing_settings_router
from app.pricing_settings.adapters.sql_pricing_settings import SqlPricingSettings
from app.product_photo.adapters.leaving import SqlProductPhotoLeaving
from app.product_photo.adapters.photo_versions import SqlPhotoVersions
from app.product_photo.adapters.router import router as product_photo_router
from app.products.adapters.onboarding_facts import SqlProductFacts
from app.products.adapters.results_units import SqlResultsProductUnits
from app.products.adapters.router import router as products_router
from app.products.application.ports import (
    LatestCostedPurchase,
    PhotoVersions,
    ProductThresholds,
)
from app.results.adapters.router import router as results_router
from app.sales.adapters.last_sales import SqlLastSales
from app.sales.adapters.router import router as sales_router
from app.sales.adapters.sales_ledger import SqlSalesLedger
from app.sales.application.ports import UnexpectedStates
from app.search.adapters.router import router as search_router
from app.settings import Settings
from app.shared.copy import CopyCatalog
from app.shared.language import BusinessLanguage
from app.shared.money import MoneyNotRepresentable, TooManyDecimals
from app.static_spa import FrontNavigation, MissingBuiltFront, ShellPage, SpaStatic, api_segments
from app.stock.adapters.babel_defaults import BabelReasonDefaults
from app.stock.adapters.latest_costed_purchase import SqlLatestCostedPurchase
from app.stock.adapters.leaving import SqlStockLeaving
from app.stock.adapters.line_costs import SqlLineCosts
from app.stock.adapters.onboarding_facts import SqlStockFacts
from app.stock.adapters.product_thresholds import SqlProductThresholds
from app.stock.adapters.purchases import SqlPurchases
from app.stock.adapters.reasons_opening import WithdrawalReasonsOpening
from app.stock.adapters.results_reasons import SqlResultsWithdrawalReasons
from app.stock.adapters.router import reasons_router as stock_reasons_router
from app.stock.adapters.router import router as stock_router
from app.stock.adapters.stock_figures import SqlStockFigures


class _Opening(Protocol):
    def opened(self, business_id: int, language: BusinessLanguage) -> None: ...


class _BoundComposite:
    def __init__(self, openings: Sequence[_Opening]) -> None:
        self._openings = openings

    def opened(self, business_id: int, language: BusinessLanguage) -> None:
        for opening in self._openings:
            opening.opened(business_id, language)


class _Leaving(Protocol):
    def leaving(self, variety_id: int) -> None: ...


class _BoundLeaving:
    def __init__(self, parts: Sequence[_Leaving]) -> None:
        self._parts = parts

    def leaving(self, variety_id: int) -> None:
        for part in self._parts:
            part.leaving(variety_id)


class CompositeLeaving:
    """Combines the capabilities that keep something of their own about a variety, so
    deleting one removes it all (docs/adr/0006): each factory is `(Session, business_id)`,
    the shape of the other factories on `app.state`."""

    def __init__(self, *factories: Callable[[Session, int], _Leaving]) -> None:
        self._factories = factories

    def __call__(self, session: Session, business_id: int) -> _BoundLeaving:
        return _BoundLeaving([factory(session, business_id) for factory in self._factories])


class CompositeOpening:
    """Combines several capabilities' own opening factories into the one
    `app.state.business_opening` (docs/adr/0006): each is shaped like a lone factory
    already was (`Callable[[Session], _Opening]`); this composes any number of them,
    called once per request with that request's `Session`, so a new capability that
    seeds something at opening joins the tuple below, not a new keyword on
    `accept_invitation`."""

    def __init__(self, *factories: Callable[[Session], _Opening]) -> None:
        self._factories = factories

    def __call__(self, session: Session) -> _BoundComposite:
        return _BoundComposite([factory(session) for factory in self._factories])


def _catalog_facts(session: Session, business_id: int, today: date) -> SqlCatalogFacts:
    return SqlCatalogFacts(session, business_id, today, SqlPricingSettings(session, business_id))


def _payment_method_usage(session: Session, business_id: int) -> PaymentMethodUsage:
    return AnyUsage(
        (PaymentsUsingAMethod(session, business_id), ExpensesUsingAMethod(session, business_id))
    )


async def _without_request_data(request: Request, exc: Exception) -> JSONResponse:
    # The default 422 body echoes each error's `input` (and sometimes `ctx`, `url`),
    # which for a customer can be a phone number or a name (ADR-0005). This answers
    # with only `loc`, `type` and `msg`.
    assert isinstance(exc, RequestValidationError)
    detail = [
        {"loc": list(error["loc"]), "type": error["type"], "msg": error["msg"]}
        for error in exc.errors()
    ]
    return JSONResponse(status_code=422, content={"detail": detail, "code": "RequestInvalid"})


async def _refused(request: Request, exc: Exception) -> JSONResponse:
    # Every `Refused` already carries the broken rule's `code` (docs/adr/0008); the
    # front maps it, never `detail`.
    assert isinstance(exc, Refused)
    content = {"detail": exc.detail, "code": exc.code, **exc.fields}
    return JSONResponse(status_code=exc.status_code, content=content)


_METHODS_WITH_AMOUNT = frozenset({"POST", "PUT", "PATCH"})


def answer_api_failure(request: Request, exc: Exception) -> PlainTextResponse:
    # A failure nobody decided on: today's answer plus the marker. A plain `def`, so the
    # record is written off the event loop; Starlette re-raises `exc` afterwards.
    record_failure(request.scope, exc)
    return PlainTextResponse("Internal Server Error", status_code=500, headers=MARKER_HEADERS)


def _stored_amount_not_whole(request: Request, exc: Exception) -> JSONResponse:
    assert isinstance(exc, MoneyNotRepresentable)
    if request.method in _METHODS_WITH_AMOUNT:
        # A write carrying a body whose amount is finer than the business's decimals reaches
        # here when a use case converts it with `Money.in_decimals`: the request's amount is
        # being refused, never a failure of ours: 422 with the code the front already maps,
        # and nothing is rounded. A DELETE carries no amount, so a stored amount finer than
        # the decimals there stays the integrity failure below.
        return JSONResponse(
            status_code=422,
            content={
                "detail": str(TooManyDecimals()),
                "code": TooManyDecimals.code,
            },
        )
    # A stored amount finer than the business's decimals is an integrity failure, never a
    # refusal of the request: 500, with the exception's own fixed literal and no amount.
    record_failure(request.scope, exc)
    return JSONResponse(
        status_code=500,
        content={"detail": str(exc), "code": MoneyNotRepresentable.code},
        headers=MARKER_HEADERS,
    )


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    # Starlette's `State` is untyped; `create_app` always assigns an `Engine`.
    upgrade_to_head(cast(Engine, app.state.engine))
    # Never raises: an app whose Error records store cannot start still boots.
    cast(ErrorRecorder, app.state.error_recorder).start()
    # The day-change ticker (ADR-0014): started only when asked, so the test app
    # (`upkeep_ticker=False`) never races a background sync against its own
    # assertions. Exposed on `app.state` so a test can prove it stops on shutdown.
    ticker_task: asyncio.Task[None] | None = None
    if cast(bool, app.state.pinned_catalog_upkeep_ticker):
        ticker_task = asyncio.create_task(run_ticker(app.state))
    app.state.pinned_catalog_ticker_task = ticker_task
    try:
        yield
    finally:
        if ticker_task is not None:
            ticker_task.cancel()
            with contextlib.suppress(asyncio.CancelledError):
                await ticker_task


def _place_tables(directory: Path | None) -> PlaceTables:
    return NoPlaceTables() if directory is None else PlaceTableFiles(directory)


def create_app(
    settings: Settings | None = None,
    engine: Engine | None = None,
    clock: Clock = system_clock,
    hasher: PasswordHasher | None = None,
    telegram: TelegramBackend | None = None,
    upkeep_ticker: bool = True,
    opening_money_scale: int = 2,
) -> FastAPI:
    settings = settings or Settings.from_env()
    # All three or none: with `None`, FastAPI adds no route for that address, so it
    # answers like any unknown one.
    docs_url, redoc_url, openapi_url = (
        ("/docs", "/redoc", "/openapi.json") if settings.api_docs else (None, None, None)
    )
    app = ProtectedFastAPI(
        send_hsts=settings.public_url_is_https,
        title="apostrophe",
        lifespan=lifespan,
        docs_url=docs_url,
        redoc_url=redoc_url,
        openapi_url=openapi_url,
    )
    app.state.engine = engine or make_engine(
        settings.database_url, auth_token=settings.database_auth_token
    )
    app.state.clock = clock
    app.state.signer = SessionSigner(settings.secret_key)
    app.state.hasher = hasher or PasswordHasher()
    app.state.public_url = settings.public_url
    app.state.settings = settings
    # Neither store touches a file here; `lifespan` starts the recorder.
    error_records: ErrorRecords = (
        NoErrorRecords()
        if settings.error_records_dir is None
        else FileErrorRecords(settings.error_records_dir, clock)
    )
    error_recorder = ErrorRecorder(error_records, settings.release, clock)
    app.state.error_recorder = error_recorder
    # One per app: it holds the limit of what the front may make this installation keep.
    app.state.front_reports = FrontReports(
        error_recorder, clock, _place_tables(settings.place_tables_dir)
    )
    # The pinned catalog records through its own `UnexpectedFailures` port (ADR-0006).
    pinned_catalog_failures: UnexpectedFailures = error_recorder
    app.state.pinned_catalog_failures = pinned_catalog_failures
    onboarding_failures: OnboardingUnexpectedFailures = error_recorder
    app.state.onboarding_failures = onboarding_failures
    sales_unexpected_states: UnexpectedStates = error_recorder
    app.state.sales_unexpected_states = sales_unexpected_states
    # `telegram=None` means the real adapter; every test but `telegram_http`'s own
    # injects a fake through this same keyword (the plan's invariant). The ticker
    # itself and the trigger dependency are the `upkeep` subtask's: this flag is only
    # stored here for it to read.
    api = telegram or HttpTelegram()
    app.state.pinned_catalog_telegram = PinnedCatalogTelegram(
        api=api, channel=ChannelTelegram(api), updates=api
    )
    app.state.pinned_catalog_locks = BusinessLocks()
    app.state.pinned_catalog_cipher = TokenCipher(settings.secret_key)
    app.state.pinned_catalog_upkeep_ticker = upkeep_ticker
    app.add_exception_handler(RequestValidationError, _without_request_data)
    app.add_exception_handler(Refused, _refused)
    app.add_exception_handler(MoneyNotRepresentable, _stored_amount_not_whole)
    app.add_exception_handler(Exception, answer_api_failure)
    # A factory, not an instance: `get_business_opening` builds it over the request's
    # own `Session`. `CompositeOpening` composes every capability that seeds something
    # at opening, so a new one joins here, not as a second keyword argument on
    # `accept_invitation` (docs/adr/0006).
    copy_catalog = CopyCatalog(settings.locales_dir)
    category_defaults = BabelCategoryDefaults(copy_catalog)
    header_footer_defaults = BabelHeaderFooterDefaults(copy_catalog)
    reason_defaults = BabelReasonDefaults(copy_catalog)
    method_defaults = BabelMethodDefaults(copy_catalog)
    app.state.business_opening = CompositeOpening(
        partial(ExpenseCategoriesOpening, defaults=category_defaults),
        partial(WithdrawalReasonsOpening, defaults=reason_defaults),
        partial(PaymentMethodsOpening, defaults=method_defaults),
        partial(CatalogHeaderFooterOpening, defaults=header_footer_defaults),
        PricingSettingsOpening,
        partial(MoneyFormatOpening, scale=opening_money_scale),
        partial(OnboardingOpening, clock=clock),
    )
    # A factory, not an instance (the same shape as `business_opening` above): sales
    # reaches line cost only through its own `LineCosts` port, never `app.stock`
    # directly (CODING_STANDARDS section 1). A dependency under `app/sales/adapters/`
    # builds it over the request's own `Session` and business, the way
    # `get_business_opening` already does for `business_opening` — not added here, so
    # this line is the one seam the sales-costs subtask reaches it through.
    app.state.line_costs = SqlLineCosts
    # Which payment methods any Payment or Expense points at, read through the payment
    # methods hexagon's own `PaymentMethodUsage` port, never `app.payments` or
    # `app.expenses` (the ADR 20261124 on when a payment method is in use): each of
    # those adapters answers from its own table, and `AnyUsage` joins them.
    app.state.payment_method_usage = _payment_method_usage
    # The same shape again: sales reads the switches only through its own
    # `PricingSettingsReader` port, never `app.pricing_settings` (docs/adr/0034).
    app.state.pricing_settings = SqlPricingSettings
    # The catalog reads the pricing switches only through its own `CatalogPricingSettings`
    # port (ADR-0006); the same `(Session, business_id)` factory shape. The router and the
    # pinned catalog's snapshot both build it from here.
    app.state.catalog_pricing_settings = SqlPricingSettings
    # The catalog's money style comes from the Business through its own `CatalogMoneyFormat`
    # port, the same factory shape; the catalog never imports `app.money_format`.
    app.state.catalog_money_format = SqlMoneyFormat
    # The catalog's fixed lines, built once over the copy module (docs/adr/0050).
    app.state.catalog_words = BabelCatalogWords(copy_catalog)
    # What the catalog text is written in: `SqlCatalogLanguage` reads the stored Catalog
    # language, per call, never the app language; the forced one, read once here, replaces
    # only its English.
    app.state.catalog_language = partial(SqlCatalogLanguage, forced=settings.forced_language)
    # Deleting a variety removes what stock, the catalog and the Product photo keep of it
    # (docs/adr/0006).
    app.state.variety_leaving = CompositeLeaving(
        SqlStockLeaving, SqlCatalogLeaving, SqlProductPhotoLeaving
    )
    # Two more factories of the same shape: customers reaches a balance, and sales a
    # "still owing" mark, only through `Balances`/`OwingSales`, never `app.payments`
    # directly (the plan's invariant). `app/customers/adapters/router.py` and
    # `app/sales/adapters/router.py` build these over the request's own `Session` and
    # business, the way `get_line_costs` already does for `line_costs`.
    app.state.balances = SqlBalances
    # Customers reaches the date of a Customer's last Sale only through its own port.
    customers_last_sales: Callable[[Session, int], LastSales] = SqlLastSales
    app.state.customers_last_sales = customers_last_sales
    # The same factory shape, once per reader: each hexagon declares its own
    # `current() -> PricingSettings` port and none imports `app.pricing_settings`
    # (docs/adr/0006, docs/adr/0034).
    app.state.varieties_pricing_settings = SqlPricingSettings
    # A variety's cost comes from stock's Purchases through the products port, so nothing
    # under `app/products/` imports `app.stock` for it (docs/adr/0006).
    latest_costed_purchase: Callable[[Session, int], LatestCostedPurchase] = SqlLatestCostedPurchase
    app.state.products_latest_costed_purchase = latest_costed_purchase
    # A Unit change checks the Low-stock threshold through the products port too.
    product_thresholds: Callable[[Session, int], ProductThresholds] = SqlProductThresholds
    app.state.products_thresholds = product_thresholds
    # So is the version of a Product's photo, which every Product answer carries.
    photo_versions: Callable[[Session, int], PhotoVersions] = SqlPhotoVersions
    app.state.products_photo_versions = photo_versions
    app.state.customers_pricing_settings = SqlPricingSettings
    app.state.owing_sales = SqlOwingSales
    # How money is shown, read through each hexagon's own `MoneyFormatReader` port (docs/adr/0055).
    app.state.accounts_money_format = SqlMoneyFormat
    app.state.sales_money_format = SqlMoneyFormat
    app.state.products_money_format = SqlMoneyFormat
    app.state.payments_money_format = SqlMoneyFormat
    # Payments shows a debtor's Customer type only while the switch is on, read through
    # its own `PricingSettingsReader` port, never `app.pricing_settings`.
    app.state.payments_pricing_settings = SqlPricingSettings
    app.state.expenses_money_format = SqlMoneyFormat
    app.state.stock_money_format = SqlMoneyFormat
    # Another factory of the same shape: results reaches stock's rows and draws only
    # through its own `StockFigures` port, never `app.stock` directly (ADR-0006). The
    # panel route builds this over the request's own `Session` and business, the way
    # `get_line_costs` already does for `line_costs`.
    app.state.stock_figures = SqlStockFigures
    # One more of results' own ports (plan: subtask "PaymentsReceived and DebtSummary in
    # payments"; ADR-0013 amendment GH-70 deleted `PaymentsReceived` — Caja now comes
    # from `period_figures`, fed by the ledgers below), the same `(Session,
    # business_id)` factory shape as `line_costs` and `balances` above.
    app.state.debt_summary = SqlDebtSummary
    # Five more factories of the same shape: results reaches every ledger only
    # through its own ports (`StockFigures`, `SalesLedger`, `PaymentsLedger`,
    # `ExpensesLedger`, `Purchases`), never `app.stock`, `app.sales`, `app.payments`
    # or `app.expenses` adapters directly. `app/results/adapters/router.py` builds
    # each over the request's own `Session` and business, the way `get_line_costs`
    # already does for `line_costs`. `GET /panel` and `GET /analysis` share every one
    # of these (ADR-0013 amendment GH-70): both read `period_figures`'s one
    # computation, never a second sum of their own.
    app.state.results_withdrawal_reasons = SqlResultsWithdrawalReasons
    app.state.results_payment_methods = SqlResultsPaymentMethods
    # Results reads the Unit of each drawn Product only through its own `ProductUnits`
    # port, never `app.products`: the same `(Session, business_id)` factory shape, one
    # query per request (`units_for`), built over the request's own business.
    app.state.results_product_units = SqlResultsProductUnits
    app.state.sales_ledger = SqlSalesLedger
    app.state.payments_ledger = SqlPaymentsLedger
    app.state.expenses_ledger = SqlExpensesLedger
    app.state.purchases_ledger = SqlPurchases
    # The Onboarding reads each owner's facts only through its own ports (ADR-0006,
    # ADR-0036), the same `(Session, business_id)` factory shape as above; the varieties
    # one also takes today, since "priced today" is a fact of the day.
    app.state.onboarding_variety_facts = SqlProductFacts
    app.state.onboarding_stock_facts = SqlStockFacts
    app.state.onboarding_bot_facts = SqlBotFacts
    app.state.onboarding_user_facts = SqlUserFacts
    # `GET /first-run` asks the catalog whether anything qualifies through the Onboarding's
    # own `CatalogFacts` port (ADR-0006, ADR-0046). It also takes today, and the catalog
    # reads the pricing switches through its own port, so the factory hands it that one.
    app.state.onboarding_catalog_facts = _catalog_facts

    @app.get("/health", tags=["health"])
    def health() -> dict[str, str]:
        return {"status": "ok"}

    app.include_router(accounts_public_router)
    # Every other router goes behind the session gate (docs/adr/0002); each endpoint
    # then takes its business from the session (docs/adr/0004).
    gated = [Depends(require_session)]
    # Exactly these four (ADR-0014): a write here may change what the pinned catalog
    # says, so it also schedules upkeep's own post-commit, off-session sync.
    upkeep_gated = [*gated, Depends(schedule_upkeep)]
    # The routes that answer amounts also bind the business's decimals for the response.
    money_gated = [*gated, Depends(bind_money_decimals)]
    money_upkeep_gated = [*upkeep_gated, Depends(bind_money_decimals)]
    app.include_router(accounts_router, dependencies=gated)
    # Not `upkeep_gated`, on purpose: the request wires `Depends(schedule_upkeep)` here, but
    # then `en -> en` would still sync. Only a changed language can owe the pin an edit, so
    # the router schedules upkeep itself when it did (ADR-0014, as pricing settings does).
    # The app language never alters the catalog text: that call retries a pin edit that failed.
    app.include_router(language_router, dependencies=gated)
    app.include_router(products_router, dependencies=money_upkeep_gated)
    app.include_router(customers_router, dependencies=money_gated)
    app.include_router(phone_countries_router, dependencies=gated)
    # It answers `MoneyOut`; no upkeep, because reading writes nothing.
    app.include_router(search_router, dependencies=money_gated)
    # `customer_types` never imports `customers`: the count of customers in a type
    # reaches its router from here (the `CustomersInType` port).
    app.include_router(
        build_customer_types_router(customers_in_type=SqlCustomersInType), dependencies=gated
    )
    app.include_router(expenses_router, dependencies=money_gated)
    app.include_router(sales_router, dependencies=money_upkeep_gated)
    app.include_router(stock_router, dependencies=money_upkeep_gated)
    app.include_router(stock_reasons_router, dependencies=gated)
    app.include_router(catalog_router, dependencies=upkeep_gated)
    # Not `upkeep_gated`: a read never touches the pin.
    app.include_router(product_text_router, dependencies=gated)
    app.include_router(payment_methods_router, dependencies=gated)
    app.include_router(payments_router, dependencies=money_gated)
    app.include_router(payments_customers_router, dependencies=money_gated)
    app.include_router(pinned_catalog_router, dependencies=gated)
    app.include_router(results_router, dependencies=money_gated)
    app.include_router(onboarding_router, dependencies=gated)
    app.include_router(first_run_router, dependencies=gated)
    # Not `upkeep_gated`: only a PUT that changed a switch may touch the pin, and its
    # router decides that itself (ADR-0014).
    app.include_router(pricing_settings_router, dependencies=gated)
    # Not `upkeep_gated` either: only a save that changed the symbol or the decimals may
    # touch the pin, and its router decides (ADR-0014).
    app.include_router(money_format_router, dependencies=gated)
    app.include_router(front_reports_router, dependencies=gated)
    # Not `upkeep_gated`: a photo is no part of what the pinned catalog says. Not
    # `money_gated`: no amount is answered.
    app.include_router(product_photo_router, dependencies=gated)
    # After the last router: a failure's Error record names its route from this map.
    app.state.route_templates = route_templates(app.routes)
    filter_server_log()

    if settings.web_dist is not None:
        if not (settings.web_dist / "index.html").is_file():
            raise MissingBuiltFront(settings.web_dist)
        # Last: a `Mount` is only ever reached once no API route has matched, and it
        # adds no entry to `app.openapi()["paths"]`.
        # The documentation addresses are reserved only as far as this app serves them.
        documentation = (app.docs_url, app.redoc_url, app.openapi_url)
        segments = api_segments(
            [*app.openapi()["paths"], *(url for url in documentation if url is not None)]
        )
        shell = ShellPage(
            settings.web_dist / "index.html",
            settings.forced_language,
            settings.selectable_languages,
        )
        spa = SpaStatic(settings.web_dist, segments, shell)
        app.mount("/", spa)
        # Outside routing, so `/expenses` reaches the front before the API's router claims
        # it (docs/adr/0024); the same `spa`, so the shell has one author of its headers.
        app.add_middleware(FrontNavigation, spa=spa)
    return app

"""`SalesImport` over a real database (the plan's invariant: a sale is priced with
vip = (row type is "Amigo"), never from the customer's stored VIP flag; every quote,
in the plan or the write, comes from `Variety.current_price` through sales' `_quote`).

A business comes from the `client` fixture over HTTP (CODING_STANDARDS section 5);
only `SalesImport` and `VarietiesImport`, the seams under test, are built and called
directly.
"""

from datetime import UTC, date, datetime

from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session

from app.accounts.adapters.tables import UserRow
from app.customer_types.adapters.sql_customer_type_prices import SqlCustomerTypePrices
from app.customer_types.adapters.tables import CustomerTypeRow
from app.money_format.adapters.reader import SqlMoneyFormat
from app.products.adapters.import_port import ProductsImport
from app.products.adapters.tables import PriceEntryRow
from app.sales.adapters.import_port import SalesImport
from app.sales.adapters.price_book import PlannedPriceBook
from app.sales.adapters.sql_sales import SqlSales
from app.sales.domain.pricing import CustomerTypeFact, price_line
from app.shared.pricing_settings import PricingSettings
from app.shared.quantity import Quantity
from app.spreadsheet_import.application.no_commit import NoCommit
from app.spreadsheet_import.application.ports import Refusal, SaleCheck, SaleCheckInput
from app.spreadsheet_import.domain.plan import OnTheSpotMethod
from app.spreadsheet_import.domain.rows import PriceHistoryRow, SheetRef
from tests.pricing_switches import set_switches
from tests.vip_type import put_in_type

BOTH_ON = PricingSettings(is_bulk_pricing=True, is_vip_customers=True)
TODAY = date(2026, 6, 15)
ONE_GRAM = Quantity.of(1)


def _business_id(engine: Engine, email: str) -> int:
    with Session(engine) as session:
        row = session.scalar(select(UserRow).where(UserRow.email == email))
        assert row is not None
        return row.business_id


def _customer_id(client: TestClient, phone: str = "11 2345-6789") -> int:
    body: dict[str, int] = client.post(
        "/customers", json={"name": "Fran Araujo", "phone": phone, "phone_country": "AR"}
    ).json()
    return body["id"]


def _price_row(
    *,
    effective: date,
    list_price: int,
    bulk_price: int | None = None,
    bulk_minimum: Quantity | None = None,
    variety: str = "Blue Dream",
) -> PriceHistoryRow:
    return PriceHistoryRow(
        ref=SheetRef(sheet="Ajustes", row=37),
        variety=variety,
        effective=effective,
        list_price=list_price,
        bulk_price=bulk_price,
        bulk_minimum=bulk_minimum,
    )


def _sale_input(
    *,
    variety_key: str = "blue dream",
    quantity: Quantity = ONE_GRAM,
    has_customer: bool = False,
    vip: bool = False,
    gift: bool = False,
    special_total: int | None = None,
    shipping: int = 0,
    method: OnTheSpotMethod | None = "cash",
    left_owing: bool = False,
    sale_date: date = TODAY,
) -> SaleCheckInput:
    return SaleCheckInput(
        variety_key=variety_key,
        quantity=quantity,
        has_customer=has_customer,
        vip=vip,
        gift=gift,
        special_total=special_total,
        shipping=shipping,
        method=method,
        left_owing=left_owing,
        sale_date=sale_date,
        note=None,
    )


def test_has_records_is_false_for_a_fresh_business_true_after_write(
    client: TestClient, engine: Engine
) -> None:
    business_id = _business_id(engine, "uno@example.com")
    with Session(engine) as session:
        sales_import = SalesImport(session, business_id)
        assert sales_import.has_records() is False

        varieties_import = ProductsImport(
            session, business_id, SqlMoneyFormat(session, business_id)
        )
        variety_id = varieties_import.write_variety("Blue Dream", NoCommit())
        varieties_import.write_price_entry(
            variety_id,
            _price_row(effective=date(2026, 1, 1), list_price=1_000),
            NoCommit(),
        )
        sale = _sale_input()
        sales_import.write_sale(
            variety_id,
            None,
            sale,
            datetime(2026, 6, 15, 12, tzinfo=UTC),
            TODAY,
            NoCommit(),
            BOTH_ON,
        )
        session.commit()

        assert sales_import.has_records() is True


def test_check_sales_refuses_a_row_with_no_price_that_day(
    client: TestClient, engine: Engine
) -> None:
    business_id = _business_id(engine, "uno@example.com")
    with Session(engine) as session:
        sales_import = SalesImport(session, business_id)
        results = sales_import.check_sales(
            price_history=[],
            variety_keys={},
            sales=[_sale_input()],
            today=TODAY,
            settings=BOTH_ON,
        )

    assert len(results) == 1
    assert isinstance(results[0], SaleCheck)
    assert results[0].total is None
    assert isinstance(results[0].refusal, Refusal)
    assert results[0].refusal.code == "sale.no_price_that_day"


def test_check_sales_refuses_a_gift_with_a_special_total(
    client: TestClient, engine: Engine
) -> None:
    business_id = _business_id(engine, "uno@example.com")
    history = [_price_row(effective=date(2026, 1, 1), list_price=1_000)]
    keys = {"Blue Dream": "blue dream"}
    with Session(engine) as session:
        sales_import = SalesImport(session, business_id)
        results = sales_import.check_sales(
            price_history=history,
            variety_keys=keys,
            sales=[_sale_input(gift=True, special_total=500, method=None)],
            today=TODAY,
            settings=BOTH_ON,
        )

    assert results[0].refusal is not None
    assert results[0].refusal.code == "sale.gift_with_special_price"


def test_check_sales_prices_list_bulk_and_vip_falling_back_to_list(
    client: TestClient, engine: Engine
) -> None:
    business_id = _business_id(engine, "uno@example.com")
    history = [
        _price_row(
            effective=date(2026, 1, 1),
            list_price=1_000,
            bulk_price=800,
            bulk_minimum=Quantity.of(10),
        ),
        _price_row(effective=date(2026, 7, 1), list_price=1_000, variety="Blue Dream"),
    ]
    keys = {"Blue Dream": "blue dream"}
    with Session(engine) as session:
        sales_import = SalesImport(session, business_id)

        lista_bulk = _sale_input(
            has_customer=True, quantity=Quantity.of(20), sale_date=date(2026, 6, 1)
        )
        lista_under_minimum = _sale_input(
            has_customer=True, quantity=Quantity.of(1), sale_date=date(2026, 6, 1)
        )
        amigo_no_bulk_that_day = _sale_input(
            has_customer=True, vip=True, quantity=Quantity.of(1), sale_date=date(2026, 7, 15)
        )

        results = sales_import.check_sales(
            price_history=history,
            variety_keys=keys,
            sales=[lista_bulk, lista_under_minimum, amigo_no_bulk_that_day],
            today=date(2026, 7, 31),
            settings=BOTH_ON,
        )

    assert results[0].total == 16_000  # 20g at the bulk price of 800
    assert results[1].total == 1_000  # under the bulk minimum: list price
    assert results[2].total == 1_000  # Amigo, no bulk that day: falls back to list


def test_planned_price_book_agrees_with_the_sql_book_once_written(
    client: TestClient, engine: Engine
) -> None:
    business_id = _business_id(engine, "uno@example.com")
    history = [
        _price_row(
            effective=date(2026, 1, 1),
            list_price=1_000,
            bulk_price=600,
            bulk_minimum=Quantity.of(10),
        )
    ]
    keys = {"Blue Dream": "blue dream"}
    sale = _sale_input(
        has_customer=True, quantity=Quantity.of(20), sale_date=date(2026, 6, 1), method="transfer"
    )

    with Session(engine) as session:
        sales_import = SalesImport(session, business_id)
        planned = sales_import.check_sales(
            price_history=history, variety_keys=keys, sales=[sale], today=TODAY, settings=BOTH_ON
        )
        assert planned[0].refusal is None
        planned_total = planned[0].total

        varieties_import = ProductsImport(
            session, business_id, SqlMoneyFormat(session, business_id)
        )
        variety_id = varieties_import.write_variety("Blue Dream", NoCommit())
        varieties_import.write_price_entry(variety_id, history[0], NoCommit())
        written_total = sales_import.write_sale(
            variety_id,
            None,
            sale,
            datetime(2026, 6, 1, 12, tzinfo=UTC),
            TODAY,
            NoCommit(),
            BOTH_ON,
        )
        session.commit()

    assert planned_total == written_total == 12_000  # 20g at the bulk price of 600


def _vip_type_priced_like_bulk(session: Session, business_id: int, variety_id: int) -> None:
    """The VIP type and its price row on every entry with a bulk price, which the import's
    price-entry write saves (docs/adr/0034, docs/adr/0059)."""
    type_row = session.scalars(
        select(CustomerTypeRow).where(
            CustomerTypeRow.business_id == business_id, CustomerTypeRow.is_vip.is_(True)
        )
    ).first()
    if type_row is None:
        type_row = CustomerTypeRow(
            business_id=business_id, name="VIP", name_key="vip", icon="star", is_vip=True
        )
        session.add(type_row)
        session.flush()
    prices = SqlCustomerTypePrices(session, business_id)
    entries = session.execute(
        select(PriceEntryRow.id, PriceEntryRow.effective_on, PriceEntryRow.bulk_price).where(
            PriceEntryRow.variety_id == variety_id, PriceEntryRow.bulk_price.is_not(None)
        )
    ).all()
    for entry_id, effective_on, _ in entries:
        if prices.tied_price(entry_id, type_row.id) is None:
            prices.add(type_row.id, variety_id, effective_on, 800, entry_id)
    session.commit()


def test_write_sale_stores_the_pricing_rule_from_the_row_s_own_vip_fact(
    client: TestClient, engine: Engine
) -> None:
    """`write_sale` must price a row from `sale.vip` alone (the plan's invariant),
    never from a stored customer flag: an Amigo row on a day with a bulk price is
    stored as `vip`, not `bulk`, and an Amigo row on a day with none still falls back
    to `list` — the same matrix the brief asks `check_sales` to prove, now proven
    again at the write."""
    business_id = _business_id(engine, "uno@example.com")
    customer_id = _customer_id(client)
    run_today = date(2026, 8, 1)
    with Session(engine) as session:
        varieties_import = ProductsImport(
            session, business_id, SqlMoneyFormat(session, business_id)
        )
        variety_id = varieties_import.write_variety("Blue Dream", NoCommit())
        varieties_import.write_price_entry(
            variety_id,
            _price_row(
                effective=date(2026, 1, 1),
                list_price=1_000,
                bulk_price=800,
                bulk_minimum=Quantity.of(10),
            ),
            NoCommit(),
        )
        varieties_import.write_price_entry(
            variety_id,
            _price_row(effective=date(2026, 7, 1), list_price=1_000),
            NoCommit(),
        )
        session.commit()
        _vip_type_priced_like_bulk(session, business_id, variety_id)

        sales_import = SalesImport(session, business_id)
        bulk_date = date(2026, 6, 1)
        list_date = date(2026, 6, 2)
        amigo_fallback_date = date(2026, 7, 15)
        vip_date = date(2026, 6, 3)
        cases = [
            (
                bulk_date,
                _sale_input(has_customer=True, quantity=Quantity.of(20), sale_date=bulk_date),
            ),
            (
                list_date,
                _sale_input(has_customer=True, quantity=Quantity.of(1), sale_date=list_date),
            ),
            (
                amigo_fallback_date,
                _sale_input(
                    has_customer=True,
                    vip=True,
                    quantity=Quantity.of(1),
                    sale_date=amigo_fallback_date,
                ),
            ),
            (
                vip_date,
                _sale_input(
                    has_customer=True, vip=True, quantity=Quantity.of(20), sale_date=vip_date
                ),
            ),
        ]
        for sale_date, sale in cases:
            sales_import.write_sale(
                variety_id,
                customer_id,
                sale,
                datetime(sale_date.year, sale_date.month, sale_date.day, 12, tzinfo=UTC),
                run_today,
                NoCommit(),
                BOTH_ON,
            )
        session.commit()

        sales = SqlSales(session, business_id).list(date_from=None, date_to=None)

    by_date = {sale.date: sale for sale in sales}

    bulk_line = by_date[date(2026, 6, 1)].lines[0]
    assert bulk_line.pricing_rule.value == "bulk"
    assert bulk_line.price_per_gram == 800

    list_line = by_date[date(2026, 6, 2)].lines[0]
    assert list_line.pricing_rule.value == "list"
    assert list_line.price_per_gram == 1_000

    amigo_fallback_line = by_date[date(2026, 7, 15)].lines[0]
    assert amigo_fallback_line.pricing_rule.value == "list"
    assert amigo_fallback_line.price_per_gram == 1_000

    vip_line = by_date[date(2026, 6, 3)].lines[0]
    assert vip_line.pricing_rule.value == "type"
    assert vip_line.price_per_gram == 800


def test_planned_price_book_matches_what_write_sale_stores_for_bulk_list_vip_and_gift(
    client: TestClient, engine: Engine
) -> None:
    """The planned side and the written side must agree line by line, not only on
    the sale's total: for each sale, the stored line's rule, price per gram and
    total equal what `price_line` computes from the exact quote `PlannedPriceBook`
    answers for that variety and day."""
    business_id = _business_id(engine, "uno@example.com")
    customer_id = _customer_id(client)
    run_today = date(2026, 8, 1)
    history = [
        _price_row(
            effective=date(2026, 1, 1),
            list_price=1_000,
            bulk_price=800,
            bulk_minimum=Quantity.of(10),
        )
    ]
    keys = {"Blue Dream": "blue dream"}
    ordinals = {"blue dream": 1}

    bulk_sale = _sale_input(has_customer=True, quantity=Quantity.of(20), sale_date=date(2026, 6, 1))
    list_sale = _sale_input(has_customer=True, quantity=Quantity.of(1), sale_date=date(2026, 6, 2))
    vip_sale = _sale_input(
        has_customer=True, vip=True, quantity=Quantity.of(20), sale_date=date(2026, 6, 3)
    )
    gift_sale = _sale_input(
        gift=True, quantity=Quantity.of(5), sale_date=date(2026, 6, 4), method=None
    )
    cases = [bulk_sale, list_sale, vip_sale, gift_sale]

    book = PlannedPriceBook(history, keys, ordinals)
    expected = []
    for sale in cases:
        pricing = book.for_variety(1, sale.sale_date, 1 if sale.vip else None)
        quote = pricing.current if pricing is not None else None
        expected.append(
            price_line(
                gift=sale.gift,
                special_price=sale.special_total,
                customer_type=CustomerTypeFact(id=1, name="VIP") if sale.vip else None,
                settings=BOTH_ON,
                quote=quote,
                quantity=sale.quantity,
                bulk_basis=sale.quantity,
            )
        )

    with Session(engine) as session:
        varieties_import = ProductsImport(
            session, business_id, SqlMoneyFormat(session, business_id)
        )
        variety_id = varieties_import.write_variety("Blue Dream", NoCommit())
        varieties_import.write_price_entry(variety_id, history[0], NoCommit())
        session.commit()
        _vip_type_priced_like_bulk(session, business_id, variety_id)

        sales_import = SalesImport(session, business_id)
        for sale in cases:
            given_customer_id = customer_id if sale.has_customer else None
            sales_import.write_sale(
                variety_id,
                given_customer_id,
                sale,
                datetime(
                    sale.sale_date.year, sale.sale_date.month, sale.sale_date.day, 12, tzinfo=UTC
                ),
                run_today,
                NoCommit(),
                BOTH_ON,
            )
        session.commit()

        sales = SqlSales(session, business_id).list(date_from=None, date_to=None)

    by_date = {sale.date: sale for sale in sales}
    for sale, exp in zip(cases, expected, strict=True):
        stored = by_date[sale.sale_date]
        line = stored.lines[0]
        assert line.pricing_rule == exp.rule
        assert line.price_per_gram == exp.price_per_gram
        assert line.line_total == exp.line_total
        assert stored.total == exp.line_total + sale.shipping


# -- the sheet's payment words and the business's methods (ADR-20261111-payment-methods-by-id)


def _write_paid(session: Session, business_id: int, method: OnTheSpotMethod) -> None:
    varieties_import = ProductsImport(session, business_id, SqlMoneyFormat(session, business_id))
    variety_id = varieties_import.write_variety("Blue Dream", NoCommit())
    varieties_import.write_price_entry(
        variety_id, _price_row(effective=date(2026, 1, 1), list_price=1_000), NoCommit()
    )
    SalesImport(session, business_id).write_sale(
        variety_id,
        None,
        _sale_input(method=method),
        datetime(2026, 6, 15, 12, tzinfo=UTC),
        TODAY,
        NoCommit(),
        BOTH_ON,
    )
    session.commit()


def _method_ids(client: TestClient) -> dict[str, int]:
    return {m["name"]: m["id"] for m in client.get("/api/payment-methods").json()}


def test_a_word_whose_default_method_is_offered_is_paid_with_it(
    client: TestClient, engine: Engine
) -> None:
    business_id = _business_id(engine, "uno@example.com")
    cash = _method_ids(client)["Cash"]
    with Session(engine) as session:
        _write_paid(session, business_id, "cash")

    sales = client.get("/sales").json()
    assert [sale["payment"] for sale in sales] == ["paid"]
    assert len(client.get("/api/payment-methods").json()) == 2
    assert cash == _method_ids(client)["Cash"]


def test_a_word_nobody_holds_adds_the_method_last(client: TestClient, engine: Engine) -> None:
    business_id = _business_id(engine, "uno@example.com")
    transfer = _method_ids(client)["Transfer"]
    assert client.delete(f"/api/payment-methods/{transfer}").status_code == 204
    with Session(engine) as session:
        _write_paid(session, business_id, "transfer")

    listed = [m["name"] for m in client.get("/api/payment-methods").json()]

    assert listed == ["Cash", "Transfer"]


def test_a_word_whose_default_method_is_archived_is_reported_before_any_write(
    client: TestClient, engine: Engine
) -> None:
    business_id = _business_id(engine, "uno@example.com")
    cash = _method_ids(client)["Cash"]
    assert client.post(f"/api/payment-methods/{cash}/archive").status_code == 204

    with Session(engine) as session:
        archived = SalesImport(session, business_id).archived_method_words(
            ["cash", "transfer", "cash"]
        )

    assert list(archived) == ["cash"]


def test_an_imported_vip_sale_equals_a_hand_entered_one_with_the_type_name_copied(
    client: TestClient, engine: Engine
) -> None:
    """The import's Amigo row and a `POST /sales` for a customer in the VIP type, same
    product, day and grams, store the same price per gram, total, rule `type` and copy of the
    type's name (docs/adr/0059): the import is not a second way to price."""
    business_id = _business_id(engine, "uno@example.com")
    imported_customer = _customer_id(client)
    hand_customer = _customer_id(client, "11 5555-0000")
    sale_day = date(2026, 6, 3)
    set_switches(engine, bulk=True, vip=True)
    with Session(engine) as session:
        varieties_import = ProductsImport(
            session, business_id, SqlMoneyFormat(session, business_id)
        )
        variety_id = varieties_import.write_variety("Blue Dream", NoCommit())
        varieties_import.write_price_entry(
            variety_id,
            _price_row(
                effective=date(2026, 1, 1),
                list_price=1_000,
                bulk_price=900,
                bulk_minimum=Quantity.of(10),
            ),
            NoCommit(),
        )
        session.commit()
        _vip_type_priced_like_bulk(session, business_id, variety_id)
        vip_type = session.scalars(
            select(CustomerTypeRow).where(
                CustomerTypeRow.business_id == business_id, CustomerTypeRow.is_vip.is_(True)
            )
        ).one()
        vip_type_id, vip_type_name = vip_type.id, vip_type.name

        SalesImport(session, business_id).write_sale(
            variety_id,
            imported_customer,
            _sale_input(has_customer=True, vip=True, quantity=Quantity.of(20), sale_date=sale_day),
            datetime(2026, 6, 3, 12, tzinfo=UTC),
            date(2026, 8, 1),
            NoCommit(),
            BOTH_ON,
        )
        session.commit()
    put_in_type(engine, hand_customer, vip_type_id)

    created = client.post(
        "/sales",
        json={
            "date": sale_day.isoformat(),
            "payment": {"kind": "paid", "payment_method_id": _method_ids(client)["Cash"]},
            "customer_id": hand_customer,
            "lines": [{"product_id": variety_id, "quantity": "20"}],
        },
    )
    assert created.status_code == 201, created.text
    hand_line = created.json()["lines"][0]

    with Session(engine) as session:
        imported = [
            sale
            for sale in SqlSales(session, business_id).list(date_from=None, date_to=None)
            if sale.customer_id == imported_customer
        ]
    [imported_sale] = imported
    imported_line = imported_sale.lines[0]
    assert imported_line.pricing_rule.value == hand_line["pricing_rule"] == "type"
    assert imported_line.price_per_gram == hand_line["price_per_gram"] == 800
    assert imported_line.line_total == hand_line["line_total"] == 16_000
    assert imported_line.customer_type_name == hand_line["customer_type_name"] == vip_type_name
    assert imported_line.customer_type_id == vip_type_id

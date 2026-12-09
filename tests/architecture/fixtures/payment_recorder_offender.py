from sqlalchemy import insert, update

from app.payments.adapters.tables import PaymentRow
from app.sales.adapters.sql_sales import SqlSales
from app.sales.application.ports import Sales
from app.sales.application.record_sale import record_sale

bad_insert = insert(PaymentRow).from_select(["business_id", "recorded_at"], object())
bad_update = update(PaymentRow).values(recorded_by_initials="X")
stray = record_sale(recorder=None)
unnamed = record_sale()


def stray_adds(sales: Sales, sale: object) -> None:
    sales.add(sale, recorder=None)
    sales.add(sale)


repository = SqlSales(object(), 1)
repository.add(object())
SqlSales(object(), 1).add(object(), recorder=None)

"""Which of the business's Customers already have a given name. A read: it takes no
`Transaction` and writes nothing."""

from app.customers.application.errors import CustomerNotFound
from app.customers.application.ports import Customers, LastSales
from app.customers.domain.same_name import (
    SameNameMatch,
    customers_with_same_name,
    latest_sale_first,
)


def find_same_name(
    customers: Customers, last_sales: LastSales, *, name: str, customer_id: int | None
) -> list[SameNameMatch]:
    """`customer_id` is the Customer being edited, or `None` when creating. One that is
    not this business's is refused before the name is looked at."""
    known = customers.all()
    edited = None
    if customer_id is not None:
        edited = next((c for c in known if c.id == customer_id), None)
        if edited is None:
            raise CustomerNotFound()
    matches = customers_with_same_name(known, name, edited)
    if not matches:
        return []
    last_sold_on = last_sales.last_sold_on([c.id for c in matches if c.id is not None])
    return latest_sale_first(matches, last_sold_on)

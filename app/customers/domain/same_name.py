"""Which Customers already have a given name (CONTEXT.md: Customer). Two names are the
same when `fold` gives equal whole strings; containing is search's rule, not this one."""

from collections.abc import Mapping, Sequence
from dataclasses import dataclass
from datetime import date

from app.customers.domain.customer import Customer, CustomerName, CustomerRuleBroken
from app.shared.names import fold

SAME_NAME_LIMIT = 3


@dataclass(frozen=True)
class SameNameMatch:
    customer: Customer
    last_sale_on: date | None


def customers_with_same_name(
    customers: Sequence[Customer], typed_name: str, edited: Customer | None
) -> list[Customer]:
    """A name no Customer could be saved with, or one that folds to nothing, has no
    namesake. The edited Customer is never one, and keeping its saved name lists nobody,
    even if someone else has that name."""
    try:
        name = CustomerName.of(typed_name)
    except CustomerRuleBroken:
        return []
    wanted = fold(name.value)
    if not wanted or (edited is not None and fold(edited.name.value) == wanted):
        return []
    edited_id = None if edited is None else edited.id
    return [
        customer
        for customer in customers
        if customer.id != edited_id and fold(customer.name.value) == wanted
    ]


def _stored_id(customer: Customer) -> int:
    assert customer.id is not None, "only stored customers are compared"
    return customer.id


def latest_sale_first(
    matches: Sequence[Customer], last_sold_on: Mapping[int, date]
) -> list[SameNameMatch]:
    """The most recent Sale first, Customers with no Sale last, ties by lowest id; then
    the first `SAME_NAME_LIMIT`."""
    by_id = sorted(matches, key=_stored_id)
    found = [SameNameMatch(c, last_sold_on.get(_stored_id(c))) for c in by_id]
    # A stable sort, so equal dates keep the order by id; no Sale sorts as the oldest day.
    found.sort(key=lambda match: match.last_sale_on or date.min, reverse=True)
    return found[:SAME_NAME_LIMIT]

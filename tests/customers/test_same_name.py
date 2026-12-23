"""Which Customers already have a given name, and in what order. Seam: the two pure
functions of `app.customers.domain.same_name`."""

from datetime import date

import pytest

from app.customers.domain.customer import Customer, CustomerName
from app.customers.domain.same_name import customers_with_same_name, latest_sale_first


def _customer(customer_id: int, name: str) -> Customer:
    return Customer(name=CustomerName.of(name), phone=None, id=customer_id)


def _ids(customers: list[Customer]) -> list[int | None]:
    return [customer.id for customer in customers]


def test_case_accents_and_extra_spaces_do_not_matter_but_part_of_a_name_does() -> None:
    customers = [
        _customer(1, "Peña  Gómez"),
        _customer(2, "pena gomez"),
        _customer(3, "Pena"),
        _customer(4, "Pena Gomez Ruiz"),
    ]

    assert _ids(customers_with_same_name(customers, "  PENA   GOMEZ ", None)) == [1, 2]


@pytest.mark.parametrize(
    "typed",
    ["", "   ", "\u0301\u0301", "a" * 61],
    ids=["empty", "spaces", "only combining marks", "over the limit"],
)
def test_a_name_that_is_blank_folds_to_nothing_or_is_too_long_has_no_namesake(
    typed: str,
) -> None:
    marks = Customer(name=CustomerName.of("\u0301"), phone=None, id=1)

    assert customers_with_same_name([marks, _customer(2, "a" * 60)], typed, None) == []


def test_the_limit_is_measured_on_the_name_as_it_would_be_saved() -> None:
    saved = "a" * 29 + " " + "b" * 30

    found = customers_with_same_name([_customer(1, saved)], f"  {'a' * 29}    {'b' * 30}  ", None)

    assert _ids(found) == [1]


def test_the_edited_customer_is_never_its_own_namesake_and_a_new_name_lists_the_others() -> None:
    edited = _customer(1, "Ana")
    customers = [edited, _customer(2, "Beto"), _customer(3, "beto")]

    assert _ids(customers_with_same_name(customers, "Beto", edited)) == [2, 3]


def test_a_name_that_folds_as_the_saved_one_lists_nobody_even_with_another_namesake() -> None:
    edited = _customer(1, "Peña")
    customers = [edited, _customer(2, "Pena")]

    assert customers_with_same_name(customers, " PENA ", edited) == []


def test_the_latest_sale_comes_first_no_sale_last_and_ties_go_to_the_lowest_id() -> None:
    matches = [_customer(customer_id, "Ana") for customer_id in (5, 4, 2)]

    ordered = latest_sale_first(matches, {4: date(2026, 3, 1), 5: date(2026, 3, 1)})

    assert [(match.customer.id, match.last_sale_on) for match in ordered] == [
        (4, date(2026, 3, 1)),
        (5, date(2026, 3, 1)),
        (2, None),
    ]


def test_only_the_first_three_in_that_order_are_kept() -> None:
    matches = [_customer(customer_id, "Ana") for customer_id in (1, 2, 3, 4, 5)]
    last_sold_on = {3: date(2026, 1, 1), 4: date(2026, 5, 1), 5: date(2026, 2, 1)}

    ordered = latest_sale_first(matches, last_sold_on)

    assert [match.customer.id for match in ordered] == [4, 5, 3]

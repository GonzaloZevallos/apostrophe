"""The sale bill's payment state and balance, as pure rules (CONTEXT.md: Sale bill),
over the state table: (total, on-the-spot amount, has customer, still owed, balance).
The first check that fits wins; three rows are inconsistent and raise a message that
names the rule only.
"""

from __future__ import annotations

import pytest

from app.sales.domain.pricing import PricingRule
from app.sales.domain.sale_bill import (
    BillPayment,
    BillState,
    SaleBillInconsistent,
    bill_balance,
    bill_payment_of,
    bill_rule,
    sale_payment,
)

# (total, amount, has_customer, still_owed, balance, state, bill still_owed, bill balance)
VALID_ROWS = [
    pytest.param(0, 0, False, None, 0, "none", None, None, id="gifts-no-customer"),
    pytest.param(0, 0, True, None, 0, "none", None, None, id="gifts-customer-even"),
    pytest.param(0, 0, True, None, 7_000, "none", None, 7_000, id="gifts-customer-owes"),
    pytest.param(0, 0, True, None, -3_000, "none", None, -3_000, id="gifts-customer-credit"),
    pytest.param(10_000, 10_000, False, None, 0, "paid", None, None, id="cash"),
    pytest.param(10_000, 10_000, True, None, 0, "paid", None, None, id="transfer"),
    pytest.param(10_000, 10_000, True, None, 5_000, "paid", None, 5_000, id="cash-owes-elsewhere"),
    pytest.param(10_000, 0, True, 10_000, 10_000, "owed", 10_000, 10_000, id="fully-owed"),
    pytest.param(10_000, 0, True, 6_000, 6_000, "owed", 6_000, 6_000, id="partly-owed"),
    pytest.param(10_000, 0, True, 0, 0, "paid", None, None, id="paid-by-later-payment"),
    pytest.param(10_000, 0, True, 0, -2_000, "paid", None, -2_000, id="paid-by-credit"),
    pytest.param(10_000, 10_000, True, None, -4_000, "paid", None, -4_000, id="credit-on-cash"),
]


@pytest.mark.parametrize(
    ("total", "amount", "has_customer", "owed", "balance", "state", "bill_owed", "bill_bal"),
    VALID_ROWS,
)
def test_the_state_table(
    total: int,
    amount: int,
    has_customer: bool,
    owed: int | None,
    balance: int,
    state: BillState,
    bill_owed: int | None,
    bill_bal: int | None,
) -> None:
    payment = bill_payment_of(sale_payment(total, amount, has_customer, owed))
    assert (payment.state, payment.still_owed) == (state, bill_owed)
    assert bill_balance(has_customer, balance) == bill_bal


# (amount, has_customer, still_owed, the rule named)
RAISING_ROWS = [
    pytest.param(10_000, True, 4_321, "on the spot", id="on-the-spot-but-owed"),
    pytest.param(10_000, False, 4_321, "on the spot", id="on-the-spot-no-customer-but-owed"),
    pytest.param(0, False, None, "no customer", id="no-customer-not-on-the-spot"),
    pytest.param(0, False, 4_321, "no customer", id="no-customer-with-an-amount"),
    pytest.param(0, True, None, "settlement", id="customer-sale-missing-from-settlement"),
]


@pytest.mark.parametrize(("amount", "has_customer", "owed", "rule"), RAISING_ROWS)
def test_the_inconsistent_rows_raise_a_message_naming_the_rule_and_no_figure(
    amount: int, has_customer: bool, owed: int | None, rule: str
) -> None:
    with pytest.raises(SaleBillInconsistent) as raised:
        bill_payment_of(sale_payment(10_000, amount, has_customer, owed))

    message = str(raised.value)
    assert rule in message
    assert not any(char.isdigit() for char in message)


def test_a_zero_total_wins_over_every_later_check() -> None:
    # Check 1 fits first: no raise even with an amount, a missing one or no customer.
    assert bill_payment_of(sale_payment(0, 0, False, None)) == BillPayment("none", None, None)
    assert bill_payment_of(sale_payment(0, 0, True, 5)) == BillPayment("none", None, None)


def test_a_bill_payment_carries_an_amount_only_when_owed() -> None:
    with pytest.raises(AssertionError):
        BillPayment("owed", None, None)
    with pytest.raises(AssertionError):
        BillPayment("paid", 5, None)


@pytest.mark.parametrize(
    ("state", "still_owed", "paid"),
    [
        pytest.param("paid", None, 5, id="paid-state"),
        pytest.param("none", None, 5, id="none-state"),
        pytest.param("owed", 4_000, 0, id="paid-zero"),
        pytest.param("owed", 4_000, -1, id="paid-negative"),
        pytest.param("owed", 0, 5, id="nothing-owed"),
    ],
)
def test_a_bill_payment_rejects_an_amount_paid_outside_a_part_paid_owed_bill(
    state: BillState, still_owed: int | None, paid: int
) -> None:
    with pytest.raises(
        AssertionError,
        match="an amount paid is set only on an owed bill, with something paid and owed",
    ):
        BillPayment(state, still_owed, paid)


def test_an_owed_bill_payment_without_an_amount_paid_is_valid() -> None:
    assert BillPayment("owed", 10_000, None).paid is None


def test_the_bill_payment_of_each_state_carries_paid_only_when_part_paid() -> None:
    assert bill_payment_of(sale_payment(10_000, 10_000, False, None)) == BillPayment(
        "paid", None, None
    )
    assert bill_payment_of(sale_payment(10_000, 0, True, 10_000)) == BillPayment(
        "owed", 10_000, None
    )
    assert bill_payment_of(sale_payment(10_000, 0, True, 6_000)) == BillPayment(
        "owed", 6_000, 4_000
    )
    assert bill_payment_of(sale_payment(0, 0, True, None)) == BillPayment("none", None, None)


def test_the_balance_of_nothing_or_of_no_customer_is_none() -> None:
    assert bill_balance(True, 0) is None
    assert bill_balance(False, 0) is None
    assert bill_balance(False, 9_000) is None
    assert bill_balance(True, 9_000) == 9_000
    assert bill_balance(True, -9_000) == -9_000


@pytest.mark.parametrize(
    ("rule", "expected"),
    [
        (PricingRule.BULK, "bulk"),
        (PricingRule.GIFT, "gift"),
        (PricingRule.LIST, None),
        (PricingRule.VIP, None),
        (PricingRule.SPECIAL, None),
    ],
)
def test_only_bulk_and_gift_map_to_a_bill_rule(rule: PricingRule, expected: str | None) -> None:
    assert bill_rule(rule) == expected

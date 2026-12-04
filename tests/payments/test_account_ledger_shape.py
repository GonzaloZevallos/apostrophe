"""The shape of a customer's account when a Sale carries a Deposit (CONTEXT.md: Deposit,
Balance; the ledger-walk ADR and `20261125-an-on-the-spot-payment-may-be-partial-...`).

The oracle is written here, from the amounts alone: the newest row's running balance is
the sum of every Sale's total minus its on-the-spot amount, minus every later Payment,
and each Deposit row sits right after its own Sale row. It never asks `OwedSale` whether a
Sale is a Deposit. Seeded ledgers run beside the named ones that always run.
"""

from __future__ import annotations

import random
from datetime import date, datetime, timedelta

from app.payments.domain.account import Account, DepositRow, PaymentRow, SaleRow, account_of
from app.payments.domain.settlement import LaterPaymentEntry, Ledger, OwedSale, settle
from app.shared.payment_method import PaymentMethodLabel
from tests.payments.builders import owed_sale

AT = datetime(2026, 9, 1, 10, 0)
DAY = date(2026, 9, 1)
CASH = PaymentMethodLabel(1, "Cash", "banknote")
TRANSFER = PaymentMethodLabel(2, "Transfer", "bank")


def _assert_shape(sales: list[OwedSale], payments: list[LaterPaymentEntry]) -> Account:
    """`account_of`, after the oracle: the last running balance, the Balance, each Deposit
    row at i+1 of its own Sale row, and `is_partial` as a position in the ledger."""
    account = account_of(sales, payments)
    expected = sum(sale.total - sale.on_the_spot_amount for sale in sales) - sum(
        payment.amount for payment in payments
    )
    if account.rows:
        assert account.rows[-1].running_balance == expected
    assert account.balance == expected
    assert account.balance == settle(Ledger(tuple(sales), tuple(payments))).balance

    for index, row in enumerate(account.rows):
        if isinstance(row, DepositRow):
            before = account.rows[index - 1]
            assert isinstance(before, SaleRow)
            assert before.sale_id == row.sale_id
            assert row.date == before.date
        if isinstance(row, PaymentRow | DepositRow):
            assert row.is_partial == (row.running_balance > 0)
    for index, row in enumerate(account.rows):
        if isinstance(row, SaleRow) and row.how_paid == "deposit":
            assert isinstance(account.rows[index + 1], DepositRow)
    return account


def _random_ledger(seed: int) -> tuple[list[OwedSale], list[LaterPaymentEntry]]:
    rng = random.Random(seed)
    sales: list[OwedSale] = []
    for sale_id in range(1, rng.randint(1, 6) + 1):
        total = rng.choice([0, 1, 50, 100, rng.randint(2, 500)])
        amount = rng.choice([0, total, rng.randint(0, total)])
        method = None if amount == 0 and total > 0 else rng.choice([CASH, TRANSFER])
        sales.append(
            owed_sale(
                sale_id,
                DAY + timedelta(days=rng.randint(0, 5)),
                total,
                recorded_at=AT + timedelta(minutes=rng.randint(0, 3)),
                on_the_spot_method=method,
                on_the_spot_amount=amount,
            )
        )
    payments = [
        LaterPaymentEntry(
            payment_id,
            DAY + timedelta(days=rng.randint(0, 8)),
            AT + timedelta(minutes=rng.randint(0, 3)),
            rng.randint(1, 200),
            rng.choice([CASH, TRANSFER]),
        )
        for payment_id in range(100, 100 + rng.randint(0, 4))
    ]
    rng.shuffle(sales)
    rng.shuffle(payments)
    return sales, payments


def test_seeded_ledgers_keep_the_shape_and_produce_deposits_and_full_on_the_spot_sales() -> None:
    deposits = 0
    full_on_the_spot = 0
    for seed in range(200):
        sales, payments = _random_ledger(seed)
        account = _assert_shape(sales, payments)
        deposits += sum(isinstance(row, DepositRow) for row in account.rows)
        full_on_the_spot += sum(
            sale.total > 0 and sale.on_the_spot_amount == sale.total for sale in sales
        )

    assert deposits > 0
    assert full_on_the_spot > 0


def test_a_deposit_fully_covered_later_ends_settled_with_a_partial_deposit_row() -> None:
    deposit = owed_sale(1, DAY, 100, on_the_spot_method=CASH, on_the_spot_amount=30)
    later = LaterPaymentEntry(10, DAY + timedelta(days=1), AT, 70, TRANSFER)

    account = _assert_shape([deposit], [later])

    assert [row.running_balance for row in account.rows] == [100, 70, 0]
    assert [row.standing for row in account.rows] == ["owes", "owes", "settled"]
    deposit_row = account.rows[1]
    assert isinstance(deposit_row, DepositRow)
    assert deposit_row.is_partial is True
    payment_row = account.rows[2]
    assert isinstance(payment_row, PaymentRow)
    assert payment_row.is_partial is False


def test_a_payment_dated_before_its_deposit_sale_reads_as_credit_then_owes() -> None:
    deposit = owed_sale(
        1, DAY + timedelta(days=1), 100, on_the_spot_method=CASH, on_the_spot_amount=30
    )
    earlier = LaterPaymentEntry(10, DAY, AT, 50, TRANSFER)

    account = _assert_shape([deposit], [earlier])

    assert [row.kind for row in account.rows] == ["payment", "sale", "deposit"]
    assert [row.running_balance for row in account.rows] == [-50, 50, 20]
    assert [row.standing for row in account.rows] == ["credit", "owes", "owes"]
    deposit_row = account.rows[2]
    assert isinstance(deposit_row, DepositRow)
    assert deposit_row.is_partial is True


def test_two_sales_with_equal_date_and_recorded_at_each_keep_their_deposit_row_right_after() -> (
    None
):
    first = owed_sale(1, DAY, 100, on_the_spot_method=CASH, on_the_spot_amount=40)
    second = owed_sale(2, DAY, 80, on_the_spot_method=TRANSFER, on_the_spot_amount=20)

    account = _assert_shape([second, first], [])

    assert [(row.kind, row.sale_id) for row in account.rows if not isinstance(row, PaymentRow)] == [
        ("sale", 1),
        ("deposit", 1),
        ("sale", 2),
        ("deposit", 2),
    ]
    assert [row.running_balance for row in account.rows] == [100, 60, 140, 120]


def test_zero_sales_paid_on_the_spot_and_owing_add_nothing_and_have_no_deposit_row() -> None:
    paid = owed_sale(1, DAY, 0, on_the_spot_method=CASH)
    owing = owed_sale(2, DAY + timedelta(days=1), 0)

    account = _assert_shape([paid, owing], [])

    assert [row.kind for row in account.rows] == ["sale", "sale"]
    assert [row.running_balance for row in account.rows] == [0, 0]
    assert [row.standing for row in account.rows if isinstance(row, SaleRow)] == [
        "settled",
        "settled",
    ]


def test_a_deposit_of_total_minus_one_leaves_one_owing() -> None:
    deposit = owed_sale(1, DAY, 100, on_the_spot_method=CASH, on_the_spot_amount=99)

    account = _assert_shape([deposit], [])

    assert [row.running_balance for row in account.rows] == [100, 1]
    deposit_row = account.rows[1]
    assert isinstance(deposit_row, DepositRow)
    assert deposit_row.is_partial is True


def test_a_deposit_of_one_leaves_the_rest_owing() -> None:
    deposit = owed_sale(1, DAY, 100, on_the_spot_method=CASH, on_the_spot_amount=1)

    account = _assert_shape([deposit], [])

    assert [row.running_balance for row in account.rows] == [100, 99]
    deposit_row = account.rows[1]
    assert isinstance(deposit_row, DepositRow)
    assert deposit_row.amount == 1

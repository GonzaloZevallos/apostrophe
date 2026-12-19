"""The Save key domain: SaveKey and the content fingerprint. No fixtures, no database."""

from dataclasses import replace
from datetime import date
from decimal import Decimal
from typing import Any

import pytest

from app.sales.application.errors import SaveKeyAlreadyUsed, SaveKeyTaken
from app.sales.domain.save_key import (
    NoPayment,
    Owing,
    PaidWith,
    SaleContent,
    SaleContentLine,
    SaveKey,
    SaveKeyInvalid,
    fingerprint_of,
)
from app.shared.payment_method import PaymentMethodId
from app.shared.quantity import Quantity


def line(
    product_id: int = 1,
    quantity: str = "1",
    gift: bool = False,
    special_price: str | None = None,
) -> SaleContentLine:
    return SaleContentLine(
        product_id=product_id,
        quantity=Quantity.of(quantity),
        gift=gift,
        special_price=None if special_price is None else Decimal(special_price),
    )


def content(**changes: Any) -> SaleContent:
    base = SaleContent(
        date=date(2026, 12, 1),
        customer_id=7,
        shipping_charged=Decimal("10"),
        note="hello",
        lines=(line(1, "2"), line(2, "3", gift=True)),
        payment=PaidWith(PaymentMethodId(4)),
    )
    return replace(base, **changes)


def fp(**changes: Any) -> str:
    return fingerprint_of(content(**changes))


def test_fingerprint_is_a_sha256_hex() -> None:
    assert len(fp()) == 64
    assert fp() == fp()


def test_line_order_does_not_count() -> None:
    first, second = line(1, "2"), line(2, "3", gift=True)
    third = line(3, "1", special_price="5")
    assert fp(lines=(first, second, third)) == fp(lines=(third, first, second))


@pytest.mark.parametrize("spelling", ["10", "10.0", "10.00", "1E+1"])
def test_amount_spellings_are_equal(spelling: str) -> None:
    assert fp(shipping_charged=Decimal(spelling)) == fp(shipping_charged=Decimal("10"))
    assert fp(lines=(line(special_price=spelling),)) == fp(lines=(line(special_price="10"),))


def test_large_amount_spellings_are_equal() -> None:
    assert fp(shipping_charged=Decimal("100")) == fp(shipping_charged=Decimal("1E+2"))


def test_zero_spellings_are_equal() -> None:
    assert fp(shipping_charged=Decimal("0")) == fp(shipping_charged=Decimal("-0"))
    assert fp(shipping_charged=Decimal("0.00")) == fp(shipping_charged=Decimal("0"))


@pytest.mark.parametrize("spelling", ["2", "2.0", "2.00", "2.000"])
def test_quantity_spellings_are_equal(spelling: str) -> None:
    assert fp(lines=(line(quantity=spelling),)) == fp(lines=(line(quantity="2"),))


@pytest.mark.parametrize(
    "changes",
    [
        {"date": date(2026, 12, 2)},
        {"date": None},
        {"customer_id": 8},
        {"customer_id": None},
        {"shipping_charged": Decimal("11")},
        {"note": "other"},
        {"note": ""},
        {"note": None},
        {"payment": Owing()},
        {"payment": NoPayment()},
        {"payment": PaidWith(PaymentMethodId(5))},
        {"lines": (line(1, "2"),)},
        {"lines": (line(9, "2"), line(2, "3", gift=True))},
        {"lines": (line(1, "2.5"), line(2, "3", gift=True))},
        {"lines": (line(1, "2", gift=True), line(2, "3", gift=True))},
        {"lines": (line(1, "2", special_price="1"), line(2, "3", gift=True))},
    ],
)
def test_fingerprint_differs_when_a_field_changes(changes: dict[str, Any]) -> None:
    assert fp(**changes) != fp()


def test_special_price_value_changes_the_fingerprint() -> None:
    assert fp(lines=(line(special_price="1"),)) != fp(lines=(line(special_price="2"),))
    assert fp(lines=(line(special_price="0"),)) != fp(lines=(line(special_price=None),))


def test_each_pair_of_payment_kinds_differs() -> None:
    kinds = [PaidWith(PaymentMethodId(4)), Owing(), NoPayment()]
    digests = {fp(payment=kind) for kind in kinds}
    assert len(digests) == 3


def test_absent_date_differs_from_a_given_date() -> None:
    assert fp(date=None) != fp(date=date(2026, 12, 19))


def test_empty_note_differs_from_no_note() -> None:
    assert fp(note="") != fp(note=None)


def test_note_with_separators_does_not_collide_with_a_naive_join() -> None:
    assert fp(note='a,"b"]|') != fp(note="a")
    assert fp(note="a|none", payment=NoPayment()) != fp(note="a", payment=NoPayment())
    assert fp(note='x","owing', payment=NoPayment()) != fp(note="x", payment=Owing())


def test_one_line_differs_from_two_lines_a_naive_join_would_equal() -> None:
    one = (line(1, "11"),)
    two = (line(1, "1"), line(1, "1"))
    assert fp(lines=one) != fp(lines=two)
    assert fp(lines=(line(11, "1"),)) != fp(lines=(line(1, "11"),))


def test_golden_digest_pins_v1() -> None:
    golden = SaleContent(
        date=date(2026, 12, 1),
        customer_id=7,
        shipping_charged=Decimal("10.00"),
        note="Entregar a la tarde",
        lines=(
            line(3, "1.5", special_price="12.50"),
            line(1, "2"),
            line(2, "1", gift=True),
        ),
        payment=PaidWith(PaymentMethodId(4)),
    )
    assert fingerprint_of(golden) == (
        "a10ba6aa2d56852e802ef45e0435849a3517d32d7c1db0769b248cb8a9003eed"
    )


@pytest.mark.parametrize(
    "value",
    ["a", "!", "~", "a" * 128, "".join(chr(c) for c in range(0x21, 0x7F))],
)
def test_save_key_accepts_visible_ascii(value: str) -> None:
    assert SaveKey(value).value == value


@pytest.mark.parametrize(
    "value",
    ["", "   ", " ", "\t", "abc\n", "a b", "\x7f", "claveñ", "a" * 129],
)
def test_save_key_refuses_everything_else(value: str) -> None:
    with pytest.raises(SaveKeyInvalid) as caught:
        SaveKey(value)
    assert str(caught.value) == "the save key must be 1 to 128 visible ASCII characters"
    assert caught.value.code == "sale.save_key_invalid"


def test_errors_carry_no_key_and_no_attributes() -> None:
    secret = "secret-key"
    with pytest.raises(SaveKeyInvalid) as caught:
        SaveKey(secret + " ")
    errors: list[Exception] = [SaveKeyAlreadyUsed(), SaveKeyTaken(), caught.value]
    for error in errors:
        assert secret not in str(error)
        assert vars(error) == {}
    assert SaveKeyAlreadyUsed.code == "sale.key_already_used"
    assert not hasattr(SaveKeyTaken, "code")

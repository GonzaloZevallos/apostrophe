"""A price answer lists every Bulk step of its entry. A request records one step at most, so
the order of several is shown here, on the answer built from a domain entry."""

from datetime import date

from app.products.adapters.schemas import CurrentPriceOut, PriceEntryOut
from app.products.domain.product import BulkTerms, PriceEntry
from app.shared.quantity import Quantity


def test_an_answer_lists_two_steps_in_order_and_its_old_fields_hold_the_first() -> None:
    entry = PriceEntry(
        effective_from=date(2026, 1, 1),
        list_price=11_000,
        steps=(
            BulkTerms(10_000, Quantity.of(10)),
            BulkTerms(9_000, Quantity.of("20.5")),
        ),
        id=3,
    )

    for answer in (PriceEntryOut.of(entry), CurrentPriceOut.with_types(entry, None)):
        sent = answer.model_dump(mode="json")

        assert sent["steps"] == [
            {"price": 10_000, "minimum": 10},
            {"price": 9_000, "minimum": 20.5},
        ]
        assert (sent["bulk_price"], sent["bulk_minimum"]) == (10_000, 10)

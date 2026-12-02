"""`search`: a short query calls no port; any other passes the group limit to each."""

from collections.abc import Sequence
from datetime import date

from app.search.application.ports import CustomerHit, ProductHit, SaleHit, SaleRef
from app.search.application.search import search
from app.search.domain.query import SearchQuery
from app.shared.quantity import Quantity


class RaisingSales:
    def find(self, query: SearchQuery, limit: int) -> list[SaleRef]:
        raise AssertionError("a short query calls no port")


class RaisingSaleReads:
    def read(self, ids: Sequence[int]) -> list[SaleHit]:
        raise AssertionError("a short query calls no port")


class RaisingCustomers:
    def find(self, query: SearchQuery, limit: int) -> list[CustomerHit]:
        raise AssertionError("a short query calls no port")


class RaisingProducts:
    def find(self, query: SearchQuery, limit: int) -> list[ProductHit]:
        raise AssertionError("a short query calls no port")


class RecordingSales:
    def __init__(self, refs: list[SaleRef] | None = None) -> None:
        self.refs = refs or []
        self.calls: list[tuple[SearchQuery, int]] = []

    def find(self, query: SearchQuery, limit: int) -> list[SaleRef]:
        self.calls.append((query, limit))
        return self.refs


class FakeSaleReads:
    """Answers a hit per known id, in the order `answer` says; records what it was asked."""

    def __init__(self, missing: frozenset[int] = frozenset(), reverse: bool = False) -> None:
        self.missing = missing
        self.reverse = reverse
        self.calls: list[list[int]] = []

    def read(self, ids: Sequence[int]) -> list[SaleHit]:
        self.calls.append(list(ids))
        hits = [_hit(i) for i in ids if i not in self.missing]
        return hits[::-1] if self.reverse else hits


def _ref(sale_id: int, number: int, sold_on: date) -> SaleRef:
    return SaleRef(sale_id, number, sold_on)


def _hit(sale_id: int) -> SaleHit:
    return SaleHit(sale_id, sale_id, date(2026, 1, 1), None, 100)


class RecordingCustomers:
    def __init__(self, hits: list[CustomerHit]) -> None:
        self.hits = hits
        self.calls: list[tuple[SearchQuery, int]] = []

    def find(self, query: SearchQuery, limit: int) -> list[CustomerHit]:
        self.calls.append((query, limit))
        return self.hits


class RecordingProducts:
    def __init__(self, hits: list[ProductHit]) -> None:
        self.hits = hits
        self.calls: list[tuple[SearchQuery, int]] = []

    def find(self, query: SearchQuery, limit: int) -> list[ProductHit]:
        self.calls.append((query, limit))
        return self.hits


def test_a_short_query_returns_three_empty_lists_and_calls_no_port() -> None:
    for raw in ("", "a", "#"):
        result = search(
            SearchQuery.of(raw),
            RaisingSales(),
            RaisingSaleReads(),
            RaisingCustomers(),
            RaisingProducts(),
        )
        assert (result.sales, result.customers, result.products) == ([], [], [])


def test_a_normal_query_passes_five_to_each_port_and_returns_their_lists() -> None:
    customer = CustomerHit(1, "Ana", 500)
    product = ProductHit(2, "Rose", Quantity(1000))
    sales, customers, products = (
        RecordingSales(),
        RecordingCustomers([customer]),
        RecordingProducts([product]),
    )
    query = SearchQuery.of("an")

    result = search(query, sales, FakeSaleReads(), customers, products)

    assert sales.calls == [(query, 5)]
    assert customers.calls == [(query, 5)]
    assert products.calls == [(query, 5)]
    assert result.sales == []
    assert result.customers == [customer]
    assert result.products == [product]


def _search_sales(
    refs: list[SaleRef], reads: FakeSaleReads | None = None
) -> tuple[list[SaleHit], FakeSaleReads]:
    reads = reads or FakeSaleReads()
    result = search(
        SearchQuery.of("an"),
        RecordingSales(refs),
        reads,
        RecordingCustomers([]),
        RecordingProducts([]),
    )
    return result.sales, reads


def test_refs_out_of_order_and_duplicated_give_the_top_five_by_date_then_number_desc() -> None:
    refs = [
        _ref(1, 1, date(2026, 1, 1)),
        _ref(2, 2, date(2026, 3, 1)),
        _ref(3, 9, date(2026, 3, 1)),
        _ref(2, 2, date(2026, 3, 1)),
        _ref(4, 4, date(2026, 2, 1)),
        _ref(5, 5, date(2026, 2, 1)),
        _ref(6, 6, date(2025, 12, 1)),
        _ref(3, 9, date(2026, 3, 1)),
    ]

    hits, reads = _search_sales(refs)

    assert reads.calls == [[3, 2, 5, 4, 1]]
    assert [h.id for h in hits] == [3, 2, 5, 4, 1]


def test_the_hits_come_back_in_rank_order_even_when_read_answers_them_reversed() -> None:
    refs = [_ref(1, 1, date(2026, 1, 1)), _ref(2, 2, date(2026, 1, 2))]

    hits, _ = _search_sales(refs, FakeSaleReads(reverse=True))

    assert [h.id for h in hits] == [2, 1]


def test_a_sale_with_no_hit_is_dropped_without_error() -> None:
    refs = [_ref(1, 1, date(2026, 1, 1)), _ref(2, 2, date(2026, 1, 2))]

    hits, _ = _search_sales(refs, FakeSaleReads(missing=frozenset({2})))

    assert [h.id for h in hits] == [1]


def test_no_refs_read_nothing() -> None:
    hits, reads = _search_sales([])

    assert hits == []
    assert reads.calls == []

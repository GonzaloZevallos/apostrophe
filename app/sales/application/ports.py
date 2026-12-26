"""What sales needs from the rest of the business, and the sales repository itself
(docs/adr/0001, docs/adr/0004). Each port is built for one business; a record of
another business is, from here, a record that does not exist.
"""

from __future__ import annotations

from collections.abc import Collection, Mapping, Sequence
from dataclasses import dataclass
from datetime import date
from types import MappingProxyType
from typing import Literal, Protocol

from app.sales.domain.pricing import VarietyPricing
from app.sales.domain.sale import CustomerFact, Sale, SaleLine
from app.sales.domain.save_key import SaveKey
from app.shared.money import MoneyFormat
from app.shared.pricing_settings import PricingSettings
from app.shared.quantity import Quantity
from app.shared.unit import Unit


class PriceBook(Protocol):
    """A business's varieties, read for pricing. Built for one business."""

    def for_variety(
        self, variety_id: int, day: date, customer_type_id: int | None = None
    ) -> VarietyPricing | None:
        """`None` when the variety does not exist in this business. A variety that
        exists but has no current price on `day` is a `VarietyPricing` whose
        `current` is `None`. With a customer type, the quote carries that type's price
        in force on `day` (the row tied to the Current price entry), or none."""
        ...


class CustomerFacts(Protocol):
    """A business's customers, read for the facts pricing and sales need. Built for
    one business."""

    def get(self, customer_id: int) -> CustomerFact | None:
        """`None` when the customer does not exist in this business."""
        ...


class PricingSettingsReader(Protocol):
    """The business's pricing switches (docs/adr/0034). Built for one business; read
    once per save, and that one value prices every line of the save."""

    def current(self) -> PricingSettings: ...


class MoneyFormatReader(Protocol):
    """How the business shows money: its symbol and decimals, never the scale it stores
    amounts at (docs/adr/0055, docs/adr/0058). Built for one business."""

    def current(self) -> MoneyFormat: ...


class Sales(Protocol):
    """The sales of one business (docs/adr/0004): built for it, every statement
    filters on it, and it never commits (CODING_STANDARDS §9) — the use case commits
    once, through `Transaction`. There is no general `save`: a sale's lines and
    on-the-spot payment are fixed once recorded, so the only writes are `add`,
    `assign_customer` and `delete`."""

    def add(self, sale: Sale) -> Sale:
        """Insert the sale with its lines and payment; return it with ids."""
        ...

    def get(self, sale_id: int) -> Sale | None: ...

    def list(self, date_from: date | None, date_to: date | None) -> list[Sale]:
        """Both ends inclusive and optional; an inverted range answers `[]`. Ordered
        by `(sale_date DESC, id DESC)`."""
        ...

    def assign_customer(self, sale_id: int, customer_id: int) -> None:
        """Only on a sale that has none: an update guarded by `customer_id IS NULL`
        on the sale and its payment. Raises `CustomerAlreadyAssigned` when the sale
        already has one."""
        ...

    def delete(self, sale_id: int) -> None:
        """A hard delete: the sale, its lines and its payment."""
        ...


@dataclass(frozen=True)
class SaleViewCustomer:
    """A sale's customer as a screen needs it (docs/adr/0011): the current name and
    VIP flag, read fresh — not as they were at recording time (ADR-0003)."""

    id: int
    name: str
    vip: bool


@dataclass(frozen=True)
class SaleViewLine:
    """One stored `SaleLine`, with its variety's current name attached."""

    line: SaleLine
    variety_name: str
    unit: Unit


@dataclass(frozen=True)
class SaleView:
    """A sale labelled with what a screen needs to show it (docs/adr/0011): the
    stored `Sale` itself, its customer's current name and VIP flag (`None` for a
    sale without one), the current name of that customer's type as stored (`None`
    with no customer or no type; whether to show it is the Customer types switch,
    applied by `view_sales`, never by the adapter), and each line's variety name.
    Read-only: nothing here is ever written back."""

    sale: Sale
    customer: SaleViewCustomer | None
    lines: tuple[SaleViewLine, ...]
    customer_type_name: str | None

    @property
    def number(self) -> int:
        """The sale's number in its business (CONTEXT.md: Sale number); a stored sale
        always has one."""
        assert self.sale.number is not None, "only stored sales have a number"
        return self.sale.number


class SaleViews(Protocol):
    """Sales joined with the names a screen needs (docs/adr/0011), for one business.
    A read port, like `CustomerFacts`: `SqlSales` answers it directly, over the same
    rows `Sales` writes, never a second store."""

    def get_view(self, sale_id: int) -> SaleView | None:
        """`None` when the sale does not exist in this business."""
        ...

    def list_views(self, date_from: date | None, date_to: date | None) -> Sequence[SaleView]:
        """Same ordering and range semantics as `Sales.list`."""
        ...

    def views_of(self, ids: Sequence[int]) -> Sequence[SaleView]:
        """The views of those sales, the statements and money factor of `list_views`.
        An id that is no sale of this business gives none; `[]` for no ids."""
        ...


Standing = Literal["owes", "credit", "settled"]


@dataclass(frozen=True)
class BalanceAfter:
    """A customer's signed `balance` and its `standing`, both as `settle()` gives them
    for a ledger with one sale taken out (ADR-0012)."""

    balance: int
    standing: Standing


@dataclass(frozen=True)
class CustomerSettlement:
    """One customer's settlement as sales reads it: the signed `balance` and, per sale
    id, the amount still owed. `still_owed` holds exactly the sales `settle()` reports:
    every sale with a customer not paid on the spot in full, a paid one at 0, and a
    Deposit sale (paid in part on the spot) at what is still owed on it. Sales paid on
    the spot in full and sales with no customer are absent. It is read-only. No Deposit
    is recorded before GH-1083 part 3, which makes `settle()` report one.

    `without_sale` is the balance and standing that `settle()` gives with one given sale
    out of the ledger (ADR-0012). It is `None` when no sale id was given, or the sale is
    not in this customer's ledger. A sale paid on the spot in full is absent from
    `still_owed` and still gets an answer."""

    balance: int
    still_owed: Mapping[int, int]
    without_sale: BalanceAfter | None = None

    def __post_init__(self) -> None:
        object.__setattr__(self, "still_owed", MappingProxyType(dict(self.still_owed)))


class OwingSales(Protocol):
    """Which of a business's sales settlement still shows as owed (CONTEXT.md: Sales
    still owing), from the customers' own payments. Built for one business.

    Sales never imports `app.payments` (CODING_STANDARDS section 1; the plan's
    invariant): the one implementation,
    `app.payments.adapters.settlements.SqlOwingSales`, is wired onto
    `app.state.owing_sales` in `app/main.py` and reached from here only through this
    port — the same shape `LineCosts` already uses for stock.
    """

    def still_owing(self, customer_ids: Collection[int]) -> frozenset[int]:
        """The ids of sales of these customers that are not yet fully paid once
        later payments are applied oldest debt first. A sale with no customer is
        never in it: settlement never sees one."""
        ...

    def owed_of(self, customer_ids: Collection[int]) -> Mapping[int, int]:
        """The amount still owed on each sale of these customers that settlement
        reports, from one read of their ledgers: a sale not paid on the spot, a paid
        one at 0, and a Deposit sale (paid in part on the spot) at what is still owed
        on it. Sales paid on the spot in full and sales with no customer are absent. No
        Deposit is recorded before GH-1083 part 3, which makes `settle()` report one.
        `still_owing` is exactly the ids of this mapping above 0."""
        ...

    def settlement_of(
        self, customer_id: int, without_sale_id: int | None = None
    ) -> CustomerSettlement:
        """The customer's balance and the amount still owed per sale for every sale
        `settle()` reports: a sale not paid on the spot, a paid one at 0, and a Deposit
        sale (paid in part on the spot) at what is still owed on it. Sales paid on the
        spot in full and sales with no customer are absent. No Deposit is recorded
        before GH-1083 part 3, which makes `settle()` report one. A customer with no
        ledger answers a balance of 0 and an empty mapping.

        With `without_sale_id`, `without_sale` also holds the balance and standing that
        `settle()` gives with that sale out of the ledger (ADR-0012), a sale paid on the
        spot in full included. It is `None` when no id is given, or the sale is not in
        this customer's ledger."""
        ...


class BusinessNames(Protocol):
    """The current name of the business, read fresh on every call. Built for one
    business."""

    def current(self) -> str | None:
        """`None` when the business has no row."""
        ...


@dataclass(frozen=True)
class LineCost:
    """One sale line's cost of goods (ADR-0009): `costed` is `None` exactly when none
    of the line's grams is costed yet, never a $0 standing in for "not yet known".
    `pending_quantity` is the part of the line with no lot behind it."""

    costed: int | None
    pending_quantity: Quantity


class LineCosts(Protocol):
    """Cost of goods for the lines of one sale, allocated fresh on every read — never
    frozen, never stored on the line itself (ADR-0009). Built for one business.

    Sales never imports `app.stock` (CODING_STANDARDS section 1): the one
    implementation, `app.stock.adapters.line_costs.SqlLineCosts`, is wired onto
    `app.state.line_costs` in `app/main.py` and reached from here only through this
    port.
    """

    def for_sale(self, sale: Sale) -> list[LineCost]:
        """One `LineCost` per line of `sale`, in the same order as `sale.lines`."""
        ...


@dataclass(frozen=True)
class LastPaidMethod:
    """The method of the most recent Sale paid on the spot, as a fact: whether it is
    archived is the use case's to judge, never the query's."""

    payment_method_id: int
    is_archived: bool


class NewSaleSuggestions(Protocol):
    """What New sale shortens (docs/product/sales.md, New sale suggestions): ids only,
    for one business. Built for it; every statement filters on it."""

    def recent_customer_ids(self, limit: int) -> list[int]:
        """Each Customer once, ranked by their latest Sale (date, then number), highest
        first; Sales without a Customer are left out."""
        ...

    def most_sold_product_ids(self, start: date, end: date, limit: int) -> list[int]:
        """Products by quantity sold over `[start, end]` (both included), highest first,
        ties by the stored name key then id. Gift lines, archived Products and a zero
        sum are left out."""
        ...

    def last_paid_method(self) -> LastPaidMethod | None:
        """The payment of the Sale paid on the spot with the highest Sale number, or
        `None` when there is none. Archived methods are reported, never filtered."""
        ...


@dataclass(frozen=True)
class HeldSaveKey:
    """What a held Save key remembers: the fingerprint of the first request, the answer
    it got, and the Sale it recorded (`None` once that Sale is deleted)."""

    fingerprint: str
    answer: str
    sale_id: int | None


class UnexpectedStates(Protocol):
    """Keeps an Error record of a state no request should reach. It takes names only:
    no Sale, Customer or Business is ever handed to it.

    Sales never imports `app.error_records`: `app/main.py` wires the recorder onto
    `app.state.sales_unexpected_states`.
    """

    def record(self, kind: str, place: str, route: str) -> None: ...


class SaveKeys(Protocol):
    """The Save keys of one business (CONTEXT.md: Save key). Built for it; every
    statement filters on it.

    `hold` is called only inside the transaction that has already written its Sale (the
    Sale-number UPDATE and the Sale INSERT, docs/adr/0073). It never commits: the caller
    owns the rollback. After `SaveKeyTaken` the session is still usable for `find`.
    `sale_id` is a Sale the caller has just inserted for this session's Business, never
    an id taken from a request."""

    def find(self, key: SaveKey) -> HeldSaveKey | None:
        """The holder of `key` in this business, or `None` when it is not held."""
        ...

    def hold(self, key: SaveKey, fingerprint: str, sale_id: int, answer: str) -> None:
        """Holds `key` for the Sale. Raises `SaveKeyTaken` when this business already
        holds it, and `SaveKeyNotHeld` when the row could not be written for any other
        constraint."""
        ...

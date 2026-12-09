from collections.abc import Collection
from dataclasses import dataclass
from datetime import date, datetime
from typing import Protocol

from app.shared.language import Language
from app.shared.money import MoneyFormat
from app.shared.quantity import Quantity
from app.shared.unit import Unit
from app.stock.domain.entry import StockEntry
from app.stock.domain.lot_order import SaleLineDraw, WithdrawalLineDraw
from app.stock.domain.movement_order import MovementKey
from app.stock.domain.threshold import Threshold
from app.stock.domain.withdrawal import Withdrawal
from app.stock.domain.withdrawal_reason import ReasonName
from app.stock.domain.withdrawal_reason import WithdrawalReason as WithdrawalReasonEntity


class MoneyFormatReader(Protocol):
    """How the business shows money: its symbol and decimals, never the scale it stores
    amounts at (docs/adr/0055, docs/adr/0058). Built for one business."""

    def current(self) -> MoneyFormat: ...


class StockEntries(Protocol):
    """The stock entries of one business (docs/adr/0004): built for it, every
    statement filters on it, and it never commits (CODING_STANDARDS section 9) — the
    use case commits once, through `Transaction`. `add` and `save` write without
    committing and return the entry as stored, with its id."""

    def by_id(self, entry_id: int) -> StockEntry | None: ...

    def add(self, entry: StockEntry) -> StockEntry: ...

    def save(self, entry: StockEntry) -> StockEntry: ...

    def remove(self, entry_id: int) -> None: ...

    def for_varieties(self, variety_ids: Collection[int] | None) -> list[StockEntry]:
        """Every stock entry of this business; `None` for every variety, a set to
        narrow to just those (`read_stock`'s full sweep against `line_costs`'s own
        variety, ADR-0009's performance note)."""
        ...


class Draws(Protocol):
    """Sale-line draws on a variety's stock (CONTEXT.md: Draw), read only — a sale's
    own repository owns the write (docs/adr/0004). Built for one business."""

    def for_varieties(self, variety_ids: Collection[int] | None) -> list[SaleLineDraw]:
        """Every sale-line draw of this business; `None` for every variety, a set to
        narrow to just those."""
        ...


class WithdrawalDraws(Protocol):
    """Stock-withdrawal line draws on a variety's stock (CONTEXT.md: Draw, Stock
    withdrawal), read only. Built for one business."""

    def for_varieties(self, variety_ids: Collection[int] | None) -> list[WithdrawalLineDraw]:
        """Every withdrawal-line draw of this business; `None` for every variety, a set
        to narrow to just those."""
        ...


@dataclass(frozen=True)
class WithdrawalMovement:
    """One withdrawal as one variety's history shows it: the withdrawal's own date,
    recording instant and reason (its id and its current name), and that variety's grams
    summed over its lines in it (the same variety may sit on several lines)."""

    withdrawal_id: int
    withdrawn_on: date
    recorded_at: datetime
    reason_id: int
    reason_name: str
    quantity: Quantity


class Withdrawals(Protocol):
    """The stock withdrawals of one business (docs/adr/0004): built for it, every
    statement filters on it, and it never commits — the use case commits once, through
    `Transaction`. `add` and `replace` write without committing and return the
    withdrawal as stored; `replace` keeps `id` and `recorded_at` and swaps the lines."""

    def by_id(self, withdrawal_id: int) -> Withdrawal | None: ...

    def add(self, withdrawal: Withdrawal) -> Withdrawal: ...

    def replace(self, withdrawal: Withdrawal) -> Withdrawal: ...

    def remove(self, withdrawal_id: int) -> None: ...

    def movements_of(self, variety_id: int) -> list[WithdrawalMovement]:
        """The withdrawals of this business that touch `variety_id`, with that
        variety's summed grams in each."""
        ...


class Thresholds(Protocol):
    """A business's low-stock thresholds (CONTEXT.md: Low-stock threshold). Built for
    one business; never commits — the use case commits once, through `Transaction`.
    Turning a threshold off deletes its row rather than storing a null (`clear`)."""

    def get(self, variety_id: int) -> Threshold | None: ...

    def all(self) -> dict[int, Threshold]: ...

    def set(self, variety_id: int, threshold: Threshold) -> None: ...

    def clear(self, variety_id: int) -> None: ...


class VarietyCatalog(Protocol):
    """Whether a variety id belongs to this business, for a stock use case that takes
    one (docs/adr/0004). Built for one business; stock's application layer never
    imports `app.products` (CODING_STANDARDS section 1) — only its adapters do."""

    def exists(self, variety_id: int) -> bool:
        """The variety is this business's, archived or not."""
        ...

    def usable(self, variety_id: int) -> bool:
        """The variety is this business's and not archived: the only kind a new entry or
        threshold may be recorded against (docs/adr/0032)."""
        ...

    def archived_ids(self) -> list[int]:
        """The ids of this business's archived varieties, for the archived page's rows."""
        ...

    def units(self, variety_ids: Collection[int]) -> dict[int, Unit]:
        """The Unit of each of this business's varieties among `variety_ids`, archived
        included, in one query. An unknown or another business's id is left out of the
        answer; the method never raises."""
        ...

    def listed_ids(self) -> list[int]:
        """The ids of this business's unarchived varieties, for a use case that walks
        them all (`read_stock`'s per-variety rows) rather than looking one up at a time."""
        ...

    def names(self) -> dict[int, str]:
        """Every variety's name of this business by id, for an answer that names the
        varieties of a record's lines."""
        ...


@dataclass(frozen=True)
class ProductLabel:
    """What a movement's product is called, and whether it is archived now."""

    name: str
    archived: bool


class ProductLabels(Protocol):
    """The names of a business's products by variety id, for a read that shows them.
    Built for one business."""

    def labels(self, variety_ids: Collection[int]) -> dict[int, ProductLabel]:
        """Only the ids this business has, archived ones flagged. An id it does not have
        is left out; it never raises."""
        ...


class BusinessMovements(Protocol):
    """The stock movements (entries and withdrawals mixed) of one business, read only.
    Built for it, every statement filters on it, and it never writes or commits."""

    def page(self, before: MovementKey | None, limit: int) -> list[StockEntry | Withdrawal]:
        """At most `limit + 1` entries and at most `limit + 1` withdrawals of this
        business, each kind the first ones in the movement order that come strictly after
        `before` (`MovementKey.comes_after`; every row for `None`). Each withdrawal comes
        whole, its lines in position order. The kinds may come in any order: the use case
        merges them."""
        ...


class WithdrawalReasons(Protocol):
    """The withdrawal reasons of one business (docs/adr/0004): built for it, every
    statement filters on it, and it never commits — the use case commits once, through
    `Transaction`. `all` answers the list in order, by `(position, id)`."""

    def all(self) -> list[WithdrawalReasonEntity]: ...

    def get(self, reason_id: int) -> WithdrawalReasonEntity | None: ...

    def add(self, name: ReasonName, position: int) -> WithdrawalReasonEntity:
        """Writes without committing; raises `ReasonNameTaken` for a name the business
        already has (the unique constraint is the backstop)."""
        ...

    def save(self, reason: WithdrawalReasonEntity) -> WithdrawalReasonEntity: ...

    def reorder(self, reason_ids: list[int]) -> None:
        """Gives each id of this business the position of its index in `reason_ids`."""
        ...

    def count(self) -> int: ...

    def has_withdrawals(self, reason_id: int) -> bool:
        """A withdrawal of any date is filed under this reason of this business."""
        ...

    def remove(self, reason_id: int) -> bool:
        """One guarded DELETE: removes the reason only while the business keeps another
        one, and answers whether it removed it. Writes without committing. Raises
        `ReasonHasWithdrawals` when the foreign key refuses (the backstop)."""
        ...


class ReasonDefaults(Protocol):
    def for_language(self, language: Language) -> tuple[ReasonName, ...]:
        """The reasons a business opened in `language` starts with, in order, English
        for a language the copy has no catalog for."""
        ...

"""The `SaveKeys` port over SQLAlchemy, for one business (docs/adr/0004).

Every statement filters on that business. `hold` flushes what the session still has
pending before it looks at the key, so an error from another pending row surfaces as
itself and never as a key error; only a re-check that finds the key's row is a
`SaveKeyTaken`. It never commits and never rolls back: the caller owns the transaction.
"""

from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.sales.adapters.tables import SaleSaveKeyRow
from app.sales.application.errors import SaveKeyTaken
from app.sales.application.ports import HeldSaveKey
from app.sales.domain.save_key import SaveKey


class SaveKeyNotHeld(RuntimeError):
    """Internal: a Save key could not be written and nobody holds it. It has no code,
    is never mapped by a use case, and carries neither the key nor any content."""

    def __init__(self) -> None:
        super().__init__("save key not held")


class SqlSaveKeys:
    def __init__(self, session: Session, business_id: int) -> None:
        self._session = session
        self._business_id = business_id

    def find(self, key: SaveKey) -> HeldSaveKey | None:
        row = self._row_of(key)
        if row is None:
            return None
        return HeldSaveKey(
            fingerprint=row.content_fingerprint, answer=row.first_answer, sale_id=row.sale_id
        )

    def hold(self, key: SaveKey, fingerprint: str, sale_id: int, answer: str) -> None:
        # Outside any `try`, and before `find`: the session autoflushes, so a pending row
        # that breaks a constraint must fail here as itself, not inside the savepoint
        # below where it would pass for a lost race.
        self._session.flush()
        if self.find(key) is not None:
            raise SaveKeyTaken
        conflicted = False
        try:
            with self._session.begin_nested():
                self._session.add(
                    SaleSaveKeyRow(
                        business_id=self._business_id,
                        save_key=key.value,
                        content_fingerprint=fingerprint,
                        first_answer=answer,
                        sale_id=sale_id,
                    )
                )
                self._session.flush()
        except IntegrityError:
            conflicted = True
        except ValueError as exc:
            # The libsql driver (docs/adr/0016) hands SQLite's constraint errors over as a
            # bare `ValueError`; any other one is not this conflict and goes on as it was.
            if "constraint failed" not in str(exc):
                raise
            conflicted = True
        if conflicted:
            # Raised outside the `except`, so no driver message stays reachable. Only a
            # row found here makes it a taken key.
            if self._row_of(key) is not None:
                raise SaveKeyTaken from None
            raise SaveKeyNotHeld from None

    def _row_of(self, key: SaveKey) -> SaleSaveKeyRow | None:
        return self._session.scalar(
            select(SaleSaveKeyRow)
            .where(
                SaleSaveKeyRow.business_id == self._business_id,
                SaleSaveKeyRow.save_key == key.value,
            )
            .execution_options(populate_existing=True)
        )

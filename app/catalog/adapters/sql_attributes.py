"""The `CatalogAttributesRepository` port over `catalog_attribute`. Built for one
business; every statement filters on it. `put` is a single SQLite upsert on
`(business_id, variety_id)`, never a read followed by an insert (the plan's invariant):
the last write always wins, with no race between "does a row exist" and "write it".
"""

from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.dialects.sqlite import insert as sqlite_insert
from sqlalchemy.orm import Session

from app.catalog.adapters.tables import CatalogAttributeRow
from app.catalog.application.ports import Keep
from app.catalog.domain.attributes import CatalogAttributes, ProductDescription


class SqlCatalogAttributes:
    def __init__(self, session: Session, business_id: int) -> None:
        self._session = session
        self._business_id = business_id

    def all(self) -> dict[int, CatalogAttributes]:
        statement = select(CatalogAttributeRow).where(
            CatalogAttributeRow.business_id == self._business_id
        )
        return {row.variety_id: _attributes(row) for row in self._session.scalars(statement)}

    def put(
        self,
        variety_id: int,
        attributes: CatalogAttributes,
        description: ProductDescription | None | Keep,
    ) -> None:
        """Never reads `attributes.description`: the stored one comes from `description`
        alone. On `Keep` the upsert leaves the column out, so an update keeps the stored
        value and a new row stores `NULL`."""
        values: dict[str, object] = {
            "business_id": self._business_id,
            "variety_id": variety_id,
            "is_shown": attributes.shown,
            "emoji": attributes.emoji.value if attributes.emoji is not None else None,
            "indica_share": (
                attributes.indica_share.percent if attributes.indica_share is not None else None
            ),
            "aroma": attributes.aroma.text if attributes.aroma is not None else None,
        }
        if description is not Keep.KEEP:
            values["description"] = description.text if description is not None else None
        insert_statement = sqlite_insert(CatalogAttributeRow).values(**values)
        upsert_statement = insert_statement.on_conflict_do_update(
            index_elements=["business_id", "variety_id"],
            set_={
                column: insert_statement.excluded[column]
                for column in values
                if column not in ("business_id", "variety_id")
            },
        )
        self._session.execute(upsert_statement)
        self._session.flush()


def _attributes(row: CatalogAttributeRow) -> CatalogAttributes:
    return CatalogAttributes.of(
        shown=row.is_shown,
        emoji=row.emoji,
        indica_share=row.indica_share,
        aroma=row.aroma,
        description=row.description,
    )

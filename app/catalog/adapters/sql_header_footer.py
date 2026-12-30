"""The `CatalogHeaderFooterRepository` port over `catalog_header_footer`. Built for one
business; a business with no row is an integrity error (the plan's invariant: there is
no silent default — every business gets one row when it opens, through
`CatalogHeaderFooterOpening`). `find_language`, outside the port, is the exception: it
answers `None` for no row, and its caller decides what that means.
"""

from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.catalog.adapters.tables import CatalogHeaderFooterRow
from app.catalog.domain.header_footer import CatalogHeaderFooter, CatalogLanguageChoice


class SqlCatalogHeaderFooter:
    def __init__(self, session: Session, business_id: int) -> None:
        self._session = session
        self._business_id = business_id

    def get(self) -> CatalogHeaderFooter:
        row = self._row()
        assert row is not None, "every business has a catalog_header_footer row"
        return CatalogHeaderFooter.of(row.header, row.footer)

    def find_language(self) -> CatalogLanguageChoice | None:
        """The stored Catalog language, `None` only when the business has no row. A stored
        value outside the enum raises."""
        row = self._row()
        return None if row is None else CatalogLanguageChoice(row.catalog_language)

    def get_language(self) -> CatalogLanguageChoice:
        language = self.find_language()
        assert language is not None, "every business has a catalog_header_footer row"
        return language

    def put(
        self, header_footer: CatalogHeaderFooter, language: CatalogLanguageChoice | None
    ) -> None:
        row = self._row()
        assert row is not None, "every business has a catalog_header_footer row"
        # Resolved before any assignment: keeping a corrupt value raises with nothing
        # changed, and naming one replaces it without converting it.
        resolved = language if language is not None else CatalogLanguageChoice(row.catalog_language)
        row.catalog_language = resolved.value
        row.header = header_footer.header
        row.footer = header_footer.footer
        self._session.flush()

    def _row(self) -> CatalogHeaderFooterRow | None:
        statement = select(CatalogHeaderFooterRow).where(
            CatalogHeaderFooterRow.business_id == self._business_id
        )
        return self._session.scalar(statement)

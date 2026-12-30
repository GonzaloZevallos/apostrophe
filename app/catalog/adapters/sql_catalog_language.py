"""`CatalogLanguage` over `catalog_header_footer`: what the catalog's texts are written in.
The business's stored Catalog language is the only choice of a business that decides it:
`spanish` is Spanish, `english` is English, and the operator's forced language, when set,
replaces only that English (docs/adr/0050). The only place the catalog applies the forced
override.
"""

from __future__ import annotations

from sqlalchemy.orm import Session

from app.catalog.adapters.sql_header_footer import SqlCatalogHeaderFooter
from app.catalog.application.ports import CatalogTextLanguage
from app.catalog.domain.header_footer import CatalogLanguageChoice
from app.shared.language import ENGLISH, BusinessLanguage, Language, shown_language


class SqlCatalogLanguage:
    def __init__(self, session: Session, forced: Language | None) -> None:
        self._session = session
        self._forced = forced

    def language_of(self, business_id: int) -> CatalogTextLanguage:
        """Spanish for a stored Catalog language of `spanish`, whatever the forced language.
        For `english`, the forced language, else English. A business with no row, and so one
        that no longer exists, answers as `english` does. A stored value outside the enum
        raises `ValueError`."""
        stored = SqlCatalogHeaderFooter(self._session, business_id).find_language()
        if stored is CatalogLanguageChoice.SPANISH:
            return CatalogLanguageChoice.SPANISH
        return shown_language(BusinessLanguage(ENGLISH), self._forced)

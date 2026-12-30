"""`CatalogLanguage` over `catalog_header_footer` and `accounts`: what the catalog's texts
are written in. The business's stored Catalog language decides first: `spanish` is Spanish.
For `english`, the English layout's lines are in the operator's forced language when set,
else in the business's stored one (docs/adr/0050). The only catalog module that imports
`app.accounts`, and the only place the catalog applies the forced override.
"""

from __future__ import annotations

from sqlalchemy.orm import Session

from app.accounts.adapters.sql_accounts import SqlAccounts
from app.catalog.adapters.sql_header_footer import SqlCatalogHeaderFooter
from app.catalog.application.ports import CatalogTextLanguage
from app.catalog.domain.header_footer import CatalogLanguageChoice
from app.shared.language import ENGLISH, Language, shown_language


class SqlCatalogLanguage:
    def __init__(self, session: Session, forced: Language | None) -> None:
        self._session = session
        self._accounts = SqlAccounts(session)
        self._forced = forced

    def language_of(self, business_id: int) -> CatalogTextLanguage:
        """Spanish for a stored Catalog language of `spanish`, whatever the forced language;
        a stored value outside the enum raises `ValueError`. Else the forced or stored app
        language. A business that is gone answers English: its catalog is built from nothing
        and no stored language is substituted. A corrupt stored app language propagates
        (`StoredLanguageCorrupt`), as on every other screen."""
        stored = SqlCatalogHeaderFooter(self._session, business_id).find_language()
        if stored is CatalogLanguageChoice.SPANISH:
            return CatalogLanguageChoice.SPANISH
        business = self._accounts.business(business_id)
        if business is None:
            return ENGLISH
        return shown_language(business.language, self._forced)

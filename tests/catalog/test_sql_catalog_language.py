"""`SqlCatalogLanguage` on the class: what each stored Catalog language answers, with and
without the forced language. A business with no row, and one that does not exist, cannot be
reached over HTTP, so they are proved here. The businesses' stored app language is `de`
throughout: it has no part in any answer."""

from __future__ import annotations

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import text
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session

from app.accounts.adapters.tables import BusinessRow
from app.catalog.adapters.sql_catalog_language import SqlCatalogLanguage
from app.catalog.application.ports import CatalogTextLanguage
from app.catalog.domain.header_footer import CatalogLanguageChoice
from app.shared.language import ENGLISH, TEST_LOCALE, Language

MISSING_BUSINESS = 999

FORCED = pytest.mark.parametrize(
    ("forced", "english_answer"),
    [(None, ENGLISH), (TEST_LOCALE, TEST_LOCALE)],
    ids=["not forced", "forced"],
)


@pytest.fixture(autouse=True)
def _two_german_businesses(
    client: TestClient, other_client: TestClient, engine: Engine
) -> None:
    with Session(engine) as session:
        for business_id in (1, 2):
            session.get_one(BusinessRow, business_id).language = "de"
        session.commit()


def _store(engine: Engine, business_id: int, value: str | None) -> None:
    """`value` as the business's stored Catalog language; `None` removes its row."""
    statement = (
        "DELETE FROM catalog_header_footer WHERE business_id = :business_id"
        if value is None
        else "UPDATE catalog_header_footer SET catalog_language = :value "
        "WHERE business_id = :business_id"
    )
    with engine.begin() as connection:
        written = connection.execute(text(statement), {"value": value, "business_id": business_id})
        assert written.rowcount == 1


def _language_of(engine: Engine, forced: Language | None, business_id: int) -> CatalogTextLanguage:
    with Session(engine) as session:
        return SqlCatalogLanguage(session, forced).language_of(business_id)


@FORCED
@pytest.mark.parametrize("stored", [None, "english"], ids=["no row", "english"])
def test_no_row_and_english_answer_the_forced_language_or_english(
    engine: Engine, forced: Language | None, english_answer: Language, stored: str | None
) -> None:
    _store(engine, 1, stored)

    assert _language_of(engine, forced, 1) == english_answer


@FORCED
def test_spanish_answers_spanish_whatever_is_forced(
    engine: Engine, forced: Language | None, english_answer: Language
) -> None:
    _store(engine, 1, "spanish")

    assert _language_of(engine, forced, 1) is CatalogLanguageChoice.SPANISH


@FORCED
def test_an_unknown_value_is_refused_and_never_read_as_english(
    engine: Engine, forced: Language | None, english_answer: Language
) -> None:
    _store(engine, 1, "klingon")

    with pytest.raises(ValueError, match="'klingon' is not a valid CatalogLanguageChoice"):
        _language_of(engine, forced, 1)


@FORCED
def test_a_business_that_does_not_exist_answers_as_one_with_no_row(
    engine: Engine, forced: Language | None, english_answer: Language
) -> None:
    assert _language_of(engine, forced, MISSING_BUSINESS) == english_answer


@pytest.mark.parametrize(("first", "second"), [("english", "spanish"), ("spanish", "english")])
def test_each_business_is_answered_from_its_own_row(
    engine: Engine, first: str, second: str
) -> None:
    _store(engine, 1, first)
    _store(engine, 2, second)
    answers = {"english": ENGLISH, "spanish": CatalogLanguageChoice.SPANISH}

    assert _language_of(engine, None, 1) == answers[first]
    assert _language_of(engine, None, 2) == answers[second]

"""`place_of`: where in the app a failure happened, read from its traceback."""

from datetime import date

from app.db import make_engine
from app.error_records.application.place import place_of
from app.error_records.domain.record import ErrorRecord
from app.pinned_catalog.adapters.sql_due import SqlDueBusinesses
from app.pinned_catalog.application.sync_all import sync_all_published
from tests.conftest import NOW

TODAY = date(2026, 10, 2)
NO_APP_FRAME = "outside-app"


def _failure_inside_the_library_called_by_app() -> Exception:
    """The query fails inside SQLAlchemy, over a database that was never migrated, two
    `app.` frames deep."""
    engine = make_engine("sqlite://")
    try:
        sync_all_published(TODAY, SqlDueBusinesses(engine), lambda business_id: None)
    except Exception as failure:
        return failure
    finally:
        engine.dispose()
    raise AssertionError("the query did not fail")


def test_the_innermost_app_frame_is_the_place_without_a_line_number() -> None:
    place = place_of(_failure_inside_the_library_called_by_app())

    assert place == "app.pinned_catalog.adapters.sql_due.SqlDueBusinesses.due"
    ErrorRecord(NOW, "unknown", "OperationalError", place, "")


def _failure_outside_app() -> Exception:
    try:
        raise ValueError("boom")
    except ValueError as failure:
        return failure


def test_a_failure_with_no_app_frame_or_no_traceback_has_one_fixed_place() -> None:
    assert place_of(_failure_outside_app()) == NO_APP_FRAME
    assert place_of(ValueError("never raised")) == NO_APP_FRAME
    ErrorRecord(NOW, "unknown", "ValueError", NO_APP_FRAME, "")

"""A replaced or removed photo leaves no bytes in a pysqlite database file (`make_engine`
sets `secure_delete`). The control arm turns the pragma off and finds them there, so the
test would notice if nothing were overwriting them."""

from pathlib import Path

import pytest
from sqlalchemy.orm import Session

from app.db import make_engine
from app.migrations.runner import upgrade_to_head
from app.product_photo.adapters.sql_product_photos import SqlProductPhotos
from tests.product_photo.conftest import (
    MINE,
    add_product,
    keep_freed_bytes,
    markers_in_file,
    picture,
    seed_businesses,
    store,
)


@pytest.mark.parametrize("secure", [True, False], ids=["secure_delete", "control"])
@pytest.mark.parametrize("operation", ["replace", "remove"])
def test_the_old_bytes_are_overwritten(tmp_path: Path, operation: str, secure: bool) -> None:
    path = tmp_path / "erasure.db"
    engine = make_engine(f"sqlite:///{path}")
    if not secure:
        keep_freed_bytes(engine)
    upgrade_to_head(engine)
    seed_businesses(engine)
    with engine.connect() as connection:
        assert connection.exec_driver_sql("PRAGMA secure_delete").scalar() == int(secure)
    product = add_product(engine)
    # Large enough for overflow pages; the replacement fits in one page, so it cannot
    # happen to overwrite them.
    store(engine, product, picture("old", photo_size=200_000, thumbnail_size=12_000))
    assert markers_in_file(path, "old") == [True, True]

    if operation == "replace":
        store(engine, product, picture("new"))
    else:
        with Session(engine) as session:
            SqlProductPhotos(session, MINE).remove(product)
            session.commit()

    assert markers_in_file(path, "old") == [not secure, not secure]
    engine.dispose()

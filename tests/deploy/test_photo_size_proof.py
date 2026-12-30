"""The size proof: the daily copy still fits, and passes the drill, with four Businesses at
their photo limit (docs/product/daily-copy.md), through the real write, seal and drill code.

The photos are incompressible and at the byte limit. `business_logo` has no table yet, so
four random blobs in a filler table of this test stand for the logos. Before the copy is
taken the database is used with the limit full, because a snapshot also copies the pages a
replaced or removed photo left free.

A run shows the measured size with `-s`, and records it as `sealed_bytes`.
"""

from __future__ import annotations

import random
import shutil
import sqlite3
import time
from collections.abc import Callable
from contextlib import closing
from pathlib import Path

from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session

from app.accounts.adapters.tables import BusinessRow
from app.business_logo.domain.business_logo import MAX_LOGO_BYTES
from app.db import make_engine
from app.migrations.runner import upgrade_to_head
from app.product_photo.adapters.sql_product_photos import SqlProductPhotos
from app.product_photo.domain.photo import (
    MAX_PHOTOS_PER_BUSINESS,
    MAX_THUMBNAIL_BYTES,
    MAX_TOTAL_BYTES,
    ProductPhoto,
)
from scripts import drill
from scripts.backup_copy import seal, snapshot
from scripts.backup_repository import _MAX_BYTES
from tests.deploy.age_keys import _key
from tests.product_photo.conftest import add_product, store
from tests.product_photo.jpeg_segments import HUFFMAN, QUANT, frame, jpeg, scan_header

BUSINESSES = 4


def _incompressible(randomness: random.Random, width: int, height: int, size: int) -> bytes:
    """A JPEG of exactly `size` bytes whose scan data is random."""
    head = (QUANT, frame(width=width, height=height), HUFFMAN, scan_header())
    # No `FF` byte, so the rewriter reads no marker in the scan and keeps it as it is.
    scan = randomness.randbytes(size - len(jpeg(*head))).replace(b"\xff", b"\xfe")
    return jpeg(*head, scan)


def _photo(randomness: random.Random) -> ProductPhoto:
    """A photo and thumbnail that together take every byte a Product photo may take."""
    thumbnail = _incompressible(randomness, 256, 256, MAX_THUMBNAIL_BYTES)
    photo = _incompressible(randomness, 1600, 1200, MAX_TOTAL_BYTES - MAX_THUMBNAIL_BYTES)
    return ProductPhoto(photo, thumbnail)


def _remove(engine: Engine, product_id: int, business_id: int) -> None:
    with Session(engine) as session:
        SqlProductPhotos(session, business_id).remove(product_id)
        session.commit()


def _full_database(path: Path, randomness: random.Random) -> None:
    engine = make_engine(f"sqlite:///{path}")
    upgrade_to_head(engine)
    with Session(engine) as session:
        businesses = [BusinessRow(name=f"Business {n}", language="en") for n in range(BUSINESSES)]
        session.add_all(businesses)
        session.commit()
        ids = [business.id for business in businesses]
    products = {
        business: [add_product(engine, business) for _ in range(MAX_PHOTOS_PER_BUSINESS)]
        for business in ids
    }
    for business, mine in products.items():
        for product in mine:
            store(engine, product, _photo(randomness), business)

    with closing(sqlite3.connect(path)) as connection:
        connection.execute("CREATE TABLE logo_filler (data BLOB)")
        connection.executemany(
            "INSERT INTO logo_filler VALUES (?)",
            [(randomness.randbytes(MAX_LOGO_BYTES),) for _ in range(BUSINESSES)],
        )
        connection.commit()

    replaced, readded = ids[0], ids[1]
    for product in products[replaced]:
        store(engine, product, _photo(randomness), replaced)
    for product in products[readded]:
        _remove(engine, product, readded)
    for product in products[readded]:
        store(engine, product, _photo(randomness), readded)
    engine.dispose()


def test_a_copy_with_every_business_at_its_photo_limit_fits_and_passes_the_drill(
    tmp_path: Path, record_property: Callable[[str, object], None]
) -> None:
    large = tmp_path / "large"
    large.mkdir()
    try:
        live = large / "live.db"
        _full_database(live, random.Random(2326))
        copy = large / "copy.db"
        snapshot(live, copy, time.monotonic() + 30)
        counts = drill.row_counts(copy)
        assert counts["product_photo"] == BUSINESSES * MAX_PHOTOS_PER_BUSINESS
        key = _key(tmp_path)
        recipient_file = tmp_path / "recipient.txt"
        recipient_file.write_text(f"{key.recipient}\n")
        sealed = large / "copy.age"
        seal(copy, counts, sealed, recipient_file)

        size = sealed.stat().st_size
        record_property("sealed_bytes", size)
        print(f"sealed copy: {size} bytes, {_MAX_BYTES - size} under the limit")
        assert size < _MAX_BYTES
        assert drill.main([str(sealed), "--identity", str(key.identity_file)]) == 0
    finally:
        # pytest keeps old `tmp_path` directories.
        shutil.rmtree(large, ignore_errors=True)

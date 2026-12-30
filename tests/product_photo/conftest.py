"""Builders and stored-row reads the Product photo repository tests share, over real
database files migrated to head, on both file drivers (docs/adr/0016)."""

from collections.abc import Iterator
from datetime import UTC, datetime
from pathlib import Path

import pytest
from sqlalchemy import event, select, text
from sqlalchemy.engine import Engine
from sqlalchemy.engine.interfaces import DBAPIConnection
from sqlalchemy.orm import Session
from sqlalchemy.pool import ConnectionPoolEntry

from app.db import make_engine
from app.migrations.runner import upgrade_to_head
from app.product_photo.adapters.sql_product_photos import SqlProductPhotos
from app.product_photo.adapters.tables import ProductPhotoRow
from app.product_photo.domain.photo import ProductPhoto
from app.products.adapters.tables import ProductRow
from app.shared.unit import Unit
from tests.product_photo.jpeg_segments import HUFFMAN, QUANT, frame, jpeg, scan_header

MINE, THEIRS = 1, 2
ARCHIVED_AT = datetime(2026, 10, 6, 12, tzinfo=UTC)

StoredRow = tuple[int, int, str, str, bytes, bytes]


def seed_businesses(engine: Engine) -> None:
    with engine.begin() as connection:
        connection.execute(
            text(
                "INSERT INTO business (id, name, language)"
                " VALUES (1, 'Negocio', 'en'), (2, 'Otro', 'en')"
            )
        )


@pytest.fixture(params=["sqlite", "sqlite+libsql"])
def database(request: pytest.FixtureRequest, tmp_path: Path) -> Iterator[Engine]:
    engine = make_engine(f"{request.param}:///{tmp_path / 'photos.db'}")
    upgrade_to_head(engine)
    seed_businesses(engine)
    yield engine
    engine.dispose()


def _scan(marker: bytes, size: int) -> bytes:
    # No `FF` byte in a marker, so the rewriter keeps the scan data as it is.
    return marker * (size // len(marker))


def _image(side: int, scan: bytes) -> bytes:
    return jpeg(QUANT, frame(width=side, height=side), HUFFMAN, scan_header() + scan)


def picture(tag: str, *, photo_size: int = 64, thumbnail_size: int = 64) -> ProductPhoto:
    """A photo whose scan data repeats `PHOTO-<tag>;`, and its thumbnail `THUMB-<tag>;`."""
    return ProductPhoto(
        photo=_image(640, _scan(f"PHOTO-{tag};".encode(), photo_size)),
        thumbnail=_image(200, _scan(f"THUMB-{tag};".encode(), thumbnail_size)),
    )


def add_product(engine: Engine, business_id: int = MINE, *, archived: bool = False) -> int:
    with Session(engine) as session:
        row = ProductRow(
            business_id=business_id,
            name="",
            name_key="",
            unit=Unit.GRAM.value,
            archived_at=ARCHIVED_AT if archived else None,
        )
        session.add(row)
        session.flush()
        row.name = row.name_key = f"product {row.id}"
        session.commit()
        return row.id


def archive(engine: Engine, product_id: int) -> None:
    with Session(engine) as session:
        session.get_one(ProductRow, product_id).archived_at = ARCHIVED_AT
        session.commit()


def store(engine: Engine, product_id: int, photo: ProductPhoto, business_id: int = MINE) -> str:
    with Session(engine) as session:
        version = SqlProductPhotos(session, business_id).save(product_id, photo)
        session.commit()
        return version


def fill(engine: Engine, count: int, *, archived: int = 0) -> list[int]:
    """`count` Products of `MINE` with a photo each, the first `archived` of them then
    archived."""
    products = [add_product(engine) for _ in range(count)]
    for product_id in products:
        store(engine, product_id, picture("filler"))
    for product_id in products[:archived]:
        archive(engine, product_id)
    return products


def stored(engine: Engine) -> list[StoredRow]:
    row = ProductPhotoRow
    statement = select(
        row.business_id, row.variety_id, row.version, row.checksum, row.thumbnail, row.photo
    ).order_by(row.id)
    with Session(engine) as session:
        return [(b, v, ver, c, t, p) for b, v, ver, c, t, p in session.execute(statement)]


def keep_freed_bytes(engine: Engine) -> None:
    """The control arm of an erasure test: every connection of a pysqlite `engine` turns
    `secure_delete` back off, after `make_engine`'s own listener turned it on. Call it
    before the engine first connects."""

    def _off(dbapi_connection: DBAPIConnection, _record: ConnectionPoolEntry) -> None:
        dbapi_connection.execute("PRAGMA secure_delete=OFF")

    event.listen(engine, "connect", _off)


def markers_in_file(path: Path, tag: str) -> list[bool]:
    """Whether the photo's and the thumbnail's markers of `picture(tag)` are anywhere in
    the database file, or in a journal or write-ahead log left beside it."""
    beside = (path.with_name(f"{path.name}{suffix}") for suffix in ("", "-wal", "-journal"))
    content = b"".join(file.read_bytes() for file in beside if file.exists())
    return [f"{kind}-{tag};".encode() in content for kind in ("PHOTO", "THUMB")]

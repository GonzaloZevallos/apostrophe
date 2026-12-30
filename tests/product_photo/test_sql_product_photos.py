"""`SqlProductPhotos` over a migrated database file, on both drivers: what a save and a
remove store, what a read gives back and what is refused (docs/product/product-photo.md)."""

from collections.abc import Callable
from hashlib import sha256

import pytest
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session

from app.product_photo.adapters.sql_product_photos import SqlProductPhotos
from app.product_photo.application.errors import ArchivedProduct, UnknownProduct
from app.product_photo.domain.photo import (
    MAX_PHOTOS_PER_BUSINESS,
    PhotoLimitReached,
    PhotoNotFound,
    ProductPhoto,
)
from tests.product_photo.conftest import (
    MINE,
    THEIRS,
    add_product,
    archive,
    fill,
    picture,
    store,
    stored,
)

Operation = Callable[[SqlProductPhotos, int], object]
Refusal = tuple[type[Exception], str]

UNKNOWN: Refusal = (UnknownProduct, "no such product")
ARCHIVED: Refusal = (ArchivedProduct, "the product is archived")
FULL: Refusal = (
    PhotoLimitReached,
    "a business already has as many product photos as it is allowed",
)
NO_PHOTO: Refusal = (PhotoNotFound, "the product has no photo")


def save(photos: SqlProductPhotos, product_id: int) -> object:
    return photos.save(product_id, picture("new"))


def remove(photos: SqlProductPhotos, product_id: int) -> object:
    photos.remove(product_id)
    return None


def committed(
    engine: Engine, operation: Operation, product_id: int, business_id: int = MINE
) -> None:
    with Session(engine) as session:
        operation(SqlProductPhotos(session, business_id), product_id)
        session.commit()


def refusal(
    engine: Engine, operation: Operation, product_id: int, business_id: int = MINE
) -> Refusal:
    """What `operation` raises, after committing to show that it wrote nothing."""
    before = stored(engine)
    with Session(engine) as session:
        with pytest.raises((LookupError, ValueError)) as refused:
            operation(SqlProductPhotos(session, business_id), product_id)
        session.commit()
    assert stored(engine) == before
    return refused.type, str(refused.value)


def read(
    engine: Engine, product_id: int, version: str, business_id: int = MINE
) -> tuple[bytes | None, bytes | None]:
    with Session(engine) as session:
        photos = SqlProductPhotos(session, business_id)
        return photos.photo(product_id, version), photos.thumbnail(product_id, version)


def both(photo: ProductPhoto) -> tuple[bytes, bytes]:
    return photo.photo, photo.thumbnail


def test_a_photo_is_added_replaced_and_removed(database: Engine) -> None:
    product = add_product(database)
    first, second = picture("first"), picture("second")

    old = store(database, product, first)
    assert read(database, product, old) == both(first)

    new = store(database, product, second)
    assert read(database, product, old) == (None, None)
    assert read(database, product, new) == both(second)
    assert len(stored(database)) == 1

    committed(database, remove, product)
    assert read(database, product, new) == (None, None)
    assert stored(database) == []


def test_every_save_gives_a_new_version_and_the_checksum_of_what_is_stored(
    database: Engine,
) -> None:
    product = add_product(database)

    versions = [store(database, product, picture("same")) for _ in range(2)]

    assert versions[0] != versions[1]
    assert 0 < len(versions[1]) <= 64
    [(business, variety, version, checksum, thumbnail, photo)] = stored(database)
    assert (business, variety, version) == (MINE, product, versions[1])
    assert checksum == sha256(thumbnail + photo).hexdigest()


def test_the_65th_photo_is_stored_and_the_66th_is_refused(database: Engine) -> None:
    held = fill(database, MAX_PHOTOS_PER_BUSINESS - 1, archived=3)
    last, over = add_product(database), add_product(database)

    store(database, last, picture("last"))
    assert len(stored(database)) == MAX_PHOTOS_PER_BUSINESS
    assert refusal(database, save, over) == FULL

    replaced = picture("replaced")
    version = store(database, held[-1], replaced)
    assert read(database, held[-1], version) == both(replaced)
    store(database, add_product(database, THEIRS), picture("theirs"), THEIRS)
    assert len(stored(database)) == MAX_PHOTOS_PER_BUSINESS + 1


def test_an_archived_product_refuses_every_write_and_stays_readable(database: Engine) -> None:
    bare, held = add_product(database, archived=True), add_product(database)
    kept = picture("kept")
    version = store(database, held, kept)
    archive(database, held)

    assert refusal(database, save, bare) == ARCHIVED
    assert refusal(database, save, held) == ARCHIVED
    assert refusal(database, remove, held) == ARCHIVED
    assert read(database, held, version) == both(kept)


@pytest.mark.parametrize("operation", [save, remove])
def test_a_foreign_product_answers_like_an_unknown_one(
    database: Engine, operation: Operation
) -> None:
    theirs = add_product(database, THEIRS)
    version = store(database, theirs, picture("theirs"), THEIRS)

    assert refusal(database, operation, theirs) == UNKNOWN
    assert refusal(database, operation, theirs + 1) == UNKNOWN
    assert read(database, theirs, version) == (None, None)


def test_removing_a_photo_the_product_does_not_have_is_refused(database: Engine) -> None:
    assert refusal(database, remove, add_product(database)) == NO_PHOTO


def test_the_product_is_judged_before_its_photo_and_the_limit(database: Engine) -> None:
    fill(database, MAX_PHOTOS_PER_BUSINESS)
    archived = add_product(database, archived=True)
    foreign = add_product(database, THEIRS)
    foreign_and_archived = add_product(database, THEIRS, archived=True)

    for operation in (save, remove):
        assert refusal(database, operation, archived) == ARCHIVED
        assert refusal(database, operation, foreign) == UNKNOWN
        assert refusal(database, operation, foreign_and_archived) == UNKNOWN


@pytest.mark.parametrize("operation", [save, remove])
def test_a_write_that_is_rolled_back_leaves_what_was_there(
    database: Engine, operation: Operation
) -> None:
    held, bare = add_product(database), add_product(database)
    kept = picture("kept")
    version = store(database, held, kept)
    before = stored(database)

    with Session(database) as session:
        photos = SqlProductPhotos(session, MINE)
        replacement = operation(photos, held)
        added = photos.save(bare, picture("never"))
        session.rollback()

    assert stored(database) == before
    assert read(database, held, version) == both(kept)
    assert read(database, bare, added) == (None, None)
    if isinstance(replacement, str):
        assert read(database, held, replacement) == (None, None)

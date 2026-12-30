"""`SqlProductPhotoLeaving` over a migrated database file, on both drivers."""

from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session

from app.product_photo.adapters.leaving import SqlProductPhotoLeaving
from tests.product_photo.conftest import MINE, THEIRS, add_product, picture, store, stored


def test_only_this_products_photo_of_this_business_leaves(database: Engine) -> None:
    leaving, staying = add_product(database), add_product(database)
    theirs = add_product(database, THEIRS)
    store(database, leaving, picture("leaving"))
    store(database, staying, picture("staying"))
    store(database, theirs, picture("theirs"), THEIRS)
    before = stored(database)

    with Session(database) as session:
        SqlProductPhotoLeaving(session, MINE).leaving(theirs)
        SqlProductPhotoLeaving(session, MINE).leaving(leaving)
        session.commit()

    assert stored(database) == [row for row in before if row[1] != leaving]


def test_leaving_commits_nothing(database: Engine) -> None:
    product = add_product(database)
    store(database, product, picture("kept"))
    before = stored(database)

    with Session(database) as session:
        SqlProductPhotoLeaving(session, MINE).leaving(product)
        session.rollback()

    assert stored(database) == before

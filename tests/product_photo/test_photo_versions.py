"""`SqlPhotoVersions.versions_of` over real database files, on both drivers: what it
answers and the one statement it runs, which never reads the image bytes."""

from collections.abc import Sequence

from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session

from app.product_photo.adapters.photo_versions import SqlPhotoVersions
from tests.product_photo.conftest import MINE, THEIRS, add_product, picture, store
from tests.statement_log import captured_statements


def _read(
    database: Engine, product_ids: Sequence[int], business_id: int = MINE
) -> tuple[dict[int, str], list[tuple[str, object]]]:
    """What `versions_of` answers and each statement it ran, its whitespace flattened."""
    with Session(database) as session:
        session.connection()
        with captured_statements(database) as statements:
            found = SqlPhotoVersions(session, business_id).versions_of(product_ids)
    return dict(found), [(" ".join(sql.split()), parameters) for sql, parameters in statements]


def _the_query(ids: int) -> str:
    """The only statement allowed: two columns, of one Business, for the ids asked for."""
    marks = ", ".join("?" * ids)
    return (
        "SELECT product_photo.variety_id, product_photo.version FROM product_photo"
        f" WHERE product_photo.business_id = ? AND product_photo.variety_id IN ({marks})"
    )


def test_one_id_is_read_with_one_statement_over_two_columns(database: Engine) -> None:
    product_id = add_product(database)
    version = store(database, product_id, picture("one"))

    found, statements = _read(database, [product_id])

    assert found == {product_id: version}
    assert statements == [(_the_query(1), (MINE, product_id))]


def test_several_ids_are_read_with_one_statement_and_those_without_a_photo_are_left_out(
    database: Engine,
) -> None:
    first, bare, second = [add_product(database) for _ in range(3)]
    versions = {
        first: store(database, first, picture("first")),
        second: store(database, second, picture("second")),
    }

    found, statements = _read(database, [first, bare, second])

    assert found == versions
    assert statements == [(_the_query(3), (MINE, first, bare, second))]


def test_no_ids_read_nothing(database: Engine) -> None:
    found, statements = _read(database, [])

    assert found == {}
    assert statements == []


def test_another_businesss_product_gives_nothing(database: Engine) -> None:
    theirs = add_product(database, THEIRS)
    version = store(database, theirs, picture("theirs"), THEIRS)

    assert _read(database, [theirs])[0] == {}
    assert _read(database, [theirs], THEIRS)[0] == {theirs: version}

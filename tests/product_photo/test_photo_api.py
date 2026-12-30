"""The routes that serve and remove a stored Product photo (docs/product/product-photo.md).

No route saves a photo yet, so each one is put in place through the repository.
"""

import json
import secrets
import traceback
from dataclasses import dataclass, replace
from pathlib import Path

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import text
from sqlalchemy.engine import Engine
from sqlalchemy.exc import OperationalError
from sqlalchemy.orm import Session

from app.product_photo.adapters.sql_product_photos import SqlProductPhotos
from app.products.adapters.tables import ProductRow
from app.settings import Settings
from tests.conftest import SETTINGS
from tests.product_photo.conftest import archive, picture, store, stored


@pytest.fixture
def money_scale() -> int:
    """A photo carries no amount."""
    return 2


@pytest.fixture
def records_dir(tmp_path: Path) -> Path:
    return tmp_path / "records"


@pytest.fixture
def settings(records_dir: Path) -> Settings:
    return replace(SETTINGS, error_records_dir=records_dir)


@dataclass(frozen=True)
class Photographed:
    """A Product of the signed-in Business with a stored photo."""

    product_id: int
    business_id: int
    version: str
    photo: bytes
    thumbnail: bytes

    @property
    def addresses(self) -> tuple[str, str]:
        photo = f"/api/products/{self.product_id}/photo/{self.version}"
        return photo, f"{photo}/thumbnail"


def register(client: TestClient, name: str) -> int:
    registered = client.post("/api/products", json={"name": name})
    assert registered.status_code == 201, registered.text
    product_id: int = registered.json()["id"]
    return product_id


def put_photo(engine: Engine, product_id: int, tag: str) -> Photographed:
    with Session(engine) as session:
        business_id = session.get_one(ProductRow, product_id).business_id
    photo = picture(tag)
    version = store(engine, product_id, photo, business_id)
    return Photographed(product_id, business_id, version, photo.photo, photo.thumbnail)


@pytest.fixture
def mine(client: TestClient, engine: Engine) -> Photographed:
    return put_photo(engine, register(client, "24K Gold"), "mine")


def test_the_photo_is_served_as_stored_and_never_kept(
    client: TestClient, mine: Photographed
) -> None:
    address, _ = mine.addresses

    response = client.get(address)

    assert response.status_code == 200, response.text
    assert response.content == mine.photo
    assert response.headers["content-type"] == "image/jpeg"
    assert response.headers["cache-control"] == "private, no-store"


def test_the_thumbnail_is_served_as_stored_and_never_kept(
    client: TestClient, mine: Photographed
) -> None:
    _, address = mine.addresses

    response = client.get(address)

    assert response.status_code == 200, response.text
    assert response.content == mine.thumbnail
    assert response.headers["content-type"] == "image/jpeg"
    assert response.headers["cache-control"] == "private, no-store"


def assert_gone(client: TestClient, addresses: tuple[str, ...]) -> None:
    for address in addresses:
        response = client.get(address)
        assert response.status_code == 404, address
        assert response.json() == {
            "detail": "the product has no photo",
            "code": "product_photo.not_found",
        }


def test_an_archived_products_photo_is_still_served(
    client: TestClient, engine: Engine, mine: Photographed
) -> None:
    archive(engine, mine.product_id)

    photo, thumbnail = (client.get(address) for address in mine.addresses)

    assert (photo.status_code, photo.content) == (200, mine.photo)
    assert (thumbnail.status_code, thumbnail.content) == (200, mine.thumbnail)


def test_every_miss_of_a_read_is_the_same_answer(
    client: TestClient, engine: Engine, mine: Photographed, other_client: TestClient
) -> None:
    replaced = mine.version
    removed = put_photo(engine, register(client, "Removed"), "removed")
    with Session(engine) as session:
        SqlProductPhotos(session, removed.business_id).remove(removed.product_id)
        session.commit()
    current = put_photo(engine, mine.product_id, "newer")
    theirs = put_photo(engine, register(other_client, "Theirs"), "theirs")
    misses = [
        (mine.product_id, replaced),
        (removed.product_id, removed.version),
        (mine.product_id, secrets.token_urlsafe(32)),
        (mine.product_id, "x"),
        (mine.product_id, "%20"),
        (mine.product_id, "versión-ñ"),
        (999_999, current.version),
        (theirs.product_id, theirs.version),
    ]

    answers = [
        client.get(f"/api/products/{product_id}/photo/{version}{suffix}")
        for product_id, version in misses
        for suffix in ("", "/thumbnail")
    ]

    assert {answer.status_code for answer in answers} == {404}
    assert {answer.content for answer in answers} == {answers[0].content}
    assert answers[0].json() == {
        "detail": "the product has no photo",
        "code": "product_photo.not_found",
    }
    # Their photo is there: the miss was the Business, not an empty row.
    assert other_client.get(theirs.addresses[0]).content == theirs.photo


def photo_address(product_id: int) -> str:
    return f"/api/products/{product_id}/photo"


def test_a_removed_photo_is_gone_at_once(
    client: TestClient, engine: Engine, mine: Photographed
) -> None:
    kept = put_photo(engine, register(client, "Kept"), "kept")

    response = client.delete(photo_address(mine.product_id))

    assert response.status_code == 204, response.text
    assert_gone(client, mine.addresses)
    assert [row[1] for row in stored(engine)] == [kept.product_id]


def test_a_replaced_photo_is_gone_from_its_old_address_at_once(
    client: TestClient, engine: Engine, mine: Photographed
) -> None:
    current = put_photo(engine, mine.product_id, "newer")

    assert_gone(client, mine.addresses)
    assert client.get(current.addresses[0]).content == current.photo


def test_a_deleted_products_photo_is_gone_at_once(client: TestClient, mine: Photographed) -> None:
    deleted = client.delete(f"/api/products/{mine.product_id}")

    assert deleted.status_code == 204, deleted.text
    assert_gone(client, mine.addresses)


def test_a_second_remove_is_refused_as_no_photo(client: TestClient, mine: Photographed) -> None:
    assert client.delete(photo_address(mine.product_id)).status_code == 204

    response = client.delete(photo_address(mine.product_id))

    assert response.status_code == 404, response.text
    assert response.json() == {
        "detail": "the product has no photo",
        "code": "product_photo.not_found",
    }


def test_an_unknown_product_and_another_businesss_refuse_a_remove_alike(
    client: TestClient, engine: Engine, mine: Photographed, other_client: TestClient
) -> None:
    before = stored(engine)

    theirs = other_client.delete(photo_address(mine.product_id))
    unknown = client.delete(photo_address(999_999))

    assert theirs.status_code == unknown.status_code == 404
    assert theirs.content == unknown.content
    assert unknown.json() == {"detail": "no such product", "code": "variety.not_found"}
    assert stored(engine) == before


def test_an_archived_product_refuses_a_remove(
    client: TestClient, engine: Engine, mine: Photographed
) -> None:
    archive(engine, mine.product_id)
    before = stored(engine)

    response = client.delete(photo_address(mine.product_id))

    assert response.status_code == 404, response.text
    assert response.json() == {"detail": "the product is archived", "code": "variety.archived"}
    assert stored(engine) == before


@pytest.mark.parametrize(
    ("method", "suffix"), [("DELETE", ""), ("GET", "/v"), ("GET", "/v/thumbnail")]
)
def test_a_malformed_product_id_keeps_the_usual_validation_answer(
    client: TestClient, method: str, suffix: str
) -> None:
    response = client.request(method, f"/api/products/abc/photo{suffix}")

    assert response.status_code == 422, response.text
    assert response.json()["code"] == "RequestInvalid"


@pytest.mark.parametrize("suffix", ["", "/thumbnail"])
def test_the_schema_says_a_read_answers_a_jpeg_and_nothing_else(app: FastAPI, suffix: str) -> None:
    operation = app.openapi()["paths"][f"/api/products/{{product_id}}/photo/{{version}}{suffix}"]

    assert list(operation["get"]["responses"]["200"]["content"]) == ["image/jpeg"]


@pytest.mark.parametrize("suffix", ["", "/thumbnail"])
def test_a_failing_read_puts_the_version_in_no_exception_and_no_record(
    client: TestClient, engine: Engine, mine: Photographed, records_dir: Path, suffix: str
) -> None:
    with engine.begin() as connection:
        connection.execute(text("DROP TABLE product_photo"))

    with pytest.raises(OperationalError) as raised:
        client.get(mine.addresses[0] + suffix)

    printed = "".join(traceback.format_exception(raised.value))
    assert "no such table: product_photo" in printed
    assert mine.version not in printed
    [file] = records_dir.glob("errors-*.jsonl")
    [line] = file.read_text(encoding="ascii").splitlines()
    assert json.loads(line)["route"] == f"/api/products/{{product_id}}/photo/{{version}}{suffix}"
    assert mine.version not in line

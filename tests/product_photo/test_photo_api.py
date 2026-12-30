"""The routes that save, serve and remove a Product photo (docs/product/product-photo.md).

The tests of serving and removing put the photo in place through the repository.
"""

import asyncio
import base64
import json
import secrets
import traceback
from collections.abc import Iterator
from dataclasses import dataclass, replace
from pathlib import Path

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from httpx2 import Response
from sqlalchemy import text
from sqlalchemy.engine import Engine
from sqlalchemy.exc import OperationalError
from sqlalchemy.orm import Session
from starlette.types import Message, Scope

from app.product_photo.adapters.sql_product_photos import SqlProductPhotos
from app.products.adapters.tables import ProductRow
from app.settings import Settings
from tests.conftest import FRONT_HEADERS, SETTINGS
from tests.product_photo.conftest import archive, fill, picture, store, stored
from tests.product_photo.jpeg_segments import (
    APP1,
    COM,
    HUFFMAN,
    QUANT,
    SCAN,
    frame,
    jpeg,
    segment,
)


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


def encoded(data: bytes) -> str:
    return base64.b64encode(data).decode("ascii")


def body(photo: bytes, thumbnail: bytes) -> dict[str, str]:
    return {"photo": encoded(photo), "thumbnail": encoded(thumbnail)}


LOCATION = b"Exif\x00\x00GPS -34.6037,-58.3816"
NOTE = b"taken at home"


def with_metadata(*, side: int) -> tuple[bytes, bytes]:
    """A JPEG carrying a location and a comment, and the same one without them."""
    parts = (QUANT, frame(width=side, height=side), HUFFMAN, SCAN)
    return jpeg(segment(APP1, LOCATION), segment(COM, NOTE), *parts), jpeg(*parts)


def test_a_saved_photo_comes_back_through_both_reads_without_its_metadata(
    client: TestClient,
) -> None:
    product_id = register(client, "24K Gold")
    photo, clean_photo = with_metadata(side=640)
    thumbnail, clean_thumbnail = with_metadata(side=200)

    response = client.put(photo_address(product_id), json=body(photo, thumbnail))

    assert response.status_code == 200, response.text
    assert set(response.json()) == {"version"}
    address = f"{photo_address(product_id)}/{response.json()['version']}"
    assert client.get(address).content == clean_photo
    assert client.get(f"{address}/thumbnail").content == clean_thumbnail


def valid_body(tag: str = "new") -> dict[str, str]:
    image = picture(tag)
    return body(image.photo, image.thumbnail)


def image(width: int, height: int) -> bytes:
    return jpeg(QUANT, frame(width=width, height=height), HUFFMAN, SCAN)


NOT_AN_IMAGE = (
    422,
    {
        "detail": "a product photo must be a well-formed JPEG image",
        "code": "product_photo.not_an_image",
    },
)
TOO_BIG = (
    413,
    {
        "detail": "a product photo or its thumbnail is over a side or size limit",
        "code": "product_photo.too_big",
    },
)

_VALID = encoded(picture("new").photo)
UNUSABLE = {
    "junk characters": _VALID[:8] + "!*" + _VALID[8:],
    "too much padding": _VALID.rstrip("=") + "===",
    "no padding": encoded(image(10, 10) + b"x").rstrip("="),
    "non-ASCII text": "ñ" + _VALID,
    "not a JPEG": encoded(b"GIF89a"),
    "empty": "",
}


@pytest.mark.parametrize("field", ["photo", "thumbnail"])
@pytest.mark.parametrize("sent", list(UNUSABLE.values()), ids=list(UNUSABLE))
def test_an_unusable_field_is_refused_as_not_an_image(
    client: TestClient, engine: Engine, mine: Photographed, field: str, sent: str
) -> None:
    before = stored(engine)
    upload = valid_body() | {field: sent}

    response = client.put(photo_address(mine.product_id), json=upload)

    assert (response.status_code, response.json()) == NOT_AN_IMAGE
    assert stored(engine) == before


def test_a_thumbnail_that_is_not_square_is_refused_as_not_an_image(
    client: TestClient, engine: Engine, mine: Photographed
) -> None:
    before = stored(engine)

    response = client.put(
        photo_address(mine.product_id), json=body(image(640, 480), image(200, 199))
    )

    assert (response.status_code, response.json()) == NOT_AN_IMAGE
    assert stored(engine) == before


@pytest.mark.parametrize(
    ("photo", "thumbnail"),
    [(image(1601, 10), image(200, 200)), (image(640, 480), image(257, 257))],
    ids=["photo side", "thumbnail side"],
)
def test_an_image_over_its_limits_is_refused_as_too_big(
    client: TestClient, engine: Engine, mine: Photographed, photo: bytes, thumbnail: bytes
) -> None:
    before = stored(engine)

    response = client.put(photo_address(mine.product_id), json=body(photo, thumbnail))

    assert (response.status_code, response.json()) == TOO_BIG
    assert stored(engine) == before


def test_an_unusable_image_answers_before_an_unknown_product(client: TestClient) -> None:
    response = client.put(photo_address(999_999), json=valid_body() | {"photo": "!"})

    assert (response.status_code, response.json()) == NOT_AN_IMAGE


def test_an_unknown_product_and_another_businesss_refuse_a_save_alike(
    client: TestClient, engine: Engine, mine: Photographed, other_client: TestClient
) -> None:
    before = stored(engine)

    theirs = other_client.put(photo_address(mine.product_id), json=valid_body())
    unknown = client.put(photo_address(999_999), json=valid_body())

    assert theirs.status_code == unknown.status_code == 404
    assert theirs.content == unknown.content
    assert unknown.json() == {"detail": "no such product", "code": "variety.not_found"}
    assert stored(engine) == before


def test_an_archived_product_refuses_a_save(
    client: TestClient, engine: Engine, mine: Photographed
) -> None:
    archive(engine, mine.product_id)
    before = stored(engine)

    response = client.put(photo_address(mine.product_id), json=valid_body())

    assert response.status_code == 404, response.text
    assert response.json() == {"detail": "the product is archived", "code": "variety.archived"}
    assert stored(engine) == before


def test_the_66th_photo_is_refused_and_a_replacement_at_65_succeeds(
    client: TestClient, engine: Engine
) -> None:
    held = fill(engine, 65)
    one_more = register(client, "One more")
    before = stored(engine)

    refused = client.put(photo_address(one_more), json=valid_body())

    assert refused.status_code == 409, refused.text
    assert refused.json() == {
        "detail": "a business already has as many product photos as it is allowed",
        "code": "product_photo.limit_reached",
    }
    assert stored(engine) == before
    replaced = client.put(photo_address(held[0]), json=valid_body())
    assert replaced.status_code == 200, replaced.text


@pytest.mark.parametrize(
    "sent",
    [
        '{"photo": "SECRETSENT", "thumbnail": ',
        '{"thumbnail": "SECRETSENT"}',
        '{"photo": "SECRETSENT"}',
        '{"photo": 7311, "thumbnail": "SECRETSENT"}',
        '{"photo": "SECRETSENT", "thumbnail": null}',
        '["SECRETSENT"]',
    ],
)
def test_a_malformed_save_gets_the_usual_answer_without_what_was_sent(
    client: TestClient, engine: Engine, mine: Photographed, sent: str
) -> None:
    before = stored(engine)

    response = client.put(
        photo_address(mine.product_id),
        content=sent,
        headers={"Content-Type": "application/json"},
    )

    assert response.status_code == 422, response.text
    assert response.json()["code"] == "RequestInvalid"
    assert "SECRETSENT" not in response.text
    assert "7311" not in response.text
    assert stored(engine) == before


def test_an_identical_image_gets_a_new_version_and_the_replaced_one_is_gone(
    client: TestClient, mine: Photographed
) -> None:
    same = body(mine.photo, mine.thumbnail)

    first = client.put(photo_address(mine.product_id), json=same)
    assert first.status_code == 200, first.text
    assert_gone(client, mine.addresses)
    replaced = f"{photo_address(mine.product_id)}/{first.json()['version']}"
    second = client.put(photo_address(mine.product_id), json=same)

    assert second.status_code == 200, second.text
    assert second.json()["version"] not in (mine.version, first.json()["version"])
    assert_gone(client, (replaced, f"{replaced}/thumbnail"))


def padded_body(size: int) -> bytes:
    """A valid upload of exactly `size` bytes: JSON takes any trailing whitespace."""
    upload = json.dumps(valid_body()).encode("ascii")
    return upload + b" " * (size - len(upload))


def put_bytes(
    client: TestClient,
    product_id: int,
    content: bytes | Iterator[bytes],
    headers: dict[str, str] | None = None,
) -> Response:
    return client.put(
        photo_address(product_id),
        content=content,
        headers={"Content-Type": "application/json"} | (headers or {}),
    )


def test_a_body_exactly_at_the_limit_is_not_refused(
    client: TestClient, mine: Photographed
) -> None:
    response = put_bytes(client, mine.product_id, padded_body(460_800))

    assert response.status_code == 200, response.text


@pytest.mark.parametrize(
    "headers",
    [None, {"Content-Length": "10"}],
    ids=["true length", "false small length"],
)
def test_a_body_over_the_limit_is_refused_as_too_big(
    client: TestClient, engine: Engine, mine: Photographed, headers: dict[str, str] | None
) -> None:
    before = stored(engine)

    response = put_bytes(client, mine.product_id, padded_body(460_801), headers)

    assert (response.status_code, response.json()) == TOO_BIG
    assert stored(engine) == before


def test_a_body_over_the_limit_in_chunks_with_no_length_is_refused_as_too_big(
    client: TestClient, engine: Engine, mine: Photographed
) -> None:
    before = stored(engine)
    upload = padded_body(460_801)
    chunks = (upload[start : start + 1000] for start in range(0, len(upload), 1000))

    response = put_bytes(client, mine.product_id, chunks)

    assert "content-length" not in response.request.headers
    assert (response.status_code, response.json()) == TOO_BIG
    assert stored(engine) == before


def test_reading_stops_at_the_chunk_that_crosses_the_limit(app: FastAPI) -> None:
    requested = 0
    sent: list[Message] = []

    async def receive() -> Message:
        nonlocal requested
        requested += 1
        # Four chunks stay under the limit and the fifth crosses it.
        return {"type": "http.request", "body": b" " * 100_000, "more_body": requested < 20}

    async def send(message: Message) -> None:
        sent.append(message)

    headers = {"host": "testserver", "content-type": "application/json", **FRONT_HEADERS}
    scope: Scope = {
        "type": "http",
        "asgi": {"version": "3.0"},
        "http_version": "1.1",
        "method": "PUT",
        "scheme": "http",
        "path": "/api/products/1/photo",
        "raw_path": b"/api/products/1/photo",
        "query_string": b"",
        "root_path": "",
        "headers": [(name.lower().encode(), value.encode()) for name, value in headers.items()],
        "client": ("testclient", 50000),
        "server": ("testserver", 80),
    }

    asyncio.run(app(scope, receive, send))

    assert requested == 5
    assert sent[0]["status"] == 413
    assert json.loads(b"".join(m.get("body", b"") for m in sent[1:])) == TOO_BIG[1]

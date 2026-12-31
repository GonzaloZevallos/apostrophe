"""`photo_version` in the Product answers, through the HTTP API: the version of the
Product's current photo, or `null` when it has none."""

from collections.abc import Iterator
from dataclasses import replace
from pathlib import Path
from typing import Any

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from httpx2 import Response
from sqlalchemy import text
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session

from app.product_photo.adapters.sql_product_photos import SqlProductPhotos
from app.products.adapters.tables import ProductRow
from app.settings import Settings
from tests.conftest import SETTINGS
from tests.error_records.test_api_failures import assert_marked_500, kinds_places_routes
from tests.product_photo.conftest import picture, store
from tests.statement_log import captured_statements


@pytest.fixture
def records_dir(tmp_path: Path) -> Path:
    return tmp_path / "records"


@pytest.fixture
def settings(records_dir: Path) -> Settings:
    return replace(SETTINGS, error_records_dir=records_dir)


@pytest.fixture
def failing(app: FastAPI, client: TestClient) -> Iterator[TestClient]:
    """The signed-in client, answering a server error instead of raising it."""
    with TestClient(
        app, raise_server_exceptions=False, headers=dict(client.headers)
    ) as test_client:
        yield test_client


def _register(client: TestClient, name: str = "24K Gold") -> dict[str, Any]:
    registered = client.post("/api/products", json={"name": name})
    assert registered.status_code == 201, registered.text
    body: dict[str, Any] = registered.json()
    return body


def _business_of(engine: Engine, product_id: int) -> int:
    with Session(engine) as session:
        return session.get_one(ProductRow, product_id).business_id


def _give_photo(engine: Engine, product_id: int, tag: str = "first") -> str:
    """Stores a photo for the Product and answers its version."""
    return store(engine, product_id, picture(tag), _business_of(engine, product_id))


def _listed(client: TestClient, *, archived: bool = False) -> dict[int, str | None]:
    """`photo_version` by Product id, as the list answers it."""
    answer = client.get("/api/products", params={"archived": archived})
    assert answer.status_code == 200, answer.text
    return {product["id"]: product["photo_version"] for product in answer.json()}


def _one(client: TestClient, product_id: int) -> str | None:
    answer = client.get(f"/api/products/{product_id}")
    assert answer.status_code == 200, answer.text
    version: str | None = answer.json()["photo_version"]
    return version


def test_the_list_and_the_single_answer_give_the_version_or_null(
    client: TestClient, engine: Engine
) -> None:
    pictured = _register(client, "Pictured")["id"]
    bare = _register(client, "Bare")["id"]
    version = _give_photo(engine, pictured)

    assert _listed(client) == {pictured: version, bare: None}
    assert _one(client, pictured) == version
    assert _one(client, bare) is None


def test_edit_answers_the_version_the_photo_already_had(client: TestClient, engine: Engine) -> None:
    product_id = _register(client)["id"]
    version = _give_photo(engine, product_id)

    edited = client.patch(f"/api/products/{product_id}", json={"name": "Renamed"})

    assert edited.status_code == 200, edited.text
    assert edited.json()["photo_version"] == version


def test_archive_answers_the_version_the_photo_already_had(
    client: TestClient, engine: Engine
) -> None:
    product_id = _register(client)["id"]
    version = _give_photo(engine, product_id)

    archived = client.post(f"/api/products/{product_id}/archive")

    assert archived.status_code == 200, archived.text
    assert archived.json()["photo_version"] == version
    assert _listed(client, archived=True) == {product_id: version}
    assert _one(client, product_id) == version


def test_the_archived_list_gives_the_version_or_null(client: TestClient, engine: Engine) -> None:
    pictured = _register(client, "Pictured")["id"]
    bare = _register(client, "Bare")["id"]
    version = _give_photo(engine, pictured)
    for product_id in (pictured, bare):
        archived = client.post(f"/api/products/{product_id}/archive")
        assert archived.status_code == 200, archived.text

    assert _listed(client, archived=True) == {pictured: version, bare: None}


def test_restore_answers_the_version_the_photo_already_had(
    client: TestClient, engine: Engine
) -> None:
    product_id = _register(client)["id"]
    version = _give_photo(engine, product_id)
    archived = client.post(f"/api/products/{product_id}/archive")
    assert archived.status_code == 200, archived.text

    restored = client.post(f"/api/products/{product_id}/restore")

    assert restored.status_code == 200, restored.text
    assert restored.json()["photo_version"] == version


def test_create_answers_null(client: TestClient) -> None:
    assert _register(client)["photo_version"] is None


def test_a_replacement_changes_the_version_and_a_removal_gives_null(
    client: TestClient, engine: Engine
) -> None:
    product_id = _register(client)["id"]
    first = _give_photo(engine, product_id, "same")

    second = _give_photo(engine, product_id, "same")

    assert second != first
    assert _one(client, product_id) == second
    assert _listed(client) == {product_id: second}

    with Session(engine) as session:
        SqlProductPhotos(session, _business_of(engine, product_id)).remove(product_id)
        session.commit()

    assert _one(client, product_id) is None
    assert _listed(client) == {product_id: None}


def test_no_answer_carries_another_businesss_version(
    client: TestClient, other_client: TestClient, engine: Engine
) -> None:
    mine = _register(client)["id"]
    theirs = _register(other_client)["id"]
    my_version = _give_photo(engine, mine, "mine")
    their_version = _give_photo(engine, theirs, "theirs")

    assert _listed(client) == {mine: my_version}
    assert _listed(other_client) == {theirs: their_version}
    assert _one(client, mine) == my_version
    foreign = client.get(f"/api/products/{theirs}")
    assert foreign.status_code == 404
    assert their_version not in foreign.text
    for action, body in (("archive", None), ("restore", None)):
        refused = client.post(f"/api/products/{theirs}/{action}", json=body)
        assert refused.status_code == 404, refused.text
        assert their_version not in refused.text
    refused = client.patch(f"/api/products/{theirs}", json={"name": "Taken"})
    assert refused.status_code == 404, refused.text
    assert their_version not in refused.text

    archived = client.post(f"/api/products/{mine}/archive")
    assert archived.json()["photo_version"] == my_version
    assert _listed(client, archived=True) == {mine: my_version}
    assert _listed(other_client, archived=True) == {}


def _asking(
    engine: Engine, client: TestClient, method: str, url: str, **kwargs: Any
) -> tuple[Response, list[str]]:
    """The answer to one request, and the statements it ran that name `product_photo`."""
    with captured_statements(engine) as statements:
        answer = client.request(method, url, **kwargs)
    assert answer.status_code < 300, answer.text
    return answer, [sql for sql, _ in statements if "product_photo" in sql]


def _assert_read_without_bytes(on_photos: list[str]) -> None:
    assert len(on_photos) == 1, on_photos
    assert "product_photo.thumbnail" not in on_photos[0]
    assert "product_photo.photo" not in on_photos[0]


def test_each_answer_of_a_pictured_product_reads_photos_once_and_never_their_bytes(
    client: TestClient, engine: Engine
) -> None:
    product_id = _register(client)["id"]
    version = _give_photo(engine, product_id)
    url = f"/api/products/{product_id}"

    listed, on_photos = _asking(engine, client, "GET", "/api/products")
    _assert_read_without_bytes(on_photos)
    assert [p["photo_version"] for p in listed.json()] == [version]

    for method, path, body in (
        ("GET", url, None),
        ("PATCH", url, {"name": "Renamed"}),
        ("POST", f"{url}/archive", None),
    ):
        answer, on_photos = _asking(engine, client, method, path, json=body)
        _assert_read_without_bytes(on_photos)
        assert answer.json()["photo_version"] == version

    archived, on_photos = _asking(engine, client, "GET", "/api/products?archived=true")
    _assert_read_without_bytes(on_photos)
    assert [p["photo_version"] for p in archived.json()] == [version]

    restored, on_photos = _asking(engine, client, "POST", f"{url}/restore")
    _assert_read_without_bytes(on_photos)
    assert restored.json()["photo_version"] == version


def test_create_and_empty_lists_read_no_photo(client: TestClient, engine: Engine) -> None:
    for url in ("/api/products", "/api/products?archived=true"):
        answer, on_photos = _asking(engine, client, "GET", url)
        assert answer.json() == []
        assert on_photos == []

    created, on_photos = _asking(engine, client, "POST", "/api/products", json={"name": "Silver"})
    assert created.json()["photo_version"] is None
    assert on_photos == []


def _priced(client: TestClient, engine: Engine, name: str, *, pictured: bool) -> None:
    product_id = _register(client, name)["id"]
    priced = client.post(
        f"/api/products/{product_id}/prices",
        json={"effective_from": "2026-10-01", "list_price": 100},
    )
    assert priced.status_code == 201, priced.text
    if pictured:
        _give_photo(engine, product_id)


def test_the_list_costs_the_same_for_one_product_and_for_three(
    client: TestClient, engine: Engine
) -> None:
    def cost() -> tuple[int, int, int]:
        with captured_statements(engine) as statements:
            answer = client.get("/api/products")
        assert answer.status_code == 200, answer.text
        on_photos = [sql for sql, _ in statements if "product_photo" in sql]
        return len(answer.json()), len(on_photos), len(statements)

    _priced(client, engine, "First", pictured=True)
    products, photo_reads, total = cost()
    assert (products, photo_reads) == (1, 1)

    _priced(client, engine, "Second", pictured=True)
    _priced(client, engine, "Third", pictured=False)

    assert cost() == (3, 1, total)


def test_a_failed_version_read_fails_the_answer_and_leaves_an_error_record(
    client: TestClient, failing: TestClient, engine: Engine, records_dir: Path
) -> None:
    product_id = _register(client)["id"]
    # Every client is open by now: a `lifespan` that ran later would migrate again.
    with engine.begin() as connection:
        connection.execute(text("DROP TABLE product_photo"))

    assert_marked_500(failing.get("/api/products"))
    assert_marked_500(failing.post(f"/api/products/{product_id}/archive"))

    place = "app.product_photo.adapters.photo_versions.SqlPhotoVersions.versions_of"
    assert kinds_places_routes(records_dir) == [
        ("OperationalError", place, "/api/products"),
        ("OperationalError", place, "/api/products/{product_id}/archive"),
    ]
    # The use case had committed before the version was read.
    with Session(engine) as session:
        assert session.get_one(ProductRow, product_id).archived_at is not None

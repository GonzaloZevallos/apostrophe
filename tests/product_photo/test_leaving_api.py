"""Deleting a Product that has a photo, through the HTTP API, over a pysqlite file."""

from collections.abc import Iterator
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session

from app.db import make_engine
from app.products.adapters.tables import ProductRow
from tests.product_photo.conftest import (
    keep_freed_bytes,
    markers_in_file,
    picture,
    store,
    stored,
)


@pytest.fixture(params=[True, False], ids=["secure_delete", "control"])
def secure(request: pytest.FixtureRequest) -> bool:
    value: bool = request.param
    return value


@pytest.fixture
def path(tmp_path: Path) -> Path:
    return tmp_path / "api.db"


@pytest.fixture
def engine(path: Path, secure: bool) -> Iterator[Engine]:
    engine = make_engine(f"sqlite:///{path}")
    if not secure:
        keep_freed_bytes(engine)
    yield engine
    engine.dispose()


def test_deleting_a_product_takes_its_photo_with_it(
    client: TestClient, engine: Engine, path: Path, secure: bool
) -> None:
    registered = client.post("/api/products", json={"name": "24K Gold"})
    assert registered.status_code == 201, registered.text
    product_id: int = registered.json()["id"]
    with Session(engine) as session:
        business_id = session.get_one(ProductRow, product_id).business_id
    photo = picture("gone", photo_size=20_000, thumbnail_size=12_000)
    store(engine, product_id, photo, business_id)
    assert markers_in_file(path, "gone") == [True, True]

    response = client.delete(f"/api/products/{product_id}")

    assert response.status_code == 204, response.text
    assert stored(engine) == []
    with Session(engine) as session:
        # Gone, not archived.
        assert session.get(ProductRow, product_id) is None
    assert markers_in_file(path, "gone") == [not secure, not secure]

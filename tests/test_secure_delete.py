"""`make_engine` makes SQLite overwrite freed bytes (`PRAGMA secure_delete`) on pysqlite. A
listener prepended here turns the pragma off first, so the test fails without the app's one
even on a SQLite build that has it on by default."""

from pathlib import Path

import pytest
from sqlalchemy import event
from sqlalchemy.engine.interfaces import DBAPIConnection
from sqlalchemy.pool import ConnectionPoolEntry

from app.db import make_engine


def _turn_secure_delete_off(
    dbapi_connection: DBAPIConnection, _record: ConnectionPoolEntry
) -> None:
    dbapi_connection.execute("PRAGMA secure_delete=OFF")


@pytest.mark.parametrize("database", ["file", "in_memory"])
def test_a_pysqlite_connection_overwrites_freed_bytes(database: str, tmp_path: Path) -> None:
    url = f"sqlite:///{tmp_path / 'apostrophe.db'}" if database == "file" else "sqlite://"
    engine = make_engine(url)
    event.listen(engine, "connect", _turn_secure_delete_off, insert=True)

    with engine.connect() as connection:
        assert connection.exec_driver_sql("PRAGMA secure_delete").scalar_one() == 1

    engine.dispose()

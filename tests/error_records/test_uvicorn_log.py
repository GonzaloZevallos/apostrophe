"""What `uvicorn.error` says once `create_app` has filtered it: the class of a failure,
never its message."""

import logging
import threading
import time
import urllib.error
import urllib.request
from dataclasses import replace
from pathlib import Path

import pytest
import uvicorn
from fastapi import FastAPI

from app import main
from app.error_records.adapters.uvicorn_log import filter_server_log
from tests.conftest import NOW, SETTINGS, MovableClock
from tests.fakes.telegram import FakeTelegram

MARK = "Marked-Name +5491155550000"


def built(directory: Path) -> FastAPI:
    return main.create_app(
        replace(SETTINGS, error_records_dir=directory),
        telegram=FakeTelegram(),
        upkeep_ticker=False,
        clock=MovableClock(NOW),
    )


def logged(caplog: pytest.LogCaptureFixture) -> str:
    formatter = logging.Formatter()
    return "\n".join(formatter.format(r) for r in caplog.records if r.name == "uvicorn.error")


def test_a_real_server_logs_the_class_and_not_the_message(
    tmp_path: Path, caplog: pytest.LogCaptureFixture
) -> None:
    def fail() -> None:
        raise ValueError(MARK)

    def factory() -> FastAPI:
        app = built(tmp_path / "records")
        app.add_api_route("/__fails", fail)
        return app

    server = uvicorn.Server(uvicorn.Config(factory, factory=True, port=0, log_config=None))
    thread = threading.Thread(target=server.run)
    thread.start()
    try:
        deadline = time.monotonic() + 30
        while not server.started:
            assert thread.is_alive() and time.monotonic() < deadline, "the server did not start"
            time.sleep(0.01)
        port = server.servers[0].sockets[0].getsockname()[1]
        with pytest.raises(urllib.error.HTTPError) as answered:
            urllib.request.urlopen(f"http://127.0.0.1:{port}/__fails", timeout=10)
        assert answered.value.code == 500
    finally:
        server.should_exit = True
        thread.join(30)

    assert "the app raised an unexpected exception: ValueError" in logged(caplog)
    assert "Marked-Name" not in logged(caplog)
    assert "Traceback" not in logged(caplog)


def test_a_failed_start_logs_the_class_and_the_frames(
    tmp_path: Path, caplog: pytest.LogCaptureFixture, monkeypatch: pytest.MonkeyPatch
) -> None:
    def failing_migration(engine: object) -> None:
        raise ValueError(MARK)

    monkeypatch.setattr(main, "upgrade_to_head", failing_migration)
    config = uvicorn.Config(
        lambda: built(tmp_path / "records"), factory=True, port=0, log_config=None
    )

    with pytest.raises(SystemExit):
        uvicorn.Server(config).run()

    text = logged(caplog)
    assert "the app failed to start or stop: ValueError" in text
    line = failing_migration.__code__.co_firstlineno + 1
    assert f'File "{__file__}", line {line}, in failing_migration' in text
    assert "Marked-Name" not in text
    assert "raise ValueError" not in text
    assert "Application startup failed. Exiting." in text


@pytest.mark.parametrize(
    ("message", "args"),
    [
        (OSError(98, "address already in use"), ()),
        ("Cancel %s running task(s)", (2,)),
    ],
    ids=["a port in use", "arguments"],
)
def test_any_other_record_passes_unchanged(
    message: object, args: tuple[object, ...], caplog: pytest.LogCaptureFixture
) -> None:
    filter_server_log()

    logging.getLogger("uvicorn.error").error(message, *args)

    assert [(r.msg, r.args or ()) for r in caplog.records] == [(message, args)]


@pytest.mark.parametrize(
    ("message", "args", "expected"),
    [
        (
            f"Traceback (most recent call last):\n  {MARK}",
            (),
            "the app failed to start or stop",
        ),
        ("%s %s", (MARK,), "the app raised an unexpected exception"),
    ],
    ids=["traceback text with no live exception", "a record the filter cannot read"],
)
def test_only_the_fixed_text_is_left(
    message: str, args: tuple[object, ...], expected: str, caplog: pytest.LogCaptureFixture
) -> None:
    filter_server_log()

    logging.getLogger("uvicorn.error").error(message, *args)

    assert [r.getMessage() for r in caplog.records] == [expected]

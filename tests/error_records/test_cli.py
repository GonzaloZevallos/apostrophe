"""`scripts/list-errors.sh` at its `main` (docs/product/error-records.md, "Qué ve el
Operator"): what each outcome prints, on which stream and with which exit code."""

import os
import sys
from collections.abc import Callable, Iterator
from contextlib import redirect_stderr, redirect_stdout
from dataclasses import replace
from io import StringIO, TextIOWrapper
from pathlib import Path

import pytest

from app.error_records.adapters.cli import build_parser, main
from app.error_records.adapters.file_store import FileErrorRecordsReader
from app.error_records.application.list_errors import StoredRecords
from app.settings import DEFAULT_LOCALES_DIR, Settings
from app.shared.copy import OperatorText, operator_translator
from app.shared.language import ENGLISH, TEST_LOCALE
from tests.error_records.stored import line, store

SINCE_LINE = (
    "Records go back to {}. An error may have first happened before that. "
    "Times are in Argentina time.\n"
)
SINCE_KNOWN = SINCE_LINE.format("2026-12-01 09:00")
UNREADABLE = "Could not read the error records. This does not mean there were no errors.\n"
PARTIAL = "Some records could not be read, so the list and counts are incomplete.\n"
# Sample data that must never reach either stream.
MARKED = "Juana-1123456789"
DAMAGED = f"{{{MARKED}\n".encode("ascii")
ONE_GROUP = (
    "KeyError at app.stock.use_case · times: 1 · first 2026-12-02 09:00 · "
    "last 2026-12-02 09:00 · release abc1234 · route /api/stock\n"
)


@pytest.fixture(autouse=True)
def records(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Iterator[Path]:
    """The records directory the command is given: inside this test's own, not yet made."""
    for name in [name for name in os.environ if name.startswith("APOSTROPHE_")]:
        monkeypatch.delenv(name)
    directory = tmp_path / "records"
    monkeypatch.setenv("APOSTROPHE_SECRET_KEY", "cli-secret")
    monkeypatch.setenv("APOSTROPHE_ERROR_RECORDS_DIR", str(directory))
    monkeypatch.setenv("COLUMNS", "500")
    yield directory


def snapshot(directory: Path) -> dict[str, tuple[int, bytes]] | None:
    if not directory.exists():
        return None
    return {path.name: (path.stat().st_mtime_ns, path.read_bytes()) for path in directory.iterdir()}


@pytest.mark.parametrize(
    ("segments", "since", "code", "out", "err"),
    [
        pytest.param(
            [
                line(0, route="", release="unknown") + line(1, kind="ValueError", place="app.a"),
                line(5, route="", release="unknown"),
            ],
            "2026-12-01T12:00:00+00:00",
            0,
            SINCE_KNOWN
            + "KeyError at app.stock.use_case · times: 2 · first 2026-12-02 09:00 · "
            "last 2026-12-02 09:05 · release unknown · route none\n"
            "ValueError at app.a · times: 1 · first 2026-12-02 09:01 · "
            "last 2026-12-02 09:01 · release abc1234 · route /api/stock\n",
            "",
            id="list",
        ),
        pytest.param(
            [line() + DAMAGED],
            None,
            0,
            PARTIAL + SINCE_LINE.format("unknown") + ONE_GROUP,
            "",
            id="incomplete-list-of-unknown-since",
        ),
        pytest.param(
            [],
            "2026-12-01T12:00:00+00:00",
            0,
            "No errors recorded since 2026-12-01 09:00. Times are in Argentina time.\n",
            "",
            id="none",
        ),
        pytest.param(
            [DAMAGED],
            None,
            0,
            "Some records could not be read. The rest hold no errors.\n",
            "",
            id="only-damaged",
        ),
        pytest.param([], None, 1, "", UNREADABLE, id="empty-without-since"),
        pytest.param(None, None, 1, "", UNREADABLE, id="missing-directory"),
    ],
)
def test_each_outcome_prints_its_own_lines_and_changes_nothing(
    records: Path,
    capsys: pytest.CaptureFixture[str],
    segments: list[bytes] | None,
    since: str | None,
    code: int,
    out: str,
    err: str,
) -> None:
    if segments is not None:
        store(records, *segments, since=since)
    before = snapshot(records)

    assert main([]) == code

    assert tuple(capsys.readouterr()) == (out, err)
    assert snapshot(records) == before


def helped(capsys: pytest.CaptureFixture[str]) -> str:
    """What `--help` printed, with exit code 0 and nothing on stderr."""
    assert main(["--help"]) == 0
    shown, errors = capsys.readouterr()
    assert errors == ""
    return shown


def english(key: str, **data: str) -> str:
    return operator_translator(
        locales_dir=DEFAULT_LOCALES_DIR, operator_language=ENGLISH, forced_language=None
    )(key, **data)


def pseudo(key: str, **data: str) -> str:
    return operator_translator(
        locales_dir=DEFAULT_LOCALES_DIR, operator_language=ENGLISH, forced_language=TEST_LOCALE
    )(key, **data)


@pytest.mark.parametrize(
    ("env", "text"),
    [
        pytest.param({}, english, id="en"),
        pytest.param({"APOSTROPHE_FORCED_LANGUAGE": "en-XA"}, pseudo, id="en-XA"),
        pytest.param({"APOSTROPHE_SECRET_KEY": ""}, english, id="refused-settings"),
    ],
)
def test_help_is_the_argparse_frame_and_the_description(
    monkeypatch: pytest.MonkeyPatch,
    capsys: pytest.CaptureFixture[str],
    env: dict[str, str],
    text: Callable[[str], str],
) -> None:
    for name, value in env.items():
        monkeypatch.setenv(name, value)
    frame = build_parser(None).format_help().splitlines()
    expected = text("operator.errors.help")

    shown = helped(capsys).splitlines()

    assert [found for found in shown if found not in frame] == [expected]
    assert expected.startswith("⟦") == (text is pseudo)


@pytest.mark.parametrize(
    ("env", "refusal"),
    [
        pytest.param({"APOSTROPHE_SECRET_KEY": ""}, "MissingSetting", id="missing"),
        pytest.param({"APOSTROPHE_FORCED_LANGUAGE": "fr"}, "InvalidSetting", id="invalid"),
    ],
)
def test_refused_settings_print_only_the_class_name(
    monkeypatch: pytest.MonkeyPatch,
    capsys: pytest.CaptureFixture[str],
    env: dict[str, str],
    refusal: str,
) -> None:
    for name, value in env.items():
        monkeypatch.setenv(name, value)

    assert main([]) == 1

    assert tuple(capsys.readouterr()) == ("", f"refused: {refusal}\n")


@pytest.mark.parametrize("secret_key", ["cli-secret", ""], ids=["accepted", "refused"])
def test_a_usage_error_stays_argparses(
    monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str], secret_key: str
) -> None:
    monkeypatch.setenv("APOSTROPHE_SECRET_KEY", secret_key)

    with pytest.raises(SystemExit) as raised:
        main(["extra"])

    assert raised.value.code == 2
    shown, errors = capsys.readouterr()
    assert shown == ""
    assert errors.startswith("usage: list-errors.sh")


def fail_reading(monkeypatch: pytest.MonkeyPatch, failure: BaseException) -> None:
    def read(_reader: FileErrorRecordsReader) -> StoredRecords:
        raise failure

    monkeypatch.setattr(FileErrorRecordsReader, "read", read)


def refuse_to_render(monkeypatch: pytest.MonkeyPatch, *keys: str) -> None:
    class Refusing(OperatorText):
        def __init__(self, inner: OperatorText) -> None:
            self._inner = inner

        def __call__(self, key: str, **data: str) -> str:
            if key in keys:
                raise LookupError(MARKED)
            return self._inner(key, **data)

    translator = Settings.operator_translator
    monkeypatch.setattr(
        Settings, "operator_translator", lambda settings: Refusing(translator(settings))
    )


@pytest.mark.parametrize(
    ("failure", "unrendered", "err"),
    [
        pytest.param(RuntimeError(MARKED), (), UNREADABLE, id="exception"),
        pytest.param(KeyboardInterrupt(MARKED), (), UNREADABLE, id="base-exception"),
        pytest.param(
            RuntimeError(MARKED),
            ("operator.errors.unreadable",),
            "refused: RuntimeError\n",
            id="text-unrendered",
        ),
        pytest.param(
            RuntimeError(MARKED),
            ("operator.errors.unreadable", "operator.accounts.refused"),
            "refused: RuntimeError\n",
            id="no-text-renders",
        ),
    ],
)
def test_an_unexpected_failure_says_nothing_of_its_message(
    monkeypatch: pytest.MonkeyPatch,
    capsys: pytest.CaptureFixture[str],
    failure: BaseException,
    unrendered: tuple[str, ...],
    err: str,
) -> None:
    fail_reading(monkeypatch, failure)
    refuse_to_render(monkeypatch, *unrendered)

    assert main([]) == 1

    assert tuple(capsys.readouterr()) == ("", err)


def test_a_system_exit_while_reading_passes(monkeypatch: pytest.MonkeyPatch) -> None:
    fail_reading(monkeypatch, SystemExit(3))

    with pytest.raises(SystemExit) as raised:
        main([])

    assert raised.value.code == 3


def test_no_configured_directory_is_unreadable(
    monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    from_env = Settings.from_env
    monkeypatch.setattr(
        Settings, "from_env", lambda: replace(from_env(), error_records_dir=None)
    )

    assert main([]) == 1

    assert tuple(capsys.readouterr()) == ("", UNREADABLE)


def closed_pipe() -> TextIOWrapper:
    """A text stream over a real pipe that nobody reads any more."""
    read_end, write_end = os.pipe()
    os.close(read_end)
    return TextIOWrapper(open(write_end, "wb"), encoding="utf-8")


# More groups than the stream buffers, so the write itself fails and not only the flush.
LONG_LIST = b"".join(line(place=f"app.place_{number}") for number in range(300))


@pytest.mark.parametrize(
    ("stream", "segments", "argv", "env", "code"),
    [
        pytest.param("stdout", [LONG_LIST], [], {}, 0, id="long-list"),
        pytest.param("stdout", [line()], [], {}, 0, id="short-list"),
        pytest.param("stdout", [], ["--help"], {}, 0, id="help"),
        pytest.param("stdout", [], ["--help"], {"APOSTROPHE_SECRET_KEY": ""}, 0, id="refused-help"),
        pytest.param("stderr", None, [], {}, 1, id="unreadable"),
        pytest.param("stderr", [], [], {"APOSTROPHE_SECRET_KEY": ""}, 1, id="refused"),
    ],
)
def test_a_closed_pipe_adds_no_message_and_no_exit_code(
    records: Path,
    monkeypatch: pytest.MonkeyPatch,
    stream: str,
    segments: list[bytes] | None,
    argv: list[str],
    env: dict[str, str],
    code: int,
) -> None:
    if segments is not None:
        store(records, *segments)
    for name, value in env.items():
        monkeypatch.setenv(name, value)
    broken, other = closed_pipe(), StringIO()
    out, err = (broken, other) if stream == "stdout" else (other, broken)

    with redirect_stdout(out), redirect_stderr(err):
        assert main(argv) == code

    assert other.getvalue() == ""
    broken.close()  # Flushes what is still buffered: it must not raise.


class Full(StringIO):
    def write(self, _text: str) -> int:
        raise OSError(MARKED)


@pytest.mark.parametrize(
    ("stdout", "env", "unrendered", "argv", "err"),
    [
        pytest.param(Full(), {}, (), [], "refused: OSError\n", id="os-error"),
        pytest.param(
            Full(),
            {"APOSTROPHE_FORCED_LANGUAGE": "en-XA"},
            (),
            [],
            pseudo("operator.accounts.refused", name="OSError") + "\n",
            id="marked",
        ),
        pytest.param(
            Full(), {}, ("operator.accounts.refused",), [], "refused: OSError\n", id="literal"
        ),
        pytest.param(
            Full(), {"APOSTROPHE_SECRET_KEY": ""}, (), ["--help"], "refused: OSError\n", id="help"
        ),
        pytest.param(None, {}, (), [], "refused: AttributeError\n", id="no-stdout"),
    ],
)
def test_a_failed_write_is_refused_and_never_called_unreadable(
    records: Path,
    monkeypatch: pytest.MonkeyPatch,
    stdout: StringIO | None,
    env: dict[str, str],
    unrendered: tuple[str, ...],
    argv: list[str],
    err: str,
) -> None:
    store(records, line())
    for name, value in env.items():
        monkeypatch.setenv(name, value)
    refuse_to_render(monkeypatch, *unrendered)
    errors = StringIO()

    with redirect_stderr(errors):
        monkeypatch.setattr(sys, "stdout", stdout)
        assert main(argv) == 1

    assert errors.getvalue() == err

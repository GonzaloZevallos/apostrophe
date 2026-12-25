"""`scripts/list-errors.sh` (docs/product/error-records.md). It only reads, and renders all of it
before writing, outside the handler for a failed read. Of an exception it says only the class."""

import argparse
import os
import sys
from contextlib import redirect_stdout, suppress
from io import StringIO
from typing import TextIO

from app.clock import BUSINESS_TIMEZONE
from app.error_records.adapters.file_store import FileErrorRecordsReader
from app.error_records.application import list_errors as listing
from app.settings import DEFAULT_LOCALES_DIR, Settings
from app.shared.copy import OperatorText, operator_translator
from app.shared.language import ENGLISH

_TIME = "%Y-%m-%d %H:%M"  # The use case already made the times local: only format them.


def build_parser(text: OperatorText | None) -> argparse.ArgumentParser:
    description = None if text is None else text("operator.errors.help")
    return argparse.ArgumentParser(prog="list-errors.sh", description=description)


def main(argv: list[str] | None = None) -> int:
    try:
        settings = Settings.from_env()
        text = settings.operator_translator()
        parser = build_parser(text)
    except Exception as exc:
        return _refused_start(exc, argv)
    if (done := _parse(parser, argv, text)) is not None:
        return done
    try:
        lines, code = _outcome(settings, text)
    except SystemExit:
        raise
    except BaseException as exc:
        try:
            lines, code = [text("operator.errors.unreadable")], 1
        except Exception:
            return _refused(exc, text)
    # Outside the `try` above: a failed write is not a failed read.
    if code:
        _complain(lines[0])
        return code
    return _write("".join(f"{line}\n" for line in lines), text)


def _parse(
    parser: argparse.ArgumentParser, argv: list[str] | None, text: OperatorText | None
) -> int | None:
    """None to go on, or the exit code once the help is written. A usage error passes."""
    shown = StringIO()
    try:
        with redirect_stdout(shown):
            parser.parse_args(argv)
    except SystemExit as exc:
        if exc.code != 0:
            raise
        return _write(shown.getvalue(), text)
    return None


def _refused_start(exc: Exception, argv: list[str] | None) -> int:
    """Still parses, with the shipped English for the help, so `--help` and usage answer."""
    parser = build_parser(None)
    with suppress(Exception):
        english = operator_translator(
            locales_dir=DEFAULT_LOCALES_DIR, operator_language=ENGLISH, forced_language=None
        )
        parser = build_parser(english)
    done = _parse(parser, argv, None)
    return _refused(exc, None) if done is None else done


def _refused(exc: BaseException, text: OperatorText | None) -> int:
    """Never `str(exc)`. The English literal stands in for a line that cannot be rendered."""
    name = type(exc).__name__
    line = f"refused: {name}"
    if text is not None:
        with suppress(Exception):
            line = text("operator.accounts.refused", name=name)
    _complain(line)
    return 1


def _write(output: str, text: OperatorText | None) -> int:
    """The one way to stdout. A reader that closed the pipe keeps the outcome's exit code."""
    try:
        sys.stdout.write(output)
        sys.stdout.flush()
    except BrokenPipeError:
        _discard(sys.stdout)
    except Exception as exc:
        _discard(sys.stdout)
        return _refused(exc, text)
    return 0


def _complain(line: str) -> None:
    """The one way to stderr. A failure there is silent: there is nowhere to say it."""
    try:
        sys.stderr.write(f"{line}\n")
        sys.stderr.flush()
    except Exception:
        _discard(sys.stderr)


def _discard(stream: TextIO) -> None:
    """Sends the descriptor to `os.devnull`, so the flush at exit adds no message or code."""
    with suppress(Exception):  # No stream, or one with no descriptor: nothing to flush.
        descriptor = stream.fileno()
        os.dup2(os.open(os.devnull, os.O_WRONLY), descriptor)


def _outcome(settings: Settings, text: OperatorText) -> tuple[list[str], int]:
    directory = settings.error_records_dir
    listed: listing.ListedErrors = listing.Unreadable()
    if directory is not None:
        listed = listing.list_errors(FileErrorRecordsReader(directory), BUSINESS_TIMEZONE)
    match listed:
        case listing.Unreadable():
            return [text("operator.errors.unreadable")], 1
        case listing.OnlyDamagedLines():
            return [text("operator.errors.partial_empty")], 0
        case listing.NoErrorsSince(since):
            return [text("operator.errors.none", since=f"{since:{_TIME}}")], 0
        case listing.ErrorList(groups, since, is_incomplete):
            oldest = f"{since:{_TIME}}" if since else text("operator.errors.unknown_value")
            lines = [text("operator.errors.partial")] if is_incomplete else []
            lines.append(text("operator.errors.since", oldest=oldest))
            return lines + [_group_line(group, text) for group in groups], 0


def _group_line(group: listing.ErrorGroup, text: OperatorText) -> str:
    return text(
        "operator.errors.group_line",
        kind=group.kind,
        place=group.place,
        count=str(group.count),
        first_seen=f"{group.first_seen:{_TIME}}",
        last_seen=f"{group.last_seen:{_TIME}}",
        release=group.release,
        route=group.route or text("operator.errors.no_route"),
    )


if __name__ == "__main__":
    raise SystemExit(main())

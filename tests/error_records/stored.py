"""Writes Error records to disk the way the store lays them out, for the tests of
`list-errors` (the CLI and the operator-copy harness)."""

import json
from pathlib import Path

SINCE = "2026-12-01T12:00:00+00:00"


def line(
    minute: int = 0,
    *,
    kind: str = "KeyError",
    place: str = "app.stock.use_case",
    route: str = "/api/stock",
    release: str = "abc1234",
) -> bytes:
    """One stored record, at `12:<minute>` UTC on 2026-12-02."""
    fields = {
        "when": f"2026-12-02T12:{minute:02d}:00+00:00",
        "release": release,
        "kind": kind,
        "place": place,
        "route": route,
    }
    return (json.dumps(fields) + "\n").encode("ascii")


def store(directory: Path, *segments: bytes, since: str | None = SINCE) -> Path:
    """`directory` holding `segments` as `errors-000001.jsonl` and up, and `since`."""
    directory.mkdir(parents=True)
    for number, content in enumerate(segments, start=1):
        (directory / f"errors-{number:06d}.jsonl").write_bytes(content)
    if since is not None:
        (directory / "since").write_text(since, encoding="ascii")
    return directory

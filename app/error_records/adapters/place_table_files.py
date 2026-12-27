"""The `PlaceTables` port over the directory the front's build writes its place tables into
(`web/scripts/placeTables.ts`), one `<chunk file name>.json` per chunk. It only reads, and
nothing serves the directory."""

import json
from pathlib import Path

from app.error_records.domain.front_report import Frame
from app.error_records.domain.place_table import PlaceTable


class PlaceTableFiles:
    def __init__(self, directory: Path) -> None:
        self._directory = directory

    def table_for(self, frame: Frame) -> PlaceTable | None:
        # A `Frame`'s chunk is a plain `*.js` file name, so it cannot leave the directory.
        try:
            text = (self._directory / f"{frame.chunk}.json").read_text(encoding="utf-8")
        except FileNotFoundError:
            return None
        parsed = json.loads(text)
        return PlaceTable(parsed["places"], parsed["lines"])

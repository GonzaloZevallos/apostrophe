"""Rebuild a JPEG without its metadata (docs/product/product-photo.md).

One loop reads the file marker by marker up to the first EOI and writes out only what it
has parsed. Anything it cannot read refuses the whole file with `NotAnImage`.

- Kept: SOI, DQT, DHT, SOF0, SOF1, SOF2, DRI, SOS with its entropy-coded data, RSTn, EOI.
- Dropped: APPn and COM, also between scans, and whatever follows the first EOI.
- Refused: DNL and every other marker; stray bytes; input that ends before EOI.
- SOI is the first marker and appears once before EOI. `FF D8` inside a segment's
  declared length is payload, so it goes wherever its segment goes.
- Exactly one SOF, before the first SOS, with precision 8, a width and height above 0 and
  1 or 3 components (CMYK is refused). At least one SOS.
- Exact lengths: SOF is 8 + 3n; DRI is 4; an SOS header is 6 + 2n, with n from 1 to the
  SOF's component count; DQT and DHT tables consume their segment exactly. A DQT table
  has precision 0 or 1; a DHT table declares at most 256 symbols.
- In entropy-coded data, `FF 00` is data and RSTn belongs to the scan; any other marker
  ends it.
- Two or more `FF` before a marker are fill and only the last is kept; before `00` they
  are refused.

The image is never decoded. Dropping APPn also drops EXIF orientation, ICC profiles and
Adobe's APP14.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import ClassVar

_SOI = 0xD8
_EOI = 0xD9
_SOS = 0xDA
_DQT = 0xDB
_DHT = 0xC4
_DRI = 0xDD
_SOF = frozenset({0xC0, 0xC1, 0xC2})
_RST = frozenset(range(0xD0, 0xD8))
_APP_AND_COM = frozenset(range(0xE0, 0xF0)) | {0xFE}


class NotAnImage(ValueError):
    code: ClassVar[str] = "product_photo.not_an_image"

    def __init__(self) -> None:
        super().__init__("a product photo must be a well-formed JPEG image")


@dataclass(frozen=True)
class Jpeg:
    data: bytes
    width: int
    height: int


@dataclass(frozen=True)
class _Frame:
    width: int
    height: int
    components: int


def rewrite_jpeg(data: bytes) -> Jpeg:
    """`data` without its metadata, and the size its SOF declares."""
    marker, pos = _read_marker(data, 0)
    if marker != _SOI:
        raise NotAnImage()
    out = bytearray(data[pos - 2 : pos])
    frame: _Frame | None = None
    scanned = False
    while True:
        marker, pos = _read_marker(data, pos)
        if marker == _EOI:
            break
        end = _segment_end(data, pos)
        if marker in _APP_AND_COM:
            pos = end
            continue
        payload = data[pos + 2 : end]
        if marker in _SOF:
            if frame is not None:
                raise NotAnImage()
            frame = _read_frame(payload)
        elif marker == _SOS:
            if frame is None:
                raise NotAnImage()
            _check_scan_header(payload, frame.components)
            scanned = True
        elif marker == _DQT:
            _check_quantization_tables(payload)
        elif marker == _DHT:
            _check_huffman_tables(payload)
        elif marker != _DRI or len(payload) != 2:
            raise NotAnImage()
        # The marker's two bytes and its segment, all parsed above.
        out += data[pos - 2 : end]
        pos = _copy_entropy(data, end, out) if marker == _SOS else end
    if frame is None or not scanned:
        raise NotAnImage()
    out += data[pos - 2 : pos]
    return Jpeg(bytes(out), frame.width, frame.height)


def _skip_ff(data: bytes, pos: int) -> int:
    """The offset of the first byte from `pos` on that is not `FF`; it must exist."""
    while pos < len(data) and data[pos] == 0xFF:
        pos += 1
    if pos == len(data):
        raise NotAnImage()
    return pos


def _read_marker(data: bytes, pos: int) -> tuple[int, int]:
    """The marker that starts at `pos`, past any fill, and the offset after it."""
    code_at = _skip_ff(data, pos)
    if code_at == pos:
        raise NotAnImage()
    return data[code_at], code_at + 1


def _segment_end(data: bytes, pos: int) -> int:
    """Where the segment whose length field starts at `pos` ends, inside `data`."""
    if pos + 2 > len(data):
        raise NotAnImage()
    length = int.from_bytes(data[pos : pos + 2], "big")
    if length < 2 or pos + length > len(data):
        raise NotAnImage()
    return pos + length


def _read_frame(payload: bytes) -> _Frame:
    if len(payload) < 6:
        raise NotAnImage()
    precision, components = payload[0], payload[5]
    height = int.from_bytes(payload[1:3], "big")
    width = int.from_bytes(payload[3:5], "big")
    if precision != 8 or width == 0 or height == 0 or components not in (1, 3):
        raise NotAnImage()
    if len(payload) != 6 + 3 * components:
        raise NotAnImage()
    return _Frame(width, height, components)


def _check_scan_header(payload: bytes, frame_components: int) -> None:
    if not payload or not 1 <= payload[0] <= frame_components:
        raise NotAnImage()
    if len(payload) != 4 + 2 * payload[0]:
        raise NotAnImage()


def _check_quantization_tables(payload: bytes) -> None:
    pos = 0
    while pos < len(payload):
        precision = payload[pos] >> 4
        if precision > 1:
            raise NotAnImage()
        pos += 1 + 64 * (precision + 1)
    if pos != len(payload):
        raise NotAnImage()


def _check_huffman_tables(payload: bytes) -> None:
    pos = 0
    while pos < len(payload):
        counts = payload[pos + 1 : pos + 17]
        if len(counts) != 16 or sum(counts) > 256:
            raise NotAnImage()
        pos += 17 + sum(counts)
    if pos != len(payload):
        raise NotAnImage()


def _copy_entropy(data: bytes, pos: int, out: bytearray) -> int:
    """Append the scan data that starts at `pos` to `out`.

    Returns the offset of the last `FF` before the marker that ended the scan.
    """
    start = pos
    while True:
        found = data.find(b"\xff", pos)
        if found == -1:
            raise NotAnImage()
        code_at = _skip_ff(data, found)
        code = data[code_at]
        filled = code_at - found > 1
        if code == 0:
            if filled:
                raise NotAnImage()
        elif code in _RST:
            if filled:
                out += data[start:found]
                start = code_at - 1
        else:
            out += data[start:found]
            return code_at - 1
        pos = code_at + 1

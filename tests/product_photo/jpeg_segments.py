"""JPEG files built segment by segment, so that a test can break exactly one thing.

Nothing here decodes to a picture: the rewriter reads the structure, never the image.
"""

SOI = b"\xff\xd8"
EOI = b"\xff\xd9"

DQT, DHT, SOF0, SOF2, DRI, SOS = 0xDB, 0xC4, 0xC0, 0xC2, 0xDD, 0xDA
APP1, COM, DNL = 0xE1, 0xFE, 0xDC

# Scan data with a stuffed `FF 00` and a restart marker inside it.
ENTROPY = b"\x12\x34\xff\x00\x56\xff\xd0\x78\x9a"


def segment(marker: int, payload: bytes = b"", *, length: int | None = None) -> bytes:
    """One marker segment. `length` declares a false length."""
    declared = len(payload) + 2 if length is None else length
    return bytes((0xFF, marker)) + declared.to_bytes(2, "big") + payload


def dqt_table(precision: int = 0, table_id: int = 0) -> bytes:
    return bytes((precision << 4 | table_id,)) + b"\x01" * (64 * (precision + 1))


def dht_table(counts: tuple[int, ...] = (0, 2) + (0,) * 14) -> bytes:
    return b"\x00" + bytes(counts) + b"\x07" * sum(counts)


def frame(
    marker: int = SOF0,
    *,
    width: int = 640,
    height: int = 480,
    components: int = 3,
    precision: int = 8,
) -> bytes:
    size = height.to_bytes(2, "big") + width.to_bytes(2, "big")
    specs = b"".join(bytes((index + 1, 0x11, 0)) for index in range(components))
    return segment(marker, bytes((precision,)) + size + bytes((components,)) + specs)


def scan_header(components: int = 3) -> bytes:
    specs = b"".join(bytes((index + 1, 0)) for index in range(components))
    return segment(SOS, bytes((components,)) + specs + b"\x00\x3f\x00")


def jpeg(*parts: bytes) -> bytes:
    return SOI + b"".join(parts) + EOI


QUANT = segment(DQT, dqt_table())
HUFFMAN = segment(DHT, dht_table())
RESTART = segment(DRI, b"\x00\x04")
SCAN = scan_header() + ENTROPY

BASELINE_PARTS = (QUANT, frame(), HUFFMAN, RESTART, SCAN)
BASELINE = jpeg(*BASELINE_PARTS)

# Two scans, each with a restart marker, and a comment between them that gets dropped.
PROGRESSIVE = jpeg(QUANT, frame(SOF2), HUFFMAN, SCAN, segment(COM, b"between scans"), HUFFMAN, SCAN)

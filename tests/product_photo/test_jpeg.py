import base64

import pytest

from app.product_photo.domain.jpeg import Jpeg, NotAnImage, rewrite_jpeg
from tests.product_photo.jpeg_segments import (
    APP1,
    BASELINE,
    BASELINE_PARTS,
    COM,
    DHT,
    DNL,
    DQT,
    DRI,
    EOI,
    HUFFMAN,
    PROGRESSIVE,
    QUANT,
    RESTART,
    SCAN,
    SOF0,
    SOF2,
    SOI,
    SOS,
    dht_table,
    dqt_table,
    frame,
    jpeg,
    scan_header,
    segment,
)

# A 24x16 noise canvas exported by the Chromium of the repo's Playwright
# (web/node_modules/playwright, `chromium.launch()`), with this run in `page.evaluate`:
#   canvas 24x16; context.createImageData(24, 16); seed = 1; for every byte i of the pixels,
#   seed = (seed * 75 + 74) % 65537 and pixel[i] = i % 4 == 3 ? 255 : seed & 255;
#   context.putImageData(image, 0, 0); canvas.toDataURL("image/jpeg", 0.9)
REAL = base64.b64decode(
    "/9j/4AAQSkZJRgABAQAAAQABAAD/4gHYSUNDX1BST0ZJTEUAAQEAAAHIAAAAAAQwAABtbnRyUkdCIFhZWiAH4AABAAEAAA"
    "AAAABhY3NwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQAA9tYAAQAAAADTLQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA"
    "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAlkZXNjAAAA8AAAACRyWFlaAAABFAAAABRnWFlaAAABKAAAABRiWFlaAA"
    "ABPAAAABR3dHB0AAABUAAAABRyVFJDAAABZAAAAChnVFJDAAABZAAAAChiVFJDAAABZAAAAChjcHJ0AAABjAAAADxtbHVj"
    "AAAAAAAAAAEAAAAMZW5VUwAAAAgAAAAcAHMAUgBHAEJYWVogAAAAAAAAb6IAADj1AAADkFhZWiAAAAAAAABimQAAt4UAAB"
    "jaWFlaIAAAAAAAACSgAAAPhAAAts9YWVogAAAAAAAA9tYAAQAAAADTLXBhcmEAAAAAAAQAAAACZmYAAPKnAAANWQAAE9AA"
    "AApbAAAAAAAAAABtbHVjAAAAAAAAAAEAAAAMZW5VUwAAACAAAAAcAEcAbwBvAGcAbABlACAASQBuAGMALgAgADIAMAAxAD"
    "b/2wBDAAMCAgMCAgMDAwMEAwMEBQgFBQQEBQoHBwYIDAoMDAsKCwsNDhIQDQ4RDgsLEBYQERMUFRUVDA8XGBYUGBIUFRT/"
    "2wBDAQMEBAUEBQkFBQkUDQsNFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBT/wA"
    "ARCAAQABgDASIAAhEBAxEB/8QAGAAAAgMAAAAAAAAAAAAAAAAAAAUBBAb/xAAhEAACAwACAgIDAAAAAAAAAAACAwEEBRES"
    "BhMAFBYiI//EABYBAQEBAAAAAAAAAAAAAAAAAAMEBv/EACIRAQEAAgEDBAMAAAAAAAAAAAECAxEiBBIhADFBQhMyUf/aAA"
    "wDAQACEQMRAD8AXeQWquraRO+/T3ampnHV71zBmi1cCpi+9lbDn1iRKMGrHscxMAJQ41gyr+fo+3d3109Rsiq1YdjXHAFk"
    "OykKqmMTEOCGV2Sj7DRKHjKpL9pXEW59m07x7xjDqLz0qQKLddrYBVZkytR2FyM9OwQd/lYTMlCT59kQHXIfkVZmfS0bS6"
    "+vs3l2LiNGrp1zaLhFbEg2wSZmeTEhGZk4k5KIMz6MkmL6jpTJgkdbHV0OtVvaMzI6F+R07GWfS4ax5T8VL3P7apO3i+Cl"
    "Gd8kOI+AElqX+ttZGtU1dzCvDj3My5xaivX7JYtf9mKdAgIOA1skZMFuYM2iiIBUctPkeP8Aj+HQwk7OhuIHUc6a2msVpa"
    "7P5aSirpInpmR4fAs9kSuAY2Tkl8x8PlWIwHdGHPMyP3CnaDXJil1Shv6kvlV9ZnrcJlydlS8d+2agf4gRT5Adqb+A9j//"
    "2Q=="
)


def test_a_baseline_file_passes_with_the_size_its_sof_declares() -> None:
    assert rewrite_jpeg(BASELINE) == Jpeg(data=BASELINE, width=640, height=480)


def test_location_comment_and_trailing_bytes_are_removed() -> None:
    exif = segment(APP1, b"Exif\x00\x00GPS 34.6037 S 58.3816 W")
    comment = segment(COM, b"taken at home")
    data = SOI + exif + comment + b"".join(BASELINE_PARTS) + EOI + b"GPS 34.6037 S"

    assert rewrite_jpeg(data).data == jpeg(*BASELINE_PARTS)


def test_a_second_jpeg_after_the_end_of_image_is_dropped() -> None:
    assert rewrite_jpeg(BASELINE + BASELINE).data == BASELINE


def test_a_progressive_file_loses_what_sits_between_scans_and_keeps_every_scan() -> None:
    parts = (QUANT, frame(SOF2), HUFFMAN, SCAN)
    second = HUFFMAN + SCAN
    data = jpeg(*parts, segment(COM, b"between"), segment(APP1, b"Exif\x00\x00"), second)

    assert rewrite_jpeg(data) == Jpeg(data=jpeg(*parts, second), width=640, height=480)


def test_an_exif_thumbnail_goes_away_with_its_segment() -> None:
    thumbnail = segment(APP1, b"Exif\x00\x00" + BASELINE)

    assert rewrite_jpeg(jpeg(thumbnail, *BASELINE_PARTS)).data == BASELINE


def test_fill_bytes_are_reduced_to_one() -> None:
    scan = scan_header() + b"\x12\xff\xff\xff\xd0\x34"
    data = b"\xff\xff" + SOI + b"\xff" + QUANT + frame() + b"\xff\xff\xff" + scan + b"\xff" + EOI

    expected = jpeg(QUANT, frame(), scan_header() + b"\x12\xff\xd0\x34")
    assert rewrite_jpeg(data).data == expected


def test_empty_quantization_and_huffman_segments_are_kept() -> None:
    data = jpeg(segment(DQT), segment(DHT), *BASELINE_PARTS)

    assert rewrite_jpeg(data).data == data


@pytest.mark.parametrize(
    "data", [BASELINE, PROGRESSIVE, REAL], ids=["baseline", "progressive", "real"]
)
def test_rewriting_twice_gives_the_same_bytes_as_once(data: bytes) -> None:
    once = rewrite_jpeg(data)

    assert rewrite_jpeg(once.data) == once


def test_a_real_encoder_file_loses_its_app_segments_and_nothing_else() -> None:
    # APP0 (JFIF) at 2 and APP2 (ICC profile) at 20, each read from these very bytes.
    assert REAL[2:6] == b"\xff\xe0\x00\x10"
    assert REAL[20:24] == b"\xff\xe2\x01\xd8"
    assert REAL[632:634] == b"\xff\xc0"
    assert b"\xff\x00" in REAL[772:]

    assert rewrite_jpeg(REAL) == Jpeg(data=REAL[:2] + REAL[494:], width=24, height=16)


@pytest.mark.parametrize("data", [BASELINE, PROGRESSIVE], ids=["baseline", "progressive"])
def test_every_strict_prefix_is_refused(data: bytes) -> None:
    for end in range(len(data)):
        with pytest.raises(NotAnImage):
            rewrite_jpeg(data[:end])


def with_frame(sof: bytes) -> bytes:
    """The baseline file with `sof` in place of its SOF."""
    return jpeg(QUANT, sof, HUFFMAN, RESTART, SCAN)


def with_extra(extra: bytes) -> bytes:
    """The baseline file with `extra` between its first two segments."""
    return jpeg(QUANT, extra, *BASELINE_PARTS[1:])


REFUSED = {
    "png": b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR",
    "empty": b"",
    "cmyk": with_frame(frame(components=4)),
    "dnl": jpeg(*BASELINE_PARTS, segment(DNL, b"\x01\xe0")),
    "disallowed-marker-dac": with_extra(segment(0xCC, b"\x00\x00")),
    "first-marker-not-soi": b"\xff\xd0" + b"".join(BASELINE_PARTS) + EOI,
    "stray-bytes-before-soi": b"\x00" + BASELINE,
    "second-soi-between-segments": with_extra(SOI),
    "second-soi-inside-a-scan": jpeg(*BASELINE_PARTS, SOI),
    "second-sof-before-sos": with_extra(frame(width=700)),
    "second-sof-between-scans": jpeg(QUANT, frame(SOF2), HUFFMAN, SCAN, frame(SOF2), SCAN),
    "no-sof-before-sos": jpeg(QUANT, HUFFMAN, RESTART, SCAN),
    "no-sos": jpeg(QUANT, frame(), HUFFMAN, RESTART),
    "sof-precision": with_frame(frame(precision=12)),
    "sof-zero-width": with_frame(frame(width=0)),
    "sof-zero-height": with_frame(frame(height=0)),
    "sof-length": with_frame(segment(SOF0, frame()[4:] + b"\x00")),
    "dri-length": with_extra(segment(DRI, b"\x00\x04\x00")),
    "sos-header-length": jpeg(QUANT, frame(), segment(SOS, scan_header()[4:] + b"\x00")),
    "sos-no-components": jpeg(QUANT, frame(), scan_header(0)),
    "sos-more-components-than-sof": jpeg(QUANT, frame(components=1), scan_header(3)),
    "dqt-precision": with_extra(segment(DQT, b"\x20" + b"\x01" * 192)),
    "dqt-bytes-left-over": with_extra(segment(DQT, dqt_table() + b"\x00")),
    "dqt-table-cut-short": with_extra(segment(DQT, dqt_table()[:-1])),
    "dht-bytes-left-over": with_extra(segment(DHT, dht_table() + b"\x00")),
    "dht-table-cut-short": with_extra(segment(DHT, dht_table()[:-1])),
    "dht-counts-above-256": with_extra(segment(DHT, dht_table((200, 57) + (0,) * 14))),
    "segment-length-below-2": with_extra(segment(COM, length=1)),
    "segment-longer-than-the-file": with_extra(segment(COM, b"abc", length=0xFFFF)),
    "fill-then-00-in-a-scan": jpeg(*BASELINE_PARTS, b"\xff\xff\x00\x12"),
    "rst-outside-a-scan": with_extra(b"\xff\xd0"),
    "stray-bytes-between-segments": with_extra(b"\x12\x34"),
    "stray-bytes-after-a-dropped-segment-between-scans": jpeg(
        QUANT, frame(SOF2), HUFFMAN, SCAN, segment(COM, b"x"), b"\x12\x34", SCAN
    ),
}


@pytest.mark.parametrize("data", list(REFUSED.values()), ids=list(REFUSED))
def test_a_file_that_breaks_a_rule_is_refused(data: bytes) -> None:
    with pytest.raises(NotAnImage) as refusal:
        rewrite_jpeg(data)

    assert refusal.value.code == "product_photo.not_an_image"
    assert str(refusal.value) == "a product photo must be a well-formed JPEG image"

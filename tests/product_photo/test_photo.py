import pytest

from app.product_photo.domain.jpeg import NotAnImage
from app.product_photo.domain.photo import (
    PhotoLimitReached,
    PhotoNotFound,
    PhotoTooBig,
    ProductPhoto,
)
from tests.product_photo.jpeg_segments import (
    APP1,
    COM,
    EOI,
    HUFFMAN,
    QUANT,
    SOI,
    frame,
    jpeg,
    scan_header,
    segment,
)


def sized(width: int, height: int, size: int | None = None) -> bytes:
    """A JPEG without metadata of `width` x `height`, exactly `size` bytes long if given.

    The bytes are added to the scan data: the rewriter would drop an APP or COM segment.
    """
    parts = (QUANT, frame(width=width, height=height), HUFFMAN, scan_header())
    scan = 8 if size is None else size - len(jpeg(*parts))
    data = jpeg(*parts, b"\x11" * scan)
    assert size is None or len(data) == size
    return data


LOCATION = segment(APP1, b"Exif\x00\x00GPSLatitude -34.9011")
NOTE = segment(COM, b"taken at home")
PHOTO = sized(640, 480)
THUMBNAIL = sized(256, 256)


def with_metadata(data: bytes) -> bytes:
    """`data` with EXIF location, a comment and bytes after the end of the image."""
    return SOI + LOCATION + NOTE + data.removeprefix(SOI) + b"trailing" + EOI


def test_an_upload_loses_all_metadata_and_keeps_the_image_byte_for_byte() -> None:
    stored = ProductPhoto.from_upload(with_metadata(PHOTO), with_metadata(THUMBNAIL))

    assert stored.photo == PHOTO
    assert stored.thumbnail == THUMBNAIL


@pytest.mark.parametrize(
    ("photo", "thumbnail"),
    [
        (with_metadata(PHOTO), THUMBNAIL),
        (PHOTO, with_metadata(THUMBNAIL)),
        (bytearray(PHOTO), THUMBNAIL),
        (PHOTO, bytearray(THUMBNAIL)),
    ],
    ids=["photo metadata", "thumbnail metadata", "photo bytearray", "thumbnail bytearray"],
)
def test_building_the_value_directly_refuses_what_an_upload_would_not_store(
    photo: bytes, thumbnail: bytes
) -> None:
    with pytest.raises(NotAnImage) as refused:
        ProductPhoto(photo, thumbnail)

    assert refused.value.code == "product_photo.not_an_image"


@pytest.mark.parametrize(("width", "height"), [(256, 255), (255, 256)])
def test_a_thumbnail_that_is_not_square_is_not_an_image(width: int, height: int) -> None:
    with pytest.raises(NotAnImage) as refused:
        ProductPhoto.from_upload(PHOTO, sized(width, height))

    assert refused.value.code == "product_photo.not_an_image"


@pytest.mark.parametrize(("width", "height"), [(1600, 900), (900, 1600)])
def test_a_photo_with_its_long_side_at_the_limit_is_accepted(width: int, height: int) -> None:
    photo = sized(width, height)

    assert ProductPhoto(photo, THUMBNAIL).photo == photo


@pytest.mark.parametrize(("width", "height"), [(1601, 900), (900, 1601)])
def test_a_photo_with_its_long_side_over_the_limit_is_too_big(width: int, height: int) -> None:
    with pytest.raises(PhotoTooBig) as refused:
        ProductPhoto(sized(width, height), THUMBNAIL)

    assert refused.value.code == "product_photo.too_big"
    assert str(refused.value) == "a product photo or its thumbnail is over a side or size limit"


@pytest.mark.parametrize("side", [256, 1])
def test_a_square_thumbnail_up_to_the_side_limit_is_accepted(side: int) -> None:
    thumbnail = sized(side, side)

    assert ProductPhoto(PHOTO, thumbnail).thumbnail == thumbnail


def test_a_thumbnail_over_the_side_limit_is_too_big() -> None:
    with pytest.raises(PhotoTooBig):
        ProductPhoto(PHOTO, sized(257, 257))


def test_a_thumbnail_of_exactly_the_byte_limit_is_accepted() -> None:
    stored = ProductPhoto(PHOTO, sized(256, 256, 15_360))

    assert len(stored.thumbnail) == 15_360


def test_a_thumbnail_one_byte_over_the_byte_limit_is_too_big() -> None:
    with pytest.raises(PhotoTooBig):
        ProductPhoto(PHOTO, sized(256, 256, 15_361))


def test_a_photo_and_thumbnail_of_exactly_the_combined_limit_are_accepted() -> None:
    stored = ProductPhoto(sized(640, 480, 291_840), sized(256, 256, 15_360))

    assert (len(stored.photo), len(stored.thumbnail)) == (291_840, 15_360)


def test_a_photo_and_thumbnail_one_byte_over_the_combined_limit_are_too_big() -> None:
    with pytest.raises(PhotoTooBig):
        ProductPhoto(sized(640, 480, 291_841), sized(256, 256, 15_360))


@pytest.mark.parametrize("marker", [COM, APP1], ids=["comment", "APP1"])
@pytest.mark.parametrize(
    ("photo_size", "thumbnail_size", "over_in"),
    [(1_000, 15_360, "thumbnail"), (291_840, 15_360, "photo")],
    ids=["over the thumbnail limit", "over the combined limit"],
)
def test_an_upload_over_a_byte_limit_only_before_rewriting_is_accepted(
    marker: int, photo_size: int, thumbnail_size: int, over_in: str
) -> None:
    files = {"photo": sized(640, 480, photo_size), "thumbnail": sized(256, 256, thumbnail_size)}
    dirty = dict(files)
    dirty[over_in] = SOI + segment(marker, b"x" * 100) + files[over_in].removeprefix(SOI)

    stored = ProductPhoto.from_upload(dirty["photo"], dirty["thumbnail"])

    assert (stored.photo, stored.thumbnail) == (files["photo"], files["thumbnail"])


def test_a_thumbnail_of_300_by_200_is_not_an_image_rather_than_too_big() -> None:
    with pytest.raises(NotAnImage):
        ProductPhoto.from_upload(PHOTO, sized(300, 200, 15_361))


def test_both_files_are_checked_as_rewritten_before_any_limit() -> None:
    with pytest.raises(NotAnImage):
        ProductPhoto(sized(1601, 900), with_metadata(THUMBNAIL))


def test_the_checksum_is_the_sha256_of_the_thumbnail_followed_by_the_photo() -> None:
    assert PHOTO != THUMBNAIL

    stored = ProductPhoto(PHOTO, THUMBNAIL)

    assert stored.checksum == "91cbe03de608b4daccf4938bee5d56dec3c11b94ecb6e02681591b277b7f57ea"


@pytest.mark.parametrize(
    ("error", "code", "message"),
    [
        (
            PhotoLimitReached(),
            "product_photo.limit_reached",
            "a business already has as many product photos as it is allowed",
        ),
        (PhotoNotFound(), "product_photo.not_found", "the product has no photo"),
    ],
    ids=["limit reached", "not found"],
)
def test_the_refusals_of_the_later_routes_exist_with_their_codes(
    error: PhotoLimitReached | PhotoNotFound, code: str, message: str
) -> None:
    assert (error.code, str(error)) == (code, message)

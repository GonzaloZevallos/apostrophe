"""The front reads the limits of a Product photo from `web/src/photo/photoLimits.json`; the
constants of `app/product_photo/domain/photo.py` are the authority."""

import json
from pathlib import Path

import pytest

from app.product_photo.domain import photo

LIMITS = Path(__file__).resolve().parents[2] / "web" / "src" / "photo" / "photoLimits.json"


def assert_holds_the_domain_limits(path: Path) -> None:
    assert json.loads(path.read_text()) == {
        "maxPhotoSidePx": photo.MAX_PHOTO_SIDE_PX,
        "maxThumbnailSidePx": photo.MAX_THUMBNAIL_SIDE_PX,
        "maxThumbnailBytes": photo.MAX_THUMBNAIL_BYTES,
        "maxTotalBytes": photo.MAX_TOTAL_BYTES,
        "maxPhotosPerBusiness": photo.MAX_PHOTOS_PER_BUSINESS,
        "maxRequestBodyBytes": photo.MAX_REQUEST_BODY_BYTES,
    }


def test_the_front_holds_the_same_limits_as_the_domain() -> None:
    assert_holds_the_domain_limits(LIMITS)


@pytest.mark.parametrize(
    ("dropped", "added"),
    [("maxTotalBytes", {"maxTotalBytes": 1}), ("maxTotalBytes", {}), ("", {"oneMore": 1})],
    ids=["different value", "missing key", "extra key"],
)
def test_a_front_file_that_differs_from_the_domain_is_refused(
    dropped: str, added: dict[str, int], tmp_path: Path
) -> None:
    held: dict[str, int] = json.loads(LIMITS.read_text())
    other = tmp_path / "photoLimits.json"
    other.write_text(json.dumps({key: held[key] for key in held if key != dropped} | added))

    with pytest.raises(AssertionError):
        assert_holds_the_domain_limits(other)


def test_the_limits_are_the_agreed_ones() -> None:
    assert (
        photo.MAX_PHOTO_SIDE_PX,
        photo.MAX_THUMBNAIL_SIDE_PX,
        photo.MAX_THUMBNAIL_BYTES,
        photo.MAX_TOTAL_BYTES,
        photo.MAX_PHOTOS_PER_BUSINESS,
        photo.MAX_REQUEST_BODY_BYTES,
    ) == (1600, 256, 15_360, 307_200, 65, 460_800)

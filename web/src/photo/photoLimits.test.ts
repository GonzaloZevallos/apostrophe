import { expect, test } from 'vitest'
import limits from './photoLimits.json'

/** The server reads the same file (`tests/`): a change to a limit is a change on both sides. */
test('the photo limits are the agreed ones', () => {
  expect(limits).toEqual({
    maxPhotoSidePx: 1600,
    maxThumbnailSidePx: 256,
    maxThumbnailBytes: 15360,
    maxTotalBytes: 307200,
    maxPhotosPerBusiness: 65,
    maxRequestBodyBytes: 460800,
  })
})

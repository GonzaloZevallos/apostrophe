import { afterEach, describe, expect, test, vi } from 'vitest'
import limits from './photoLimits.json'
import { reducePhoto, type PhotoBrowser, type ReducedPhoto } from './reducePhoto'

/** One encode the fake canvas was asked for, with what was painted on it before. */
interface Encode {
  width: number
  height: number
  quality: number
  type: string
  steps: string[]
  source: number[]
  target: number[]
}

interface Picture {
  width: number
  height: number
  /** The bytes the fake encoder answers for an attempt. */
  weigh?: (encode: Encode) => number
}

/** A browser that decodes to a bitmap of the given size and records every canvas it hands out. */
function fakeBrowser({ width, height, weigh = () => 1000 }: Picture) {
  const reads: (ImageBitmapOptions | undefined)[] = []
  const encodes: Encode[] = []
  const made = new Map<Blob, Encode>()
  const bitmap = {
    width,
    height,
    closed: 0,
    close() {
      this.closed += 1
    },
  }
  const browser: PhotoBrowser = {
    readBitmap: (_file, options) => {
      reads.push(options)
      return Promise.resolve(bitmap)
    },
    createCanvas: () => {
      const steps: string[] = []
      let source: number[] = []
      let target: number[] = []
      const context = {
        fillStyle: '',
        imageSmoothingQuality: 'low' as ImageSmoothingQuality,
        fillRect(x: number, y: number, w: number, h: number) {
          steps.push(`fill ${this.fillStyle} ${x},${y},${w},${h}`)
        },
        drawImage(_image: ImageBitmap, ...rectangles: number[]) {
          source = rectangles.slice(0, 4)
          target = rectangles.slice(4)
          steps.push(`draw ${this.imageSmoothingQuality}`)
        },
      }
      const canvas = {
        width: 300,
        height: 150,
        getContext: () => context,
        toBlob(done: BlobCallback, type: string, quality: number) {
          const encode = { width: canvas.width, height: canvas.height, quality, type, steps: [...steps], source, target }
          const blob = new Blob([new Uint8Array(weigh(encode))], { type })
          encodes.push(encode)
          made.set(blob, encode)
          done(blob)
        },
      }
      return canvas
    },
  }
  const encodeOf = (blob: Blob): Encode => {
    const found = made.get(blob)
    if (found === undefined) throw new Error('the result is not a blob the canvas made')
    return found
  }
  return { browser, bitmap, reads, encodes, encodeOf }
}

const file = new File(['picture'], 'holiday.heic', { type: 'image/heic' })

/** Reduces, expects success and holds the results to every limit, in pixels and in bytes. */
async function reduced(picture: Picture) {
  const fake = fakeBrowser(picture)
  const result: ReducedPhoto = await reducePhoto(file, fake.browser)
  if (result.kind !== 'reduced') throw new Error(`expected a reduced photo, got ${result.kind}`)
  const photo = fake.encodeOf(result.photo)
  const thumbnail = fake.encodeOf(result.thumbnail)

  expect(result.photo.type).toBe('image/jpeg')
  expect(result.thumbnail.type).toBe('image/jpeg')
  expect(Math.max(photo.width, photo.height)).toBeLessThanOrEqual(limits.maxPhotoSidePx)
  expect(Math.min(photo.width, photo.height)).toBeGreaterThanOrEqual(1)
  expect(thumbnail.width).toBe(thumbnail.height)
  expect(thumbnail.width).toBeLessThanOrEqual(limits.maxThumbnailSidePx)
  expect(thumbnail.width).toBeGreaterThanOrEqual(1)
  expect(result.thumbnail.size).toBeLessThanOrEqual(limits.maxThumbnailBytes)
  expect(result.photo.size + result.thumbnail.size).toBeLessThanOrEqual(limits.maxTotalBytes)

  return { ...fake, result, photo, thumbnail }
}

describe('the pictures', () => {
  test('a large image comes out at 1600 px on the long side, in proportion', async () => {
    const { photo, thumbnail } = await reduced({ width: 4000, height: 3000 })

    expect(photo).toMatchObject({ width: 1600, height: 1200, quality: 0.85, type: 'image/jpeg' })
    expect(photo.source).toEqual([0, 0, 4000, 3000])
    expect(photo.target).toEqual([0, 0, 1600, 1200])
    expect(thumbnail).toMatchObject({ width: 256, height: 256, quality: 0.85 })
    expect(thumbnail.source).toEqual([500, 0, 3000, 3000])
    expect(thumbnail.target).toEqual([0, 0, 256, 256])
  })

  test('a small image is not enlarged', async () => {
    const { photo, thumbnail } = await reduced({ width: 120, height: 90 })

    expect(photo).toMatchObject({ width: 120, height: 90 })
    expect(thumbnail).toMatchObject({ width: 90, height: 90, source: [15, 0, 90, 90] })
  })

  test('a very tall image stays whole, with no side under 1 px and a centred square thumbnail', async () => {
    const { photo, thumbnail } = await reduced({ width: 2, height: 10000 })

    expect(photo).toMatchObject({ width: 1, height: 1600, source: [0, 0, 2, 10000] })
    expect(thumbnail).toMatchObject({ width: 2, height: 2, source: [0, 4999, 2, 2] })
  })

  test('a rotated image is read with its orientation and uses the upright dimensions', async () => {
    // The fake answers what the browser answers for a portrait stored sideways: upright dimensions.
    const { reads, photo, thumbnail } = await reduced({ width: 3000, height: 4000 })

    expect(reads).toEqual([{ imageOrientation: 'from-image' }])
    expect(photo).toMatchObject({ width: 1200, height: 1600 })
    expect(thumbnail.source).toEqual([0, 500, 3000, 3000])
  })

  test('a transparent image gets white painted under both results', async () => {
    const { photo, thumbnail } = await reduced({ width: 800, height: 600 })

    expect(photo.steps).toEqual(['fill white 0,0,800,600', 'draw high'])
    expect(thumbnail.steps).toEqual(['fill white 0,0,256,256', 'draw high'])
  })
})

/** Told apart by what was drawn, so the pictures of these tests are never square. */
const isPhoto = (encode: Encode): boolean => encode.source[2] !== encode.source[3]
const UNREADABLE: ReducedPhoto = { kind: 'unreadable' }
const TOO_HEAVY = 1_000_000

describe('the search for a weight that fits', () => {
  test('lowers the quality and keeps the dimensions', async () => {
    const weigh = (encode: Encode) => (isPhoto(encode) && encode.quality > 0.7 ? TOO_HEAVY : 1000)

    const { photo, encodes } = await reduced({ width: 4000, height: 3000, weigh })

    expect(photo).toMatchObject({ width: 1600, height: 1200, quality: 0.65 })
    expect(encodes.filter(isPhoto).map((encode) => encode.quality)).toEqual([0.85, 0.75, 0.65])
  })

  test('lowers the dimensions only after the minimum quality, from the starting size', async () => {
    const weigh = (encode: Encode) => (isPhoto(encode) && encode.width > 900 ? TOO_HEAVY : 1000)

    const { photo, encodes } = await reduced({ width: 4000, height: 3000, weigh })

    expect(encodes.filter(isPhoto).map((encode) => [encode.width, encode.height, encode.quality])).toEqual([
      [1600, 1200, 0.85],
      [1600, 1200, 0.75],
      [1600, 1200, 0.65],
      [1600, 1200, 0.6],
      [1280, 960, 0.6],
      [1024, 768, 0.6],
      [819, 614, 0.6],
    ])
    expect(photo).toMatchObject({ width: 819, height: 614 })
  })

  test('fits a heavy thumbnail within its own limit and keeps it square', async () => {
    const weigh = (encode: Encode) => (isPhoto(encode) ? 1000 : encode.width * 100)

    const { thumbnail, result } = await reduced({ width: 4000, height: 3000, weigh })

    expect(thumbnail).toMatchObject({ width: 131, height: 131, quality: 0.6 })
    expect(result.thumbnail.size).toBe(13100)
  })

  test('rounds the short side to the nearest pixel and a smaller long side down', async () => {
    const weigh = (encode: Encode) => (isPhoto(encode) ? 1000 : encode.width * 100)

    const { photo, encodes } = await reduced({ width: 3000, height: 2000, weigh })

    // 1600 by 1066.67; then 256 shrinks through 204.8, 163.84 and 131.07.
    expect(photo).toMatchObject({ width: 1600, height: 1067 })
    expect(encodes.filter((encode) => !isPhoto(encode)).map((encode) => encode.width)).toEqual([256, 256, 256, 256, 204, 163, 131])
  })

  test('reduces further a photo that fits the total alone but not beside its thumbnail', async () => {
    const weigh = (encode: Encode) => {
      if (!isPhoto(encode)) return 10_000
      return encode.quality > 0.8 ? limits.maxTotalBytes : 1000
    }

    const { photo } = await reduced({ width: 4000, height: 3000, weigh })

    expect(photo).toMatchObject({ width: 1600, quality: 0.75 })
  })

  test('accepts values exactly at the byte limits', async () => {
    const weigh = (encode: Encode) =>
      isPhoto(encode) ? limits.maxTotalBytes - limits.maxThumbnailBytes : limits.maxThumbnailBytes

    const { result, encodes } = await reduced({ width: 4000, height: 3000, weigh })

    expect(result.thumbnail.size).toBe(15_360)
    expect(result.photo.size + result.thumbnail.size).toBe(307_200)
    expect(encodes).toHaveLength(2)
  })

  test.each([
    ['the thumbnail', (encode: Encode) => (isPhoto(encode) ? 1000 : TOO_HEAVY)],
    ['the photo', (encode: Encode) => (isPhoto(encode) ? TOO_HEAVY : 1000)],
    ['every attempt', () => TOO_HEAVY],
  ])('ends in the refusal when %s never fits', async (_name, weigh) => {
    const fake = fakeBrowser({ width: 4000, height: 3000, weigh })

    await expect(reducePhoto(file, fake.browser)).resolves.toEqual(UNREADABLE)
    expect(fake.encodes.at(-1)).toMatchObject({ quality: 0.6 })
    expect(Math.max(fake.encodes.at(-1)?.width ?? 0, fake.encodes.at(-1)?.height ?? 0)).toBe(1)
  })
})

type Canvas = ReturnType<PhotoBrowser['createCanvas']>

/** A working browser, except for the canvases from number `from` on, which `spoil` breaks. */
function spoiledBrowser(spoil: (canvas: Canvas) => void, from = 1) {
  const fake = fakeBrowser({ width: 800, height: 600 })
  let canvases = 0
  const browser: PhotoBrowser = {
    readBitmap: fake.browser.readBitmap,
    createCanvas: () => {
      const canvas = fake.browser.createCanvas()
      canvases += 1
      if (canvases >= from) spoil(canvas)
      return canvas
    },
  }
  return { ...fake, browser }
}

function fail(): never {
  throw new Error('the browser gave up')
}

const SPOILS: [string, (canvas: Canvas) => void][] = [
  [
    'painting throws',
    (canvas) => {
      const context = canvas.getContext('2d')
      if (context !== null) context.drawImage = fail
    },
  ],
  ['encoding throws', (canvas) => (canvas.toBlob = fail)],
  ['there is no 2D context', (canvas) => (canvas.getContext = () => null)],
  ['the blob is null', (canvas) => (canvas.toBlob = (done) => done(null))],
  ['the blob is a PNG', (canvas) => (canvas.toBlob = (done) => done(new Blob(['png'], { type: 'image/png' })))],
]

const cannotOpen: PhotoBrowser = {
  readBitmap: () => Promise.reject(new DOMException('cannot decode', 'InvalidStateError')),
  createCanvas: fail,
}

describe('the refusal', () => {
  test('answers a file the browser cannot open', async () => {
    await expect(reducePhoto(file, cannotOpen)).resolves.toEqual(UNREADABLE)
  })

  test('answers a browser that lacks the decoder', async () => {
    // jsdom has no createImageBitmap: the default browser adapter throws where it calls it.
    await expect(reducePhoto(file)).resolves.toEqual(UNREADABLE)
  })

  test.each(SPOILS)('answers when %s, and closes the bitmap', async (_name, spoil) => {
    const fake = spoiledBrowser(spoil)

    await expect(reducePhoto(file, fake.browser)).resolves.toEqual(UNREADABLE)
    expect(fake.bitmap.closed).toBe(1)
  })

  test.each(SPOILS)('gives no partial result when %s after the thumbnail', async (_name, spoil) => {
    const fake = spoiledBrowser(spoil, 2)

    await expect(reducePhoto(file, fake.browser)).resolves.toEqual(UNREADABLE)
    expect(fake.bitmap.closed).toBe(1)
  })

  test.each([
    [0, 600],
    [800, 0],
  ])('answers a bitmap of %i by %i', async (width, height) => {
    const fake = fakeBrowser({ width, height })

    await expect(reducePhoto(file, fake.browser)).resolves.toEqual(UNREADABLE)
    expect(fake.encodes).toEqual([])
    expect(fake.bitmap.closed).toBe(1)
  })

  test('closes the bitmap after a search that runs out', async () => {
    const fake = fakeBrowser({ width: 800, height: 600, weigh: () => TOO_HEAVY })

    await expect(reducePhoto(file, fake.browser)).resolves.toEqual(UNREADABLE)
    expect(fake.bitmap.closed).toBe(1)
  })
})

describe('what a reduction leaves behind', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  function watch() {
    const methods = ['log', 'info', 'warn', 'error', 'debug', 'trace'] as const
    return [...methods.map((method) => vi.spyOn(console, method)), vi.spyOn(URL, 'createObjectURL')]
  }

  test('closes the bitmap and writes and addresses nothing on success', async () => {
    const spies = watch()

    const { bitmap } = await reduced({ width: 800, height: 600 })

    expect(bitmap.closed).toBe(1)
    for (const spy of spies) expect(spy).not.toHaveBeenCalled()
  })

  test.each([
    ['cannot be opened', cannotOpen],
    ['cannot be encoded', spoiledBrowser((canvas) => (canvas.toBlob = fail)).browser],
  ])('writes and addresses nothing when the file %s', async (_name, browser) => {
    const spies = watch()

    await expect(reducePhoto(file, browser)).resolves.toEqual(UNREADABLE)

    for (const spy of spies) expect(spy).not.toHaveBeenCalled()
  })
})

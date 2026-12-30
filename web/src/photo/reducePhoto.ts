/**
 * Reduces a chosen image, on the device, to the JPEG photo and JPEG thumbnail of a Product photo
 * (`photoLimits.json`). Everything that shapes a picture is decided here; `PhotoBrowser` only
 * decodes and hands out canvases, so a test can replace it (jsdom has no canvas).
 */

import limits from './photoLimits.json'

type PhotoContext = Pick<CanvasRenderingContext2D, 'fillStyle' | 'fillRect' | 'imageSmoothingQuality'> & {
  drawImage(image: ImageBitmap, sx: number, sy: number, sw: number, sh: number, dx: number, dy: number, dw: number, dh: number): void
}

type PhotoCanvas = Pick<HTMLCanvasElement, 'width' | 'height' | 'toBlob'> & {
  getContext(kind: '2d'): PhotoContext | null
}

/** What the reduction needs from the browser. */
export interface PhotoBrowser {
  readBitmap(file: File, options: ImageBitmapOptions): Promise<ImageBitmap>
  createCanvas(): PhotoCanvas
}

export type ReducedPhoto = { kind: 'reduced'; photo: Blob; thumbnail: Blob } | { kind: 'unreadable' }

const UNREADABLE: ReducedPhoto = { kind: 'unreadable' }

const BROWSER: PhotoBrowser = {
  readBitmap: (file, options) => createImageBitmap(file, options),
  createCanvas: () => document.createElement('canvas'),
}

/** A rectangle of the bitmap: what one result shows. */
interface Region {
  x: number
  y: number
  width: number
  height: number
}

/** Tried in turn at the starting size, before `MINIMUM_QUALITY`. */
const QUALITIES = [0.85, 0.75, 0.65] as const
/** The last quality tried at the starting size, and the quality of every smaller size. */
const MINIMUM_QUALITY = 0.6
/** Each smaller size is this much of the one before. */
const SHRINK = 0.8

/** The size of a region at `side` on its long side, never enlarged, no side under 1 px. */
function sizeAt(region: Region, side: number): { width: number; height: number } {
  const long = Math.max(region.width, region.height)
  const scaled = (length: number): number => Math.max(1, Math.round((length * side) / long))
  return { width: scaled(region.width), height: scaled(region.height) }
}

async function encode(
  browser: PhotoBrowser,
  bitmap: ImageBitmap,
  region: Region,
  side: number,
  quality: number,
): Promise<Blob> {
  const { width, height } = sizeAt(region, side)
  const canvas = browser.createCanvas()
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (context === null) throw new Error('no 2D context')
  context.imageSmoothingQuality = 'high'
  context.fillStyle = 'white'
  context.fillRect(0, 0, width, height)
  context.drawImage(bitmap, region.x, region.y, region.width, region.height, 0, 0, width, height)
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', quality))
  if (blob?.type !== 'image/jpeg') throw new Error('no JPEG blob')
  return blob
}

/** Quality drops first, then the long side, down to 1 px. */
function* attempts(start: number): Generator<{ side: number; quality: number }> {
  for (const quality of [...QUALITIES, MINIMUM_QUALITY]) yield { side: start, quality }
  for (let step = 1, side = start; side > 1; step += 1) {
    side = Math.max(1, Math.floor(start * SHRINK ** step))
    yield { side, quality: MINIMUM_QUALITY }
  }
}

/** The first encode of a region within `byteLimit`, or null when none is. */
async function fit(
  browser: PhotoBrowser,
  bitmap: ImageBitmap,
  region: Region,
  sideLimit: number,
  byteLimit: number,
): Promise<Blob | null> {
  const start = Math.min(sideLimit, Math.max(region.width, region.height))
  for (const { side, quality } of attempts(start)) {
    const blob = await encode(browser, bitmap, region, side, quality)
    if (blob.size <= byteLimit) return blob
  }
  return null
}

/** Both results of an opened bitmap, or the refusal when one of them never fits. */
async function reduceBitmap(browser: PhotoBrowser, bitmap: ImageBitmap): Promise<ReducedPhoto> {
  if (bitmap.width === 0 || bitmap.height === 0) return UNREADABLE
  const whole: Region = { x: 0, y: 0, width: bitmap.width, height: bitmap.height }
  const crop = Math.min(bitmap.width, bitmap.height)
  const square: Region = { x: (bitmap.width - crop) / 2, y: (bitmap.height - crop) / 2, width: crop, height: crop }
  const thumbnail = await fit(browser, bitmap, square, limits.maxThumbnailSidePx, limits.maxThumbnailBytes)
  if (thumbnail === null) return UNREADABLE
  const photo = await fit(browser, bitmap, whole, limits.maxPhotoSidePx, limits.maxTotalBytes - thumbnail.size)
  if (photo === null) return UNREADABLE
  return { kind: 'reduced', photo, thumbnail }
}

/** Always resolves: whatever goes wrong with the file is the refusal, and nothing is logged. */
export async function reducePhoto(file: File, browser: PhotoBrowser = BROWSER): Promise<ReducedPhoto> {
  try {
    const bitmap = await browser.readBitmap(file, { imageOrientation: 'from-image' })
    try {
      return await reduceBitmap(browser, bitmap)
    } finally {
      bitmap.close()
    }
  } catch {
    return UNREADABLE
  }
}

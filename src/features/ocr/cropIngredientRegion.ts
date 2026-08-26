import { denormalizeCropRectangle } from './detectIngredientRegion'
import { canvasToBlob, loadImageSource } from './preprocessImage'
import type { NormalizedCropRectangle } from './ocrTypes'

const MAX_CROP_DIMENSION = 2800
const MAX_CROP_PIXELS = 5_000_000

export interface IngredientCropVariants {
  color: Blob
  enhanced: Blob
  width: number
  height: number
}

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(maximum, Math.max(minimum, value))
}

function calculateCropScale(width: number, height: number): number {
  const preferredScale = Math.max(width, height) < 1200 ? 2.5 : 1.65
  return Math.max(
    1,
    Math.min(
      preferredScale,
      MAX_CROP_DIMENSION / width,
      MAX_CROP_DIMENSION / height,
      Math.sqrt(MAX_CROP_PIXELS / (width * height)),
    ),
  )
}

function makeEnhancedCanvas(sourceCanvas: HTMLCanvasElement): HTMLCanvasElement {
  const enhanced = document.createElement('canvas')
  enhanced.width = sourceCanvas.width
  enhanced.height = sourceCanvas.height
  const context = enhanced.getContext('2d', { alpha: false, willReadFrequently: true })
  if (!context) throw new Error('Bildbearbetning stöds inte i den här webbläsaren.')

  context.drawImage(sourceCanvas, 0, 0)
  const imageData = context.getImageData(0, 0, enhanced.width, enhanced.height)
  const pixels = imageData.data
  const luminance = new Uint8ClampedArray(enhanced.width * enhanced.height)
  const histogram = new Uint32Array(256)

  for (let index = 0, pixel = 0; index < pixels.length; index += 4, pixel += 1) {
    const gray = Math.round(
      (pixels[index] ?? 0) * 0.299 +
        (pixels[index + 1] ?? 0) * 0.587 +
        (pixels[index + 2] ?? 0) * 0.114,
    )
    luminance[pixel] = gray
    histogram[gray] = (histogram[gray] ?? 0) + 1
  }

  const totalPixels = luminance.length
  const lowTarget = totalPixels * 0.02
  const highTarget = totalPixels * 0.98
  let cumulative = 0
  let low = 0
  let high = 255
  for (let value = 0; value < histogram.length; value += 1) {
    cumulative += histogram[value] ?? 0
    if (cumulative <= lowTarget) low = value
    if (cumulative < highTarget) high = value
  }
  if (high - low < 48) {
    low = Math.max(0, low - 24)
    high = Math.min(255, high + 24)
  }

  const normalized = new Uint8ClampedArray(luminance.length)
  for (let index = 0; index < luminance.length; index += 1) {
    normalized[index] = clamp(
      Math.round((((luminance[index] ?? 0) - low) * 255) / Math.max(1, high - low)),
      0,
      255,
    )
  }

  // A restrained unsharp mask improves small strokes without thresholding away
  // anti-aliasing. The color variant remains available when this is not beneficial.
  const width = enhanced.width
  const height = enhanced.height
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const pixel = y * width + x
      const center = normalized[pixel] ?? 0
      const left = normalized[y * width + Math.max(0, x - 1)] ?? center
      const right = normalized[y * width + Math.min(width - 1, x + 1)] ?? center
      const above = normalized[Math.max(0, y - 1) * width + x] ?? center
      const below = normalized[Math.min(height - 1, y + 1) * width + x] ?? center
      const blurred = (left + right + above + below + center * 2) / 6
      const sharpened = clamp(Math.round(center + (center - blurred) * 0.45), 0, 255)
      const dataIndex = pixel * 4
      pixels[dataIndex] = sharpened
      pixels[dataIndex + 1] = sharpened
      pixels[dataIndex + 2] = sharpened
      pixels[dataIndex + 3] = 255
    }
  }

  context.putImageData(imageData, 0, 0)
  return enhanced
}

export async function cropIngredientRegion(
  sourceBlob: Blob,
  normalizedCrop: NormalizedCropRectangle,
): Promise<IngredientCropVariants> {
  const loaded = await loadImageSource(sourceBlob)

  try {
    const crop = denormalizeCropRectangle(normalizedCrop, loaded.width, loaded.height)
    const scale = calculateCropScale(crop.width, crop.height)
    const width = Math.max(1, Math.round(crop.width * scale))
    const height = Math.max(1, Math.round(crop.height * scale))
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const context = canvas.getContext('2d', { alpha: false })
    if (!context) throw new Error('Bildbearbetning stöds inte i den här webbläsaren.')

    context.fillStyle = '#ffffff'
    context.fillRect(0, 0, width, height)
    context.imageSmoothingEnabled = true
    context.imageSmoothingQuality = 'high'
    context.drawImage(
      loaded.source,
      crop.x,
      crop.y,
      crop.width,
      crop.height,
      0,
      0,
      width,
      height,
    )

    const enhancedCanvas = makeEnhancedCanvas(canvas)
    const [color, enhanced] = await Promise.all([
      canvasToBlob(canvas),
      canvasToBlob(enhancedCanvas),
    ])
    canvas.width = 1
    canvas.height = 1
    enhancedCanvas.width = 1
    enhancedCanvas.height = 1

    return { color, enhanced, width, height }
  } finally {
    loaded.close()
  }
}

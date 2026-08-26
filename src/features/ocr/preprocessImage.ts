export const MAX_OCR_IMAGE_DIMENSION = 2400
export const MAX_OCR_IMAGE_PIXELS = 5_000_000

export interface ImageDimensions {
  width: number
  height: number
}

export function calculatePreprocessedDimensions(
  width: number,
  height: number,
): ImageDimensions {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    throw new Error('Bilden har ogiltiga dimensioner.')
  }

  const dimensionScale = Math.min(
    1,
    MAX_OCR_IMAGE_DIMENSION / width,
    MAX_OCR_IMAGE_DIMENSION / height,
  )
  const pixelScale = Math.min(1, Math.sqrt(MAX_OCR_IMAGE_PIXELS / (width * height)))
  const scale = Math.min(dimensionScale, pixelScale)

  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  }
}

export function canvasToBlob(
  canvas: HTMLCanvasElement,
  type: 'image/jpeg' | 'image/png' = 'image/jpeg',
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) {
          resolve(blob)
          return
        }

        reject(new Error('Den bearbetade bilden kunde inte skapas.'))
      },
      type,
      type === 'image/jpeg' ? 0.95 : undefined,
    )
  })
}

function loadHtmlImage(file: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    const sourceUrl = URL.createObjectURL(file)

    image.onload = () => {
      URL.revokeObjectURL(sourceUrl)
      resolve(image)
    }
    image.onerror = () => {
      URL.revokeObjectURL(sourceUrl)
      reject(new Error('Bildfilen kunde inte läsas.'))
    }
    image.src = sourceUrl
  })
}

async function createOrientedBitmap(file: Blob): Promise<ImageBitmap | null> {
  if (typeof createImageBitmap !== 'function') return null

  try {
    return await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch {
    return createImageBitmap(file)
  }
}

export async function preprocessIngredientImage(file: File): Promise<Blob> {
  const bitmap = await createOrientedBitmap(file)
  const image = bitmap ? null : await loadHtmlImage(file)
  const source = bitmap ?? image

  if (!source) {
    throw new Error('Bildfilen kunde inte läsas.')
  }

  const sourceWidth = bitmap?.width ?? image?.naturalWidth ?? 0
  const sourceHeight = bitmap?.height ?? image?.naturalHeight ?? 0
  const dimensions = calculatePreprocessedDimensions(sourceWidth, sourceHeight)
  const canvas = document.createElement('canvas')
  canvas.width = dimensions.width
  canvas.height = dimensions.height

  const context = canvas.getContext('2d', { alpha: false })
  if (!context) {
    bitmap?.close()
    throw new Error('Bildbearbetning stöds inte i den här webbläsaren.')
  }

  context.fillStyle = '#ffffff'
  context.fillRect(0, 0, dimensions.width, dimensions.height)
  context.imageSmoothingEnabled = true
  context.imageSmoothingQuality = 'high'
  context.drawImage(source, 0, 0, dimensions.width, dimensions.height)
  bitmap?.close()

  return canvasToBlob(canvas)
}

export interface LoadedImageSource {
  source: CanvasImageSource
  width: number
  height: number
  close: () => void
}

export async function loadImageSource(blob: Blob): Promise<LoadedImageSource> {
  const bitmap = await createOrientedBitmap(blob)
  if (bitmap) {
    return {
      source: bitmap,
      width: bitmap.width,
      height: bitmap.height,
      close: () => bitmap.close(),
    }
  }

  const image = await loadHtmlImage(blob)
  return {
    source: image,
    width: image.naturalWidth,
    height: image.naturalHeight,
    close: () => undefined,
  }
}

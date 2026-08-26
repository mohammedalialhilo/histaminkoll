import { detectNutritionSection, isNutritionValueLine } from './detectNutritionSection'
import { isStopHeading, matchIngredientHeading } from './extractIngredientSection'
import type {
  DetectedIngredientRegion,
  NormalizedCropRectangle,
  OcrLayoutResult,
  OcrLine,
  PixelCropRectangle,
} from './ocrTypes'

const MIN_HEADING_CONFIDENCE = 35

function boxWidth(line: OcrLine): number {
  return Math.max(1, line.bbox.x1 - line.bbox.x0)
}

function horizontalOverlap(first: OcrLine, second: OcrLine): number {
  const overlap = Math.max(
    0,
    Math.min(first.bbox.x1, second.bbox.x1) - Math.max(first.bbox.x0, second.bbox.x0),
  )
  return overlap / Math.max(1, Math.min(boxWidth(first), boxWidth(second)))
}

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(maximum, Math.max(minimum, value))
}

export function normalizeCropRectangle(
  crop: PixelCropRectangle,
  imageWidth: number,
  imageHeight: number,
): NormalizedCropRectangle {
  return {
    x: crop.x / imageWidth,
    y: crop.y / imageHeight,
    width: crop.width / imageWidth,
    height: crop.height / imageHeight,
  }
}

export function denormalizeCropRectangle(
  crop: NormalizedCropRectangle,
  imageWidth: number,
  imageHeight: number,
): PixelCropRectangle {
  const x = clamp(Math.round(crop.x * imageWidth), 0, Math.max(0, imageWidth - 1))
  const y = clamp(Math.round(crop.y * imageHeight), 0, Math.max(0, imageHeight - 1))
  const width = clamp(Math.round(crop.width * imageWidth), 1, imageWidth - x)
  const height = clamp(Math.round(crop.height * imageHeight), 1, imageHeight - y)
  return { x, y, width, height }
}

function inLikelyColumn(heading: OcrLine, candidate: OcrLine): boolean {
  if (candidate.blockIndex === heading.blockIndex) return true
  if (horizontalOverlap(heading, candidate) >= 0.35) return true

  const headingCenter = (heading.bbox.x0 + heading.bbox.x1) / 2
  return headingCenter >= candidate.bbox.x0 && headingCenter <= candidate.bbox.x1
}

function sortInReadingOrder(lines: readonly OcrLine[]): OcrLine[] {
  return [...lines].sort((first, second) => {
    const firstHeight = Math.max(1, first.bbox.y1 - first.bbox.y0)
    const secondHeight = Math.max(1, second.bbox.y1 - second.bbox.y0)
    const sameRow = Math.abs(first.bbox.y0 - second.bbox.y0) < Math.min(firstHeight, secondHeight) * 0.55
    return sameRow ? first.bbox.x0 - second.bbox.x0 : first.bbox.y0 - second.bbox.y0
  })
}

export function detectIngredientRegion(
  layout: OcrLayoutResult,
): DetectedIngredientRegion | null {
  const lines = sortInReadingOrder(layout.lines)
  const headingCandidates = lines.filter(
    (line) =>
      line.confidence >= MIN_HEADING_CONFIDENCE && matchIngredientHeading(line.text) !== null,
  )
  const headingLine = headingCandidates.sort(
    (first, second) => second.confidence - first.confidence,
  )[0]

  if (!headingLine) return null

  const headingPosition = lines.indexOf(headingLine)
  const ingredientLines: OcrLine[] = []
  let stoppedByHeading = false

  const headingRemainder = matchIngredientHeading(headingLine.text)?.remainder ?? ''
  let ingredientParagraphKey: string | null = headingRemainder
    ? `${headingLine.blockIndex}:${headingLine.paragraphIndex}`
    : null
  if (headingRemainder) ingredientLines.push(headingLine)

  for (const line of lines.slice(headingPosition + 1)) {
    if (line.bbox.y0 < headingLine.bbox.y0) continue

    const verticalDistance = line.bbox.y0 - headingLine.bbox.y1
    if (verticalDistance > layout.imageHeight * 0.58) break
    if (!inLikelyColumn(headingLine, line) && line.blockIndex !== headingLine.blockIndex) {
      continue
    }

    const paragraphKey = `${line.blockIndex}:${line.paragraphIndex}`
    if (ingredientParagraphKey !== null && paragraphKey !== ingredientParagraphKey) {
      // Tesseract paragraph boundaries are a strong packaging-section signal. We
      // allow a separate paragraph after a heading-only line, then stay inside it.
      stoppedByHeading = true
      break
    }

    if (isStopHeading(line.text) || isNutritionValueLine(line.text)) {
      stoppedByHeading = true
      break
    }

    if (detectNutritionSection(line.text).isNutrition) {
      stoppedByHeading = true
      break
    }

    // Once text has started, a new paragraph/block with no horizontal relation is a
    // separate label column. The same block remains eligible for wrapped lines.
    if (ingredientLines.length > 0 && !inLikelyColumn(ingredientLines[0] ?? headingLine, line)) {
      continue
    }

    ingredientParagraphKey ??= paragraphKey
    ingredientLines.push(line)
  }

  if (ingredientLines.length === 0) return null
  const firstPassIngredientText = ingredientLines
    .map((line) => matchIngredientHeading(line.text)?.remainder ?? line.text)
    .join(' ')
  if (!/\p{L}{2,}/u.test(firstPassIngredientText)) return null
  if (detectNutritionSection(firstPassIngredientText).isNutrition) return null

  const cropLines = [headingLine, ...ingredientLines]
  const x0 = Math.min(...cropLines.map((line) => line.bbox.x0))
  const y0 = Math.min(...cropLines.map((line) => line.bbox.y0))
  const x1 = Math.max(...cropLines.map((line) => line.bbox.x1))
  const y1 = Math.max(...cropLines.map((line) => line.bbox.y1))
  const horizontalPadding = Math.max(12, (x1 - x0) * 0.06)
  const verticalPadding = Math.max(10, (y1 - y0) * 0.08)
  const paddedX0 = clamp(Math.floor(x0 - horizontalPadding), 0, layout.imageWidth - 1)
  const paddedY0 = clamp(Math.floor(y0 - verticalPadding), 0, layout.imageHeight - 1)
  const paddedX1 = clamp(Math.ceil(x1 + horizontalPadding), paddedX0 + 1, layout.imageWidth)
  const paddedY1 = clamp(Math.ceil(y1 + verticalPadding), paddedY0 + 1, layout.imageHeight)
  const crop: PixelCropRectangle = {
    x: paddedX0,
    y: paddedY0,
    width: paddedX1 - paddedX0,
    height: paddedY1 - paddedY0,
  }

  const lineConfidence =
    ingredientLines.reduce((sum, line) => sum + line.confidence, 0) /
    ingredientLines.length
  const structuralBonus = stoppedByHeading ? 8 : 0
  const confidence = clamp(
    headingLine.confidence * 0.35 + lineConfidence * 0.55 + structuralBonus,
    0,
    100,
  )

  return {
    crop,
    normalizedCrop: normalizeCropRectangle(crop, layout.imageWidth, layout.imageHeight),
    confidence,
    headingLine,
    ingredientLines,
    stoppedByHeading,
  }
}

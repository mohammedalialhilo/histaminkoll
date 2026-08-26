export interface OcrProgressUpdate {
  progress: number
  stage?: 'layout' | 'ingredient'
}

export type OcrProgressCallback = (update: OcrProgressUpdate) => void

export interface OcrBoundingBox {
  x0: number
  y0: number
  x1: number
  y1: number
}

export interface OcrWord {
  text: string
  confidence: number
  bbox: OcrBoundingBox
}

export interface OcrLine {
  text: string
  confidence: number
  bbox: OcrBoundingBox
  words: OcrWord[]
  blockIndex: number
  paragraphIndex: number
  lineIndex: number
}

export interface OcrParagraph {
  text: string
  confidence: number
  bbox: OcrBoundingBox
  lines: OcrLine[]
}

export interface OcrBlock {
  text: string
  confidence: number
  bbox: OcrBoundingBox
  paragraphs: OcrParagraph[]
}

declare const rawOcrBrand: unique symbol
declare const ingredientTextBrand: unique symbol

/** Whole-package OCR. This type is deliberately incompatible with IngredientText. */
export type RawOcrText = string & { readonly [rawOcrBrand]: 'raw-ocr-text' }

/** Text that has passed ingredient-region extraction and conservative cleanup. */
export type IngredientText = string & {
  readonly [ingredientTextBrand]: 'ingredient-text'
}

export interface OcrLayoutResult {
  rawOcrText: RawOcrText
  confidence: number | null
  blocks: OcrBlock[]
  lines: OcrLine[]
  imageWidth: number
  imageHeight: number
}

export interface PixelCropRectangle {
  x: number
  y: number
  width: number
  height: number
}

export interface NormalizedCropRectangle {
  x: number
  y: number
  width: number
  height: number
}

export type IngredientRegionSource = 'automatic' | 'manual'

export interface DetectedIngredientRegion {
  crop: PixelCropRectangle
  normalizedCrop: NormalizedCropRectangle
  confidence: number
  headingLine: OcrLine
  ingredientLines: OcrLine[]
  stoppedByHeading: boolean
}

export interface NutritionDetection {
  isNutrition: boolean
  score: number
  labelCount: number
  numericValueCount: number
}

export type IngredientSectionResult =
  | {
      found: true
      ingredientText: IngredientText
      confidence: number
      headingFound: boolean
    }
  | {
      found: false
      reason: 'missing_heading' | 'empty_section' | 'nutrition_only' | 'low_confidence'
    }

export interface IngredientOcrResult {
  ingredientText: IngredientText
  confidence: number | null
  source: IngredientRegionSource
  preprocessing: 'color' | 'enhanced'
}

export function asRawOcrText(value: string): RawOcrText {
  return value as RawOcrText
}

/** Used only after extraction or explicit user review. */
export function asIngredientText(value: string): IngredientText {
  return value as IngredientText
}

import { cropIngredientRegion } from './cropIngredientRegion'
import { extractIngredientSection } from './extractIngredientSection'
import { asRawOcrText } from './ocrTypes'
import type {
  IngredientOcrResult,
  IngredientRegionSource,
  IngredientSectionResult,
  NormalizedCropRectangle,
  OcrProgressCallback,
} from './ocrTypes'
import { withTesseractWorker } from './tesseractWorker'

const SECOND_VARIANT_THRESHOLD = 78
const MINIMUM_USABLE_CONFIDENCE = 35

interface VariantResult {
  section: IngredientSectionResult
  confidence: number | null
  preprocessing: 'color' | 'enhanced'
}

export class IngredientSectionNotFoundError extends Error {
  constructor() {
    super('Ingredienslistan kunde inte identifieras i det markerade området.')
    this.name = 'IngredientSectionNotFoundError'
  }
}

async function recognizeVariant(
  image: Blob,
  preprocessing: 'color' | 'enhanced',
  source: IngredientRegionSource,
  onProgress?: OcrProgressCallback,
): Promise<VariantResult> {
  return withTesseractWorker('ingredient', onProgress, async (worker, Tesseract) => {
    // Ingredient crops are dense horizontal paragraphs; SINGLE_BLOCK avoids the
    // whole-document column/table heuristics used during layout discovery.
    await worker.setParameters({
      tessedit_pageseg_mode: Tesseract.PSM.SINGLE_BLOCK,
      preserve_interword_spaces: '1',
      user_defined_dpi: '300',
    })
    const result = await worker.recognize(
      image,
      { rotateAuto: true },
      { text: true, blocks: true },
    )
    const confidence = Number.isFinite(result.data.confidence)
      ? result.data.confidence
      : null
    const section = extractIngredientSection(asRawOcrText(result.data.text), {
      requireHeading: source === 'automatic',
      confidence,
      minimumConfidence: MINIMUM_USABLE_CONFIDENCE,
    })

    return { section, confidence, preprocessing }
  })
}

function scoreVariant(result: VariantResult): number {
  if (!result.section.found) return -1
  return (
    (result.confidence ?? 0) +
    (result.section.headingFound ? 5 : 0) +
    Math.min(5, result.section.ingredientText.length / 30)
  )
}

export async function performIngredientOcr(
  preprocessedSource: Blob,
  crop: NormalizedCropRectangle,
  source: IngredientRegionSource,
  onProgress?: OcrProgressCallback,
): Promise<IngredientOcrResult> {
  const variants = await cropIngredientRegion(preprocessedSource, crop)
  const colorResult = await recognizeVariant(variants.color, 'color', source, onProgress)
  const colorConfidence = colorResult.confidence ?? 0
  const candidates = [colorResult]

  if (!colorResult.section.found || colorConfidence < SECOND_VARIANT_THRESHOLD) {
    const enhancedResult = await recognizeVariant(
      variants.enhanced,
      'enhanced',
      source,
      onProgress,
    )
    candidates.push(enhancedResult)
  }

  const best = candidates.sort((first, second) => scoreVariant(second) - scoreVariant(first))[0]
  if (!best?.section.found) throw new IngredientSectionNotFoundError()

  onProgress?.({ progress: 1, stage: 'ingredient' })
  return {
    ingredientText: best.section.ingredientText,
    confidence: best.confidence,
    source,
    preprocessing: best.preprocessing,
  }
}

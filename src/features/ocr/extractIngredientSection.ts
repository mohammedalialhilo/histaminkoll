import { detectNutritionSection, isNutritionValueLine } from './detectNutritionSection'
import type { IngredientSectionResult, IngredientText, RawOcrText } from './ocrTypes'
import { asIngredientText } from './ocrTypes'

const HEADING_PREFIX = String.raw`(?:ingred[i1l]\s*ens(?:er|f[öo0]\s*rteckning|liste)?|ingredients?)`
const INGREDIENT_HEADING_PATTERN = new RegExp(
  String.raw`^\s*${HEADING_PREFIX}(?:\s*\/\s*ingredients?)?\s*[:;,.|\-–—]?\s*`,
  'iu',
)

const STOP_HEADING_PATTERNS = [
  /^\s*n[äa]\s*rings?\s*(?:deklaration|v[äa]rde|inneh[åa]ll|information)\b/iu,
  /^\s*nutrition(?:\s+declaration|\s+facts|\s+information)?\b/iu,
  /^\s*energi(?:\s*$|\s+per\b|\s*\d)/iu,
  /^\s*f[öo]rvar(?:ing|as|ingsanvisning)?\b/iu,
  /^\s*b[äa]st\s+f[öo]re\b/iu,
  /^\s*netto(?:vikt|inneh[åa]ll)\b/iu,
  /^\s*tillverk(?:ad\s+av|are)\b/iu,
  /^\s*(?:konsument)?kontakt\b/iu,
  /^\s*[åa]tervinning\b/iu,
  /^\s*allergi(?:information)?\b/iu,
  /^\s*allergy(?:\s+information)?\b/iu,
]

const BARCODE_LINE_PATTERN = /^\s*(?:\d[\s-]*){8,14}\s*$/u
const PHONE_LINE_PATTERN = /^\s*(?:tel(?:efon)?[.:]?\s*)?\+?\d(?:[\s()-]*\d){7,}\s*$/iu
const BATCH_LINE_PATTERN = /^\s*(?:lot|batch|l|b[äa]st\s+f[öo]re)[\s.:#-]*[a-z0-9-]{4,}\s*$/iu
const ISOLATED_NUMBER_PATTERN = /^\s*\d{4,}\s*$/u
const ISOLATED_PERCENTAGE_PATTERN = /^\s*\d+(?:[.,]\d+)?\s*%\s*$/u
const POSTAL_CODE_PATTERN = /^\s*\d{3}\s?\d{2}\s+\p{L}/iu

export interface IngredientHeadingMatch {
  heading: string
  remainder: string
}

export function matchIngredientHeading(text: string): IngredientHeadingMatch | null {
  const normalized = text.normalize('NFKC').replace(/[\u00a0\u2007\u202f]/gu, ' ')
  const match = INGREDIENT_HEADING_PATTERN.exec(normalized)
  if (!match) return null

  return {
    heading: match[0].trim(),
    remainder: normalized.slice(match[0].length).trim(),
  }
}

export function isStopHeading(text: string): boolean {
  const normalized = text.normalize('NFKC').replace(/\s+/gu, ' ').trim()
  if (!normalized) return false
  return STOP_HEADING_PATTERNS.some((pattern) => pattern.test(normalized))
}

export function isPackagingNumberLine(text: string): boolean {
  if (/\bE\s*\d{3,4}[a-z]{0,3}\b/iu.test(text)) return false
  return (
    BARCODE_LINE_PATTERN.test(text) ||
    PHONE_LINE_PATTERN.test(text) ||
    BATCH_LINE_PATTERN.test(text) ||
    ISOLATED_NUMBER_PATTERN.test(text) ||
    ISOLATED_PERCENTAGE_PATTERN.test(text) ||
    POSTAL_CODE_PATTERN.test(text)
  )
}

function truncateAtInlineStop(text: string): string {
  const inlineStop = /(?:[.;]\s+|\s{2,})(?=(?:n[äa]rings|nutrition\b|f[öo]rvar|b[äa]st\s+f[öo]re|netto(?:vikt|inneh[åa]ll)|tillverk|konsumentkontakt|[åa]tervinning)\b)/iu
  const match = inlineStop.exec(text)
  return match?.index === undefined ? text : text.slice(0, match.index + 1)
}

export function cleanOcrIngredientText(text: string): IngredientText {
  const keptLines: string[] = []

  for (const sourceLine of text.normalize('NFKC').replace(/\r\n?/gu, '\n').split('\n')) {
    const line = sourceLine.replace(/[\u00a0\u2007\u202f]/gu, ' ').trim()
    if (!line) continue
    if (isStopHeading(line) || isNutritionValueLine(line)) break
    if (isPackagingNumberLine(line)) continue

    const heading = matchIngredientHeading(line)
    const withoutHeading = heading ? heading.remainder : line
    if (withoutHeading) keptLines.push(truncateAtInlineStop(withoutHeading))
  }

  const cleaned = keptLines
    .join('\n')
    .replace(/([\p{L}])\s*-\s*\n\s*([\p{Ll}])/gu, '$1$2')
    .replace(/\s*\n\s*/gu, ' ')
    .replace(/[ \t]+/gu, ' ')
    .replace(/\s+([,;.)])/gu, '$1')
    .replace(/([(])\s+/gu, '$1')
    .trim()

  return asIngredientText(cleaned)
}

function hasReadableIngredientContent(text: string): boolean {
  return /\p{L}{2,}/u.test(text) && !detectNutritionSection(text).isNutrition
}

export function extractIngredientSection(
  rawOcrText: RawOcrText,
  options: { requireHeading?: boolean; minimumConfidence?: number; confidence?: number | null } = {},
): IngredientSectionResult {
  const lines = rawOcrText.normalize('NFKC').replace(/\r\n?/gu, '\n').split('\n')
  const headingIndex = lines.findIndex((line) => matchIngredientHeading(line) !== null)
  const requireHeading = options.requireHeading ?? true

  if (headingIndex < 0 && requireHeading) {
    return { found: false, reason: 'missing_heading' }
  }

  const startIndex = headingIndex >= 0 ? headingIndex : 0
  const sectionLines: string[] = []

  for (let index = startIndex; index < lines.length; index += 1) {
    const line = lines[index]?.trim() ?? ''
    if (!line) continue
    if (index > startIndex && isStopHeading(line)) break

    if (index > startIndex && detectNutritionSection(line).isNutrition) break
    if (index > startIndex && isNutritionValueLine(line)) break
    sectionLines.push(line)
  }

  const ingredientText = cleanOcrIngredientText(sectionLines.join('\n'))
  if (!ingredientText || !hasReadableIngredientContent(ingredientText)) {
    const nutrition = detectNutritionSection(sectionLines.join('\n'))
    return { found: false, reason: nutrition.isNutrition ? 'nutrition_only' : 'empty_section' }
  }

  const confidence = options.confidence ?? 0
  if (
    options.minimumConfidence !== undefined &&
    confidence < options.minimumConfidence &&
    ingredientText.length < 12
  ) {
    return { found: false, reason: 'low_confidence' }
  }

  return {
    found: true,
    ingredientText,
    confidence,
    headingFound: headingIndex >= 0,
  }
}

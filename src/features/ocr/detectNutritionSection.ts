import type { NutritionDetection } from './ocrTypes'

const NUTRITION_LABEL_PATTERNS = [
  /\benergi\b/iu,
  /\bfett\b/iu,
  /\bvarav\s+m(?:ä|a)ttat\s+fett\b/iu,
  /\bkolhydrat(?:er)?\b/iu,
  /\bvarav\s+sockerarter\b/iu,
  /\bprotein\b/iu,
  /\b(?:kost)?fiber\b/iu,
  /\bsalt\b/iu,
]

const NUTRITION_VALUE_PATTERN = /\b\d+(?:[.,]\d+)?\s*(?:kJ|kcal|g|mg)\b/giu
const PER_AMOUNT_PATTERN = /\b(?:per|pr\.?|pro)\s*100\s*(?:g|ml)\b/iu

export function detectNutritionSection(text: string): NutritionDetection {
  const normalized = text.normalize('NFKC')
  const labelCount = NUTRITION_LABEL_PATTERNS.reduce(
    (count, pattern) => count + (pattern.test(normalized) ? 1 : 0),
    0,
  )
  const numericValueCount = [...normalized.matchAll(NUTRITION_VALUE_PATTERN)].length
  const hasPerAmount = PER_AMOUNT_PATTERN.test(normalized)
  const hasEnergyUnit = /\b(?:kJ|kcal)\b/iu.test(normalized)

  const score =
    labelCount * 2 +
    Math.min(numericValueCount, 4) +
    (hasPerAmount ? 3 : 0) +
    (hasEnergyUnit ? 2 : 0)

  // A single ingredient called "salt" or a percentage is never enough. A table needs
  // multiple contextual signals: labels plus measured values, or several labels.
  const isNutrition =
    (labelCount >= 2 && numericValueCount >= 1) ||
    (labelCount >= 3 && (hasPerAmount || hasEnergyUnit)) ||
    (hasPerAmount && numericValueCount >= 2)

  return { isNutrition, score, labelCount, numericValueCount }
}

export function isNutritionValueLine(text: string): boolean {
  const detection = detectNutritionSection(text)
  return (
    detection.isNutrition ||
    /^\s*\d+(?:[.,]\d+)?\s*(?:kJ|kcal|g|mg)(?:\s*\/\s*\d+(?:[.,]\d+)?\s*(?:kJ|kcal|g|mg))?\s*$/iu.test(
      text,
    ) ||
    (/^\s*(?:energi|fett|kolhydrat(?:er)?|protein|fiber|salt)\b/iu.test(text) &&
      /\d+(?:[.,]\d+)?\s*(?:kJ|kcal|g|mg)\b/iu.test(text))
  )
}

import { calculateOverallRating } from './calculateOverallRating'
import { assertSighiDatasetAvailable } from '../../data/sighi'
import {
  defaultIngredientMatchIndex,
  matchIngredient,
} from './matchIngredient'
import { parseIngredients } from './parseIngredients'
import type {
  IngredientAnalysis,
  IngredientMatchIndex,
  ProcessWarning,
} from './types'

const TRACE_DISCLAIMER =
  'Spårinformation hålls separat. HistaminKoll ersätter inte bedömning av allergivarningar.' as const

function uniqueProcessWarnings(warnings: readonly ProcessWarning[]): ProcessWarning[] {
  const seen = new Set<string>()
  return warnings.filter((warning) => {
    const key = `${warning.keyword}:${warning.observedForm}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

export function analyzeIngredients(
  input: string,
  index: IngredientMatchIndex = defaultIngredientMatchIndex,
): IngredientAnalysis {
  if (index === defaultIngredientMatchIndex) assertSighiDatasetAvailable()

  const parsed = parseIngredients(input)
  const ingredients = parsed.ingredients.map((ingredient) =>
    matchIngredient(ingredient, index),
  )
  const traceIngredients = parsed.traceIngredients.map((ingredient) =>
    matchIngredient(ingredient, index),
  )
  const overall = calculateOverallRating(ingredients)

  return {
    rawInput: parsed.rawInput,
    normalizedInput: parsed.normalizedInput,
    ingredients,
    traceIngredients,
    traceSection: {
      ...parsed.traceSection,
      disclaimer: TRACE_DISCLAIMER,
    },
    processWarnings: uniqueProcessWarnings(
      ingredients.flatMap((ingredient) => ingredient.processWarnings),
    ),
    overallKnownRating: overall.overallKnownRating,
    analysisComplete: overall.analysisComplete,
    overall,
  }
}

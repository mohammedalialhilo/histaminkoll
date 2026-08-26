import type {
  IngredientAnalysisResult,
  NonNumericCompatibilityRating,
  NumericCompatibilityRating,
  OverallRatingResult,
} from './types'

function isNumericRating(value: unknown): value is NumericCompatibilityRating {
  return typeof value === 'number' && [0, 1, 2, 3].includes(value)
}

function isNonNumericRating(value: unknown): value is NonNumericCompatibilityRating {
  return value === '?' || value === '-'
}

export function calculateOverallRating(
  ingredients: readonly IngredientAnalysisResult[],
): OverallRatingResult {
  const confirmedMatches = ingredients.filter(
    (ingredient) => ingredient.matchStatus === 'matched',
  )
  const numericRatings = confirmedMatches
    .map((ingredient) => ingredient.rating)
    .filter(isNumericRating)
  const overallKnownRating = numericRatings.length
    ? (Math.max(...numericRatings) as NumericCompatibilityRating)
    : null
  const nonNumericRatings = confirmedMatches.flatMap((ingredient) =>
    isNonNumericRating(ingredient.rating) && ingredient.matchedName
      ? [
          {
            originalText: ingredient.originalText,
            matchedName: ingredient.matchedName,
            rating: ingredient.rating,
          },
        ]
      : [],
  )
  const unresolvedIngredients = ingredients
    .filter(
      (ingredient) =>
        ingredient.matchStatus !== 'matched' || !ingredient.derivationComplete,
    )
    .map((ingredient) => ingredient.originalText)
  const analysisComplete =
    ingredients.length > 0 &&
    unresolvedIngredients.length === 0 &&
    nonNumericRatings.length === 0 &&
    numericRatings.length === ingredients.length

  if (overallKnownRating === null) {
    return {
      overallKnownRating: null,
      analysisComplete: false,
      status: 'cannot_assess',
      label: 'Kan inte bedömas',
      nonNumericRatings,
      unresolvedIngredients,
    }
  }

  if (!analysisComplete) {
    return {
      overallKnownRating,
      analysisComplete: false,
      status: 'partial',
      label: 'Delvis analys – alla ingredienser kunde inte bedömas.',
      nonNumericRatings,
      unresolvedIngredients,
    }
  }

  return {
    overallKnownRating,
    analysisComplete: true,
    status: 'complete',
    label: 'Analys klar',
    nonNumericRatings: [],
    unresolvedIngredients: [],
  }
}

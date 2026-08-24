import {
  analyzeIngredients,
  calculateOverallRating,
  createIngredientMatchIndex,
  matchIngredient,
  parseIngredients,
} from '../../src/features/analyzer'
import type { HistamineItem } from '../../src/types/histamineItem'

function nonNumericFixture(rating: '?' | '-'): HistamineItem {
  const name = rating === '?' ? 'frågeteckenvara' : 'streckvara'
  return {
    id: `non-numeric-${rating}`,
    category: 'Test',
    name,
    aliases: [],
    rating,
    triggers: {
      highlyPerishable: false,
      highHistamine: false,
      otherBiogenicAmines: false,
      liberator: false,
      daoBlocker: false,
    },
    sourceColumns: {
      histamineCompatibility: rating,
      richInHistamine: null,
      otherAmines: null,
      liberator: null,
      blocker: null,
    },
    source: {
      page: 4,
    },
  }
}

describe('totalbedömning', () => {
  it('analyserar den svenska exempelsträngen utan att kasta okända ingredienser', () => {
    const result = analyzeIngredients(
      'Ingredienser: vetemjöl, vatten, tomat 15 %, citronsyra (E330), natriumbensoat (E211).',
    )

    expect(result.ingredients.map((ingredient) => ingredient.originalText)).toEqual([
      'vetemjöl',
      'vatten',
      'tomat 15 %',
      'citronsyra (E330)',
      'natriumbensoat (E211)',
    ])
    expect(result.ingredients.map((ingredient) => ingredient.matchStatus)).toEqual([
      'unknown',
      'unknown',
      'matched',
      'matched',
      'matched',
    ])
    expect(result.ingredients[2]).toMatchObject({
      percentage: 15,
      matchedName: 'tomat',
      rating: 2,
    })
    expect(result).toMatchObject({
      overallKnownRating: 2,
      analysisComplete: false,
      overall: { status: 'partial' },
    })
  })

  it.each([
    ['broccoli, havre, hönsägg', 1],
    ['broccoli, hönsägg, E211', 2],
    ['broccoli, tonfisk', 3],
  ] as const)('använder högsta bekräftade rating för %s', (input, expectedRating) => {
    const result = analyzeIngredients(input)

    expect(result.overallKnownRating).toBe(expectedRating)
    expect(result.analysisComplete).toBe(true)
  })

  it('returnerar en delvis analys när en ingrediens är okänd', () => {
    const result = analyzeIngredients('broccoli, okänd specialingrediens')

    expect(result.ingredients).toHaveLength(2)
    expect(result.ingredients[1]?.matchStatus).toBe('unknown')
    expect(result).toMatchObject({
      overallKnownRating: 0,
      analysisComplete: false,
      overall: {
        status: 'partial',
        label: 'Delvis analys – alla ingredienser kunde inte bedömas.',
        unresolvedIngredients: ['okänd specialingrediens'],
      },
    })
  })

  it('returnerar Kan inte bedömas när inget matchas', () => {
    const result = analyzeIngredients('okänd alfa, okänd beta')

    expect(result).toMatchObject({
      overallKnownRating: null,
      analysisComplete: false,
      overall: { status: 'cannot_assess', label: 'Kan inte bedömas' },
    })
  })

  it('konverterar aldrig ? eller - till siffror', () => {
    const items = [nonNumericFixture('?'), nonNumericFixture('-')]
    const index = createIngredientMatchIndex(items)
    const parsed = parseIngredients('frågeteckenvara, streckvara').ingredients
    const matches = parsed.map((ingredient) => matchIngredient(ingredient, index))
    const overall = calculateOverallRating(matches)

    expect(matches.map((match) => match.rating)).toEqual(['?', '-'])
    expect(overall).toMatchObject({
      overallKnownRating: null,
      analysisComplete: false,
      status: 'cannot_assess',
    })
    expect(overall.nonNumericRatings.map((entry) => entry.rating)).toEqual(['?', '-'])
  })

  it('skapar processvarning utan att ändra matchad rating', () => {
    const result = analyzeIngredients('ekologisk rökt broccoli')
    const broccoli = result.ingredients[0]

    expect(broccoli).toMatchObject({ matchStatus: 'matched', rating: 0 })
    expect(broccoli?.processWarnings.map((warning) => warning.keyword)).toContain('rökt')
    expect(result.processWarnings).toHaveLength(1)
  })

  it('returnerar källsida och svensk anmärkning för en matchad post', () => {
    const ricotta = analyzeIngredients('ricotta').ingredients[0]

    expect(ricotta).toMatchObject({
      matchStatus: 'matched',
      matchedName: 'ricotta',
      rating: 0,
      category: 'Animaliska livsmedel',
      subcategory: 'Mjölkprodukter',
      sourcePage: 5,
      notes: 'Framställs vanligtvis med →citronsyra',
    })
  })

  it('håller kan innehålla spår av utanför huvudindexet', () => {
    const result = analyzeIngredients(
      'Ingredienser: broccoli. Kan innehålla spår av tonfisk, mjölk.',
    )

    expect(result.ingredients.map((ingredient) => ingredient.originalText)).toEqual([
      'broccoli',
    ])
    expect(result.traceIngredients.map((ingredient) => ingredient.originalText)).toEqual([
      'tonfisk',
      'mjölk',
    ])
    expect(result.overallKnownRating).toBe(0)
    expect(result.analysisComplete).toBe(true)
    expect(result.traceSection).toMatchObject({
      detected: true,
      kind: 'may_contain_traces',
    })
    expect(result.traceSection.disclaimer).toContain('allergivarningar')
  })
})

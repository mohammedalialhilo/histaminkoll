import {
  analyzeIngredients,
  createIngredientMatchIndex,
  matchIngredient,
  parseIngredients,
} from '../../src/features/analyzer'
import type { HistamineItem } from '../../src/types/histamineItem'

function analyzeOne(input: string) {
  const result = analyzeIngredients(input).ingredients[0]
  expect(result).toBeDefined()
  return result as NonNullable<typeof result>
}

function fixtureItem(
  name: string,
  rating: HistamineItem['rating'],
  options: {
    aliases?: string[]
    page?: number
    highHistamine?: boolean
    liberator?: boolean
  } = {},
): HistamineItem {
  return {
    id: `fixture-${name.replace(/\s+/gu, '-').toLocaleLowerCase('sv-SE')}`,
    category: 'Testkategori',
    name,
    aliases: options.aliases ?? [],
    rating,
    triggers: {
      highlyPerishable: false,
      highHistamine: options.highHistamine ?? false,
      otherBiogenicAmines: false,
      liberator: options.liberator ?? false,
      daoBlocker: false,
    },
    sourceColumns: {
      histamineCompatibility: rating,
      richInHistamine: options.highHistamine ? 'H' : null,
      otherAmines: null,
      liberator: options.liberator ? 'L' : null,
      blocker: null,
    },
    source: { page: options.page ?? 4 },
  }
}

describe('härledd ingrediensbedömning', () => {
  it('does not classify tomato puree as rating 0 when tomato is rating 2', () => {
    const result = analyzeOne('tomatpuré')

    expect(result).toMatchObject({
      matchStatus: 'matched',
      matchType: 'derived',
      matchMethod: 'derived_base',
      matchedName: 'tomat',
      rating: 2,
      effectiveRating: 2,
      derivationComplete: true,
    })
    expect(result.derivedFrom).toEqual([
      expect.objectContaining({ name: 'tomat', rating: 2, sourcePage: 11 }),
    ])
    expect(result.triggerLabels).toEqual(expect.arrayContaining(['H', 'L']))
  })

  it.each([
    'tomatpuré',
    'tomatpure',
    'tomatpuré 60 %',
    'ekologisk tomatpuré',
    'koncentrerad tomatpuré',
    'tomatpasta',
    'tomatkoncentrat',
    'koncentrerad tomat',
  ])('härleder %s konservativt från tomat', (input) => {
    expect(analyzeOne(input)).toMatchObject({
      matchType: 'derived',
      matchedName: 'tomat',
      rating: 2,
      effectiveRating: 2,
    })
  })

  it.each([
    ['äppelpuré', 'äpple', 0],
    ['äppelmos', 'äpple', 0],
    ['äpple mos', 'äpple', 0],
    ['jordgubbspuré', 'jordgubbar, jordgubbe', 2],
    ['bananpuré', 'banan', 2],
    ['mangopuré', 'mango, mangofrukt', 1],
    ['hallonpuré', 'hallon', 2],
    ['morotspuré', 'morot', 0],
  ] as const)('härleder %s från den exakta basen %s', (input, base, rating) => {
    expect(analyzeOne(input)).toMatchObject({
      matchStatus: 'matched',
      matchType: 'derived',
      matchedName: base,
      rating,
      effectiveRating: rating,
    })
  })

  it('låter tomatpuré höja produktens totalindex över rating 0-ingredienser', () => {
    const result = analyzeIngredients('tomatpuré, broccoli')

    expect(result.ingredients.map(({ rating }) => rating)).toEqual([2, 0])
    expect(result.overallKnownRating).toBe(2)
    expect(result.analysisComplete).toBe(true)
  })

  it('använder högsta bekräftade föräldrarating för sammansatt puré', () => {
    const result = analyzeOne('äppel- och jordgubbspuré')

    expect(result).toMatchObject({
      matchStatus: 'matched',
      matchType: 'compound_derived',
      rating: 2,
      effectiveRating: 2,
      derivationComplete: true,
    })
    expect(result.derivedFrom.map(({ name, rating }) => ({ name, rating }))).toEqual([
      { name: 'äpple', rating: 0 },
      { name: 'jordgubbar, jordgubbe', rating: 2 },
    ])
  })

  it('gissar inte när en sammansatt bas är tvetydig', () => {
    const result = analyzeOne('tomat- och paprikapuré')

    expect(result.matchStatus).toBe('possible_match')
    expect(result.matchType).toBe('possible_match')
    expect(result.rating).toBeNull()
    expect(result.effectiveRating).toBeNull()
    expect(result.unresolvedDerivedParts).toContain('paprika')
  })

  it('låter en uttryckligen deklarerad inre ingrediens höja men aldrig sänka rating', () => {
    const result = analyzeIngredients('Tomatpuré (tomat, tonfisk)')
    const puree = result.ingredients[0]

    expect(puree).toMatchObject({
      matchStatus: 'matched',
      matchType: 'compound_derived',
      rating: 3,
      effectiveRating: 3,
      derivationComplete: true,
    })
    expect(puree?.derivedFrom.map(({ name }) => name)).toEqual(['tomat', 'tonfisk'])
    expect(result.overallKnownRating).toBe(3)
    expect(result.analysisComplete).toBe(true)
  })

  it('behåller känd miniminivå men gör analysen ofullständig vid okänd inre ingrediens', () => {
    const result = analyzeIngredients('Tomatpuré (tomat, salt)')
    const puree = result.ingredients[0]

    expect(puree).toMatchObject({
      matchStatus: 'matched',
      rating: 2,
      effectiveRating: 2,
      derivationComplete: false,
      unresolvedDerivedParts: ['salt'],
    })
    expect(result).toMatchObject({
      overallKnownRating: 2,
      analysisComplete: false,
      overall: { status: 'partial' },
    })
  })

  it('låter en explicit post vinna över en härledd förälder även vid lägre rating', () => {
    const index = createIngredientMatchIndex([
      fixtureItem('tomat', 2, { highHistamine: true, liberator: true }),
      fixtureItem('tomatjuice', 0),
    ])
    const ingredient = parseIngredients('tomatjuice').ingredients[0]
    expect(ingredient).toBeDefined()

    const result = matchIngredient(ingredient as NonNullable<typeof ingredient>, index)
    expect(result).toMatchObject({
      matchStatus: 'matched',
      matchType: 'exact',
      matchMethod: 'exact_name',
      matchedName: 'tomatjuice',
      rating: 0,
      effectiveRating: 0,
      derivedFrom: [],
    })
  })

  it('använder den verkliga explicita posten för tomatjuice', () => {
    expect(analyzeOne('tomatjuice')).toMatchObject({
      matchStatus: 'matched',
      matchType: 'exact',
      matchMethod: 'exact_name',
      matchedName: 'Tomatjuice',
      rating: 2,
      derivedFrom: [],
    })
  })

  it('matchar citronsyra och E330 explicit och härleder aldrig från citron', () => {
    for (const input of ['citronsyra', 'E330']) {
      const result = analyzeOne(input)
      expect(result).toMatchObject({
        matchStatus: 'matched',
        rating: 1,
        derivedFrom: [],
      })
      expect(result.matchType).toMatch(/alias|e_number/u)
      expect(result.matchedName).toMatch(/citronsyra|E330/iu)
      expect(result.matchedName).not.toBe('citron')
    }
  })

  it('gör aldrig en okänd ingrediens till rating 0', () => {
    const result = analyzeOne('fantasiingrediens')

    expect(result).toMatchObject({
      matchStatus: 'unknown',
      matchType: 'unknown',
      rating: null,
      effectiveRating: null,
      derivedFrom: [],
    })
  })

  it.each(['citronextrakt', 'äppelpulver', 'mangojuice', 'hallonsaft']) (
    'ärver inte risk enbart genom den ej generiska suffixformen %s',
    (input) => {
      const result = analyzeOne(input)
      expect(result.matchType).not.toMatch(/derived/u)
      expect(result.rating).toBeNull()
    },
  )
})

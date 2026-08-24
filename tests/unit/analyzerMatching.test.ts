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
  rating: HistamineItem['rating'],
  name = 'specialvara',
): HistamineItem {
  return {
    id: `fixture-${String(rating)}`,
    category: 'Testkategori',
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

describe('konservativ ingrediensmatchning', () => {
  it('matchar exakt namn med svenska å, ä, ö och skiftlägesoberoende', () => {
    const result = analyzeOne('RÅG')

    expect(result.matchStatus).toBe('matched')
    expect(result.matchMethod).toBe('exact_name')
    expect(result.matchedName?.toLocaleLowerCase('sv-SE')).toBe('råg')
  })

  it('matchar ett exakt alias', () => {
    const result = analyzeOne('hönsägg')

    expect(result).toMatchObject({
      matchStatus: 'matched',
      matchMethod: 'exact_alias',
      matchedName: 'ägg, hönsägg, hela ägg',
      rating: 1,
    })
  })

  it.each(['E211', 'E 211', 'e211', 'e 211', 'E 2 1 1'])(
    'matchar E-numret %s exakt och deterministiskt',
    (input) => {
      const result = analyzeOne(input)

      expect(result).toMatchObject({
        matchStatus: 'matched',
        matchMethod: 'exact_e_number',
        rating: 2,
      })
      expect(result.triggerLabels).toContain('L')
      expect(result.matchedName).toContain('E211')
    },
  )

  it('använder längsta kända fras när resterande ord är ofarliga formatmodifierare', () => {
    const result = analyzeOne('ekologisk broccoli')

    expect(result).toMatchObject({
      matchStatus: 'matched',
      matchMethod: 'longest_phrase',
      matchedName: 'broccoli',
      rating: 0,
    })
  })

  it('presenterar en mycket försiktig stavningskandidat som possible_match', () => {
    const result = analyzeOne('broccolli')

    expect(result.matchStatus).toBe('possible_match')
    expect(result.matchMethod).toBe('cautious_candidate')
    expect(result.confidence).toBeLessThanOrEqual(0.85)
    expect(result.matchedName).toBeNull()
    expect(result.rating).toBeNull()
    expect(result.candidates.some((candidate) => candidate.matchedName === 'broccoli')).toBe(
      true,
    )
  })

  it('gör en källkonflikt till possible_match', () => {
    const result = analyzeOne('goudaost')

    expect(result.matchStatus).toBe('possible_match')
    expect(new Set(result.candidates.map((candidate) => candidate.rating))).toEqual(
      new Set([0, 2]),
    )
    expect(result.rating).toBeNull()
  })

  it('behåller en okänd ingrediens som unknown', () => {
    const result = analyzeOne('xyzq påhittad ingrediens')

    expect(result).toMatchObject({
      originalText: 'xyzq påhittad ingrediens',
      matchStatus: 'unknown',
      matchedName: null,
      rating: null,
      matchMessage: 'Ingrediensen kunde inte matchas tillförlitligt mot databasen.',
    })
  })

  it.each([
    ['ägg', 'matched', 1, 4],
    ['äggula', 'matched', 0, 4],
    ['mjölk', 'possible_match', null, null],
    ['mozzarella', 'matched', 0, 4],
    ['salami', 'matched', 3, 5],
    ['kyckling', 'matched', 0, 5],
    ['tonfisk', 'matched', 3, 6],
    ['ris', 'matched', 0, 7],
    ['vete', 'matched', 1, 7],
    ['tomat', 'matched', 2, 11],
    ['avokado', 'matched', 2, 12],
    ['äpple', 'matched', 0, 12],
    ['apelsin', 'matched', 3, 12],
    ['citronsyra', 'matched', 1, 19],
    ['E330', 'matched', 1, 22],
    ['E211', 'matched', 2, 21],
    ['natriumbensoat', 'matched', 2, 26],
    ['E621', 'matched', 2, 24],
    ['glutamat', 'matched', 2, 23],
    ['okänd ingrediens', 'unknown', null, null],
  ] as const)(
    'ger källtroget och konservativt releaseutfall för %s',
    (input, matchStatus, rating, sourcePage) => {
      expect(analyzeOne(input)).toMatchObject({ matchStatus, rating, sourcePage })
    },
  )

  it.each([
    ['broccoli', 0],
    ['hönsägg', 1],
    ['E211', 2],
    ['tonfisk', 3],
    ['bambuskott', '?'],
  ] as const)('bevarar rating för %s', (input, expectedRating) => {
    expect(analyzeOne(input).rating).toBe(expectedRating)
  })

  it('bevarar rating - med en typad källpost', () => {
    const index = createIngredientMatchIndex([fixtureItem('-')])
    const ingredient = parseIngredients('specialvara').ingredients[0]
    expect(ingredient).toBeDefined()

    const result = matchIngredient(ingredient as NonNullable<typeof ingredient>, index)
    expect(result).toMatchObject({ matchStatus: 'matched', rating: '-' })
  })

  it('returnerar H!, H, A, L och B samt färskhetsflaggan', () => {
    const freshnessSensitive = analyzeOne('fisk (fryst eller nyfångad)')
    const highHistamine = analyzeOne('tonfisk')
    const liberator = analyzeOne('hönsägg')
    const blocker = analyzeOne('Grönt Te')

    expect(freshnessSensitive.triggerLabels).toEqual(expect.arrayContaining(['H!', 'A']))
    expect(freshnessSensitive).toMatchObject({
      freshnessSensitive: true,
      freshnessLabel: 'Färskhetskänslig',
    })
    expect(highHistamine.triggerLabels).toEqual(expect.arrayContaining(['H', 'A']))
    expect(liberator.triggerLabels).toContain('L')
    expect(blocker.triggerLabels).toContain('B')
  })
})

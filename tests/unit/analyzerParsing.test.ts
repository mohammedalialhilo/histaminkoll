import {
  detectProcessWarnings,
  extractNormalizedENumbers,
  normalizeIngredientText,
  parseIngredients,
} from '../../src/features/analyzer'

describe('ingredienstext och parsning', () => {
  it('läser en svensk ingredienslista med komma, parentes, procent och rubrik', () => {
    const parsed = parseIngredients(
      'Ingredienser: vetemjöl, vatten, tomat 15 %, citronsyra (E330), natriumbensoat (E211).',
    )

    expect(parsed.ingredients.map((ingredient) => ingredient.originalText)).toEqual([
      'vetemjöl',
      'vatten',
      'tomat 15 %',
      'citronsyra (E330)',
      'natriumbensoat (E211)',
    ])
    expect(parsed.ingredients[2]?.percentage).toBe(15)
    expect(parsed.ingredients[3]?.originalText).toBe('citronsyra (E330)')
  })

  it('stöder semikolon och radbrytningar utan att dela inne i parenteser', () => {
    const parsed = parseIngredients(
      'Ingrediensförteckning: vatten; arom (citron, lime)\nÄGG',
    )

    expect(parsed.ingredients.map((ingredient) => ingredient.originalText)).toEqual([
      'vatten',
      'arom (citron, lime)',
      'ÄGG',
    ])
  })

  it('bevarar decimalprocent med svenskt decimalkomma', () => {
    const parsed = parseIngredients('tomat 1,5 %, vatten')

    expect(parsed.ingredients).toHaveLength(2)
    expect(parsed.ingredients[0]).toMatchObject({
      originalText: 'tomat 1,5 %',
      percentage: 1.5,
    })
  })

  it('hanterar enkla OCR-formatfel konservativt', () => {
    expect(normalizeIngredientText('Ingredienser | natrium-\nbensoat • E 2 1 1')).toBe(
      'natriumbensoat , E 2 1 1',
    )
    expect(extractNormalizedENumbers('Natriumbensoat (E 2 1 1)')).toEqual(['e211'])
    expect(parseIngredients('Ingrediensforteckning: ägg').ingredients[0]?.originalText).toBe(
      'ägg',
    )
  })

  it('skapar inga ingredienser av enbart skiljetecken', () => {
    expect(parseIngredients('Ingredienser: , ;\n() --- !!!').ingredients).toEqual([])
  })

  it('identifierar processord utan att skapa en rating', () => {
    const warnings = detectProcessWarnings(
      'fermenterad, fermenterat, jäst, lagrad, mogna, mognad, rökt, torkad, inlagd, syrad, kulturerad',
    )

    expect(warnings.map((warning) => warning.keyword)).toEqual([
      'fermenterad',
      'fermenterat',
      'jäst',
      'lagrad',
      'mogna',
      'mognad',
      'rökt',
      'torkad',
      'inlagd',
      'syrad',
      'kulturerad',
    ])
    expect(warnings.every((warning) => warning.message.includes('inte ändrats'))).toBe(true)
  })

  it.each([
    ['kan innehålla spår av', 'may_contain_traces'],
    ['kan innehålla', 'may_contain'],
  ] as const)('håller sektionen "%s" separat', (tracePhrase, expectedKind) => {
    const parsed = parseIngredients(
      `Ingredienser: vatten, broccoli. ${tracePhrase} mjölk, nötter.`,
    )

    expect(parsed.ingredients.map((ingredient) => ingredient.originalText)).toEqual([
      'vatten',
      'broccoli',
    ])
    expect(parsed.traceIngredients.map((ingredient) => ingredient.originalText)).toEqual([
      'mjölk',
      'nötter',
    ])
    expect(parsed.traceSection).toMatchObject({ detected: true, kind: expectedKind })
  })
})

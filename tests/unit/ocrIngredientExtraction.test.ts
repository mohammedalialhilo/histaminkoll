import { analyzeIngredients } from '../../src/features/analyzer'
import {
  asRawOcrText,
  cleanOcrIngredientText,
  detectIngredientRegion,
  detectNutritionSection,
  extractIngredientSection,
  isPackagingNumberLine,
  isStopHeading,
  matchIngredientHeading,
} from '../../src/features/ocr'
import type { OcrLayoutResult, OcrLine } from '../../src/features/ocr'

const WHOLE_LABEL = `FELIX
TOMATKETCHUP
MINDRE SOCKER & SALT

EN FLASKA ÄKTA SVENSK TOMAT...

INGREDIENSER:
Tomat 60 %, socker, ättika, modifierad stärkelse,
salt, kryddor.

NÄRINGSVÄRDE PER 100 G
Energi 309 kJ / 73 kcal
Fett 0 g
varav mättat fett 0 g
Kolhydrat 16 g
varav sockerarter 12 g
Protein 1,3 g
Salt 1,3 g

7316110002142`

describe('ingrediensrubriker', () => {
  it.each([
    'INGREDIENSER:',
    'Ingredienser',
    'INGREDIENS',
    'Ingrediensförteckning:',
    'INGREDIENSFÖRTECKNING',
    'Ingredients:',
    'INGREDIENTS',
    'Ingrediensliste',
    'Ingredienser / Ingredients',
    'INGREDlENSER:',
    'INGREDI ENSER:',
  ])('identifierar den konservativa rubriken %s', (heading) => {
    expect(matchIngredientHeading(`${heading} Tomat, salt`)).toMatchObject({
      remainder: 'Tomat, salt',
    })
  })

  it('matchar inte marknadsföring eller godtyckligt liknande ord', () => {
    expect(matchIngredientHeading('INGEN SOCKER TILLSATT')).toBeNull()
    expect(matchIngredientHeading('Produktens ingrediensrika smak')).toBeNull()
  })
})

describe('stoppsektioner och nutrition', () => {
  it.each([
    'NÄRINGSDEKLARATION',
    'Näringsvärde per 100 g',
    'NÄRINGSINNEHÅLL',
    'Nutrition declaration',
    'ENERGI',
    'Förvaras kallt',
    'Bäst före',
    'Nettovikt',
    'Tillverkad av',
    'Konsumentkontakt',
    'Återvinning',
  ])('stoppar vid rubriken %s', (heading) => {
    expect(isStopHeading(heading)).toBe(true)
  })

  it('klassificerar en näringstabell genom kontext', () => {
    expect(
      detectNutritionSection(
        'Energi 309 kJ / 73 kcal\nFett 0 g\nKolhydrat 16 g\nProtein 1,3 g\nSalt 1,3 g',
      ).isNutrition,
    ).toBe(true)
  })

  it('klassificerar inte salt som nutrition när det är en ingrediens', () => {
    expect(detectNutritionSection('Tomat, socker, ättika, salt.').isNutrition).toBe(false)
  })
})

describe('extraktion och städning', () => {
  it('extraherar endast ingredienslistan ur en realistisk hel etikett', () => {
    const result = extractIngredientSection(asRawOcrText(WHOLE_LABEL))

    expect(result).toMatchObject({ found: true, headingFound: true })
    if (!result.found) return
    expect(result.ingredientText).toBe(
      'Tomat 60 %, socker, ättika, modifierad stärkelse, salt, kryddor.',
    )
    expect(result.ingredientText).not.toMatch(/Energi|Protein|kcal|731611/iu)
  })

  it('bevarar salt i ingredienser men avvisar salt i näringstabellen', () => {
    const result = extractIngredientSection(
      asRawOcrText(`INGREDIENSER:
Tomat, socker, ättika, salt.

NÄRINGSVÄRDE
Protein 1,2 g
Salt 0,8 g`),
    )

    expect(result.found && result.ingredientText).toBe('Tomat, socker, ättika, salt.')
  })

  it('bevarar E-nummer, procent, parenteser och svenska tecken', () => {
    const result = extractIngredientSection(
      asRawOcrText(`INGREDIENSER
Vatten 50 %, socker, citronsyra (E330), konserveringsmedel E 211, ättika.
NÄRINGSDEKLARATION
Energi 100 kJ`),
    )

    expect(result.found && result.ingredientText).toBe(
      'Vatten 50 %, socker, citronsyra (E330), konserveringsmedel E 211, ättika.',
    )
  })

  it('stödjer ingredienser på samma rad som rubriken och över flera rader', () => {
    const result = extractIngredientSection(
      asRawOcrText('H1 PRODUKT\nIngredienser: tomat, modifierad stär-\nkelse,\nsalt.\nFörvaring'),
    )

    expect(result.found && result.ingredientText).toBe(
      'tomat, modifierad stärkelse, salt.',
    )
  })

  it('misslyckas stängt när en rubrik saknas', () => {
    const result = extractIngredientSection(
      asRawOcrText('TOMATKETCHUP\nMINDRE SOCKER\nNÄRINGSDEKLARATION\nEnergi 100 kJ'),
    )

    expect(result).toEqual({ found: false, reason: 'missing_heading' })
  })

  it('tillåter rubriklös text endast efter manuell beskärning', () => {
    const result = extractIngredientSection(asRawOcrText('Tomat, socker, ättika, salt.'), {
      requireHeading: false,
      confidence: 88,
    })

    expect(result.found && result.ingredientText).toBe('Tomat, socker, ättika, salt.')
  })

  it('avvisar en mycket kort lågkonfidensläsning', () => {
    expect(
      extractIngredientSection(asRawOcrText('Ingredienser: xz'), {
        confidence: 20,
        minimumConfidence: 35,
      }),
    ).toEqual({ found: false, reason: 'low_confidence' })
  })

  it('tar bort streckkoder och telefonnummer men aldrig E-nummer', () => {
    expect(isPackagingNumberLine('7316110002142')).toBe(true)
    expect(isPackagingNumberLine('+46 (0)8 123 45 67')).toBe(true)
    expect(isPackagingNumberLine('E211')).toBe(false)
    expect(cleanOcrIngredientText('Ingredienser: vatten, E211\n7316110002142')).toBe(
      'vatten, E211',
    )
  })
})

function makeLine(
  text: string,
  y: number,
  options: { x?: number; width?: number; confidence?: number; blockIndex?: number } = {},
): OcrLine {
  const x = options.x ?? 100
  const width = options.width ?? 700
  return {
    text,
    confidence: options.confidence ?? 90,
    bbox: { x0: x, y0: y, x1: x + width, y1: y + 35 },
    words: [],
    blockIndex: options.blockIndex ?? 0,
    paragraphIndex: 0,
    lineIndex: y,
  }
}

function makeLayout(lines: OcrLine[]): OcrLayoutResult {
  return {
    rawOcrText: asRawOcrText(lines.map((line) => line.text).join('\n')),
    confidence: 90,
    blocks: [],
    lines,
    imageWidth: 1000,
    imageHeight: 1400,
  }
}

describe('automatisk regiondetektion', () => {
  it('bygger en beskärning från rubrik till stoppsektion', () => {
    const region = detectIngredientRegion(
      makeLayout([
        makeLine('TOMATKETCHUP', 50),
        makeLine('INGREDIENSER:', 300),
        makeLine('Tomat 60 %, socker, ättika,', 350),
        makeLine('modifierad stärkelse, salt.', 400),
        makeLine('NÄRINGSVÄRDE PER 100 G', 470),
        makeLine('Energi 309 kJ', 520),
      ]),
    )

    expect(region).not.toBeNull()
    expect(region?.stoppedByHeading).toBe(true)
    expect(region?.crop.y).toBeLessThan(300)
    expect((region?.crop.y ?? 0) + (region?.crop.height ?? 0)).toBeLessThan(470)
    expect(region?.normalizedCrop.width).toBeGreaterThan(0)
  })

  it('misslyckas utan en tillförlitlig ingrediensrubrik', () => {
    expect(
      detectIngredientRegion(
        makeLayout([
          makeLine('TOMATKETCHUP', 50),
          makeLine('NÄRINGSDEKLARATION', 300),
          makeLine('Energi 309 kJ', 350),
        ]),
      ),
    ).toBeNull()
  })
})

describe('integration: hel etikett till analys', () => {
  it('låter aldrig marknadsföring eller näringsdata bli ingredienskandidater', () => {
    const section = extractIngredientSection(asRawOcrText(WHOLE_LABEL))
    expect(section.found).toBe(true)
    if (!section.found) return

    const analysis = analyzeIngredients(section.ingredientText)
    const candidates = analysis.ingredients.map((ingredient) => ingredient.originalText)
    expect(candidates).toEqual([
      'Tomat 60 %',
      'socker',
      'ättika',
      'modifierad stärkelse',
      'salt',
      'kryddor',
    ])
    expect(candidates.join(' ')).not.toMatch(
      /FELIX|TOMATKETCHUP|Energi|Protein|Kolhydrat|varav mättat fett|kcal/iu,
    )
  })
})

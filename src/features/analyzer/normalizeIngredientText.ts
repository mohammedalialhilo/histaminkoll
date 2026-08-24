import { normalizeIngredientTerm } from '../../lib/normalizeIngredient'

const INGREDIENT_HEADER_PATTERN =
  /^\s*(?:ingredienser|ingrediensf(?:ö|o)rteckning)\s*[:,;.|-]?\s*/iu
const PERCENTAGE_PATTERN = /\b(\d+(?:[.,]\d+)?)\s*%/u
const ALL_PERCENTAGES_PATTERN = /\b\d+(?:[.,]\d+)?\s*%/gu
const E_NUMBER_PATTERN = /\b[eE][\s-]*((?:\d[\s-]*){3,4})([a-z]{0,3})\b/giu

/**
 * Gör en varsam formatstädning inför parsning. Skiftläge, procent och ordalydelse
 * bevaras så att varje resultat kan visa användarens ingredienstext.
 */
export function normalizeIngredientText(input: string): string {
  return input
    .normalize('NFKC')
    .replace(/\r\n?/g, '\n')
    .replace(/([\p{L}])-\s*\n\s*([\p{L}])/gu, '$1$2')
    .replace(/[\u00a0\u2007\u202f]/g, ' ')
    .replace(/[•·▪●|]/g, ',')
    .replace(INGREDIENT_HEADER_PATTERN, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .trim()
}

export function stripPercentages(value: string): string {
  return value.replace(ALL_PERCENTAGES_PATTERN, ' ').replace(/\s+/g, ' ').trim()
}

export function extractPercentage(value: string): number | null {
  const match = PERCENTAGE_PATTERN.exec(value)
  if (!match?.[1]) {
    return null
  }

  const percentage = Number.parseFloat(match[1].replace(',', '.'))
  return Number.isFinite(percentage) ? percentage : null
}

export function stripParentheticalText(value: string): string {
  let result = value
  let previous = ''

  while (result !== previous) {
    previous = result
    result = result.replace(/\s*\([^()]*\)/g, ' ')
  }

  return result.replace(/\s+/g, ' ').trim()
}

/** Returnerar E-nummer i en gemensam form, exempelvis `e211`. */
export function extractNormalizedENumbers(value: string): string[] {
  const matches = new Set<string>()

  for (const match of value.matchAll(E_NUMBER_PATTERN)) {
    const digits = match[1]?.replace(/[\s-]/g, '')
    const suffix = match[2]?.toLocaleLowerCase('sv-SE') ?? ''
    if (digits && digits.length >= 3 && digits.length <= 4) {
      matches.add(`e${digits}${suffix}`)
    }
  }

  return [...matches]
}

export function buildIngredientMatchForms(value: string): string[] {
  const withoutPercentage = stripPercentages(value)
  const withoutParentheses = stripParentheticalText(withoutPercentage)
  const forms = [
    normalizeIngredientTerm(withoutPercentage),
    normalizeIngredientTerm(withoutParentheses),
  ]

  return forms.filter((form, index) => form && forms.indexOf(form) === index)
}

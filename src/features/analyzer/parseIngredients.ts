import { normalizeIngredientTerm } from '../../lib/normalizeIngredient'
import {
  extractPercentage,
  normalizeIngredientText,
  stripPercentages,
} from './normalizeIngredientText'
import type {
  ParsedIngredient,
  ParsedIngredientList,
  ProcessKeyword,
  ProcessWarning,
} from './types'

const TRACE_SECTION_PATTERN = /\bkan\s+innehålla(?:\s+spår\s+av)?\b/giu
const PROCESS_WARNING_MESSAGE =
  'Bearbetning eller färskhet kan påverka resultatet. Källans index har inte ändrats.' as const

const PROCESS_FORMS: ReadonlyArray<{
  keyword: ProcessKeyword
  forms: readonly string[]
}> = [
  { keyword: 'fermenterad', forms: ['fermenterad', 'fermenterade'] },
  { keyword: 'fermenterat', forms: ['fermenterat'] },
  { keyword: 'jäst', forms: ['jäst', 'jästa', 'jästextrakt'] },
  {
    keyword: 'lagrad',
    forms: ['lagrad', 'lagrat', 'lagrade', 'vällagrad', 'vällagrat', 'vällagrade'],
  },
  { keyword: 'mogna', forms: ['mogna', 'mogen', 'moget'] },
  { keyword: 'mognad', forms: ['mognad', 'mognade'] },
  { keyword: 'rökt', forms: ['rökt', 'rökta', 'kallrökt', 'varmrökt'] },
  {
    keyword: 'torkad',
    forms: ['torkad', 'torkat', 'torkade', 'lufttorkad', 'frystorkad'],
  },
  { keyword: 'inlagd', forms: ['inlagd', 'inlagt', 'inlagda'] },
  { keyword: 'syrad', forms: ['syrad', 'syrat', 'syrade', 'lättsyrad'] },
  { keyword: 'kulturerad', forms: ['kulturerad', 'kulturerat', 'kulturerade'] },
]

export function detectProcessWarnings(value: string): ProcessWarning[] {
  const normalized = normalizeIngredientTerm(value)
  const tokens = new Set(normalized.split(' ').filter(Boolean))
  const warnings: ProcessWarning[] = []

  for (const process of PROCESS_FORMS) {
    const observedForm = process.forms.find((form) => tokens.has(form))
    if (observedForm) {
      warnings.push({
        code: 'processing_or_freshness_may_affect_result',
        keyword: process.keyword,
        observedForm,
        message: PROCESS_WARNING_MESSAGE,
      })
    }
  }

  return warnings
}

function findTraceSection(value: string): {
  index: number
  end: number
  kind: 'may_contain_traces' | 'may_contain'
} | null {
  TRACE_SECTION_PATTERN.lastIndex = 0

  for (const match of value.matchAll(TRACE_SECTION_PATTERN)) {
    if (match.index === undefined) {
      continue
    }

    let depth = 0
    for (const character of value.slice(0, match.index)) {
      if (character === '(') {
        depth += 1
      } else if (character === ')' && depth > 0) {
        depth -= 1
      }
    }

    if (depth === 0) {
      return {
        index: match.index,
        end: match.index + match[0].length,
        kind: /spår\s+av/iu.test(match[0]) ? 'may_contain_traces' : 'may_contain',
      }
    }
  }

  return null
}

function isDecimalComma(value: string, index: number): boolean {
  return /\d/u.test(value[index - 1] ?? '') && /\d/u.test(value[index + 1] ?? '')
}

function splitAtTopLevelDelimiters(value: string): string[] {
  const parts: string[] = []
  let current = ''
  let depth = 0

  for (let index = 0; index < value.length; index += 1) {
    const character = value[index] ?? ''
    if (character === '(') {
      depth += 1
    } else if (character === ')' && depth > 0) {
      depth -= 1
    }

    const isDelimiter =
      depth === 0 &&
      (character === ';' || character === '\n' || (character === ',' && !isDecimalComma(value, index)))

    if (isDelimiter) {
      parts.push(current)
      current = ''
    } else {
      current += character
    }
  }
  parts.push(current)
  return parts
}

function cleanIngredientPart(value: string): string {
  return value
    .replace(/^[\s,;:.–—-]+/u, '')
    .replace(/[\s,;:.]+$/u, '')
    .replace(/\s+/g, ' ')
    .trim()
}

function parseSection(value: string): ParsedIngredient[] {
  return splitAtTopLevelDelimiters(value)
    .map(cleanIngredientPart)
    .filter(Boolean)
    .flatMap((originalText) => {
      const normalizedText = normalizeIngredientTerm(stripPercentages(originalText))
      if (!normalizedText) return []

      return [{
        originalText,
        normalizedText,
        percentage: extractPercentage(originalText),
        processWarnings: detectProcessWarnings(originalText),
      }]
    })
}

export function parseIngredients(input: string): ParsedIngredientList {
  const normalizedInput = normalizeIngredientText(input)
  const traceMatch = findTraceSection(normalizedInput)

  if (!traceMatch) {
    return {
      rawInput: input,
      normalizedInput,
      ingredients: parseSection(normalizedInput),
      traceIngredients: [],
      traceSection: {
        detected: false,
        kind: null,
        originalText: null,
      },
    }
  }

  const mainSection = normalizedInput.slice(0, traceMatch.index)
  const traceOriginal = normalizedInput.slice(traceMatch.index).trim()
  const traceContents = normalizedInput
    .slice(traceMatch.end)
    .replace(/^[\s:;,.–—-]+/u, '')

  return {
    rawInput: input,
    normalizedInput,
    ingredients: parseSection(mainSection),
    traceIngredients: parseSection(traceContents),
    traceSection: {
      detected: true,
      kind: traceMatch.kind,
      originalText: traceOriginal,
    },
  }
}

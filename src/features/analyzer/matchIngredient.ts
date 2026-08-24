import { sighiDataset } from '../../data/sighi'
import { normalizeIngredientTerm } from '../../lib/normalizeIngredient'
import type { HistamineItem } from '../../types/histamineItem'
import {
  buildIngredientMatchForms,
  extractNormalizedENumbers,
} from './normalizeIngredientText'
import type {
  IngredientAnalysisResult,
  IngredientMatchIndex,
  MatchCandidate,
  MatchMethod,
  ParsedIngredient,
} from './types'

const E_NUMBER_ONLY_PATTERN = /^e\d{3,4}[a-z]{0,3}$/u
const SAFE_REMAINDER_TOKENS = new Set([
  'av',
  'ekologisk',
  'ekologiska',
  'ekologiskt',
  'färsk',
  'färska',
  'färskt',
  'finhackad',
  'finhackade',
  'finhackat',
  'fryst',
  'frysta',
  'hackad',
  'hackade',
  'hackat',
  'inlagd',
  'inlagda',
  'inlagt',
  'kulturerad',
  'kulturerade',
  'kulturerat',
  'lagrad',
  'lagrade',
  'lagrat',
  'mald',
  'malen',
  'malet',
  'riven',
  'rivet',
  'rivna',
  'rökt',
  'rökta',
  'skivad',
  'skivade',
  'skivat',
  'svensk',
  'svenska',
  'svenskt',
  'syrad',
  'syrade',
  'syrat',
  'torkad',
  'torkade',
  'torkat',
])

function appendToMap(
  map: Map<string, HistamineItem[]>,
  key: string,
  item: HistamineItem,
): void {
  if (!key) {
    return
  }

  const existing = map.get(key)
  if (existing) {
    if (!existing.some((candidate) => candidate.id === item.id)) {
      existing.push(item)
    }
  } else {
    map.set(key, [item])
  }
}

function sortItems(items: readonly HistamineItem[]): HistamineItem[] {
  return [...items].sort(
    (left, right) =>
      left.source.page - right.source.page ||
      left.name.localeCompare(right.name, 'sv') ||
      left.id.localeCompare(right.id, 'sv'),
  )
}

function deduplicateItems(items: readonly HistamineItem[]): HistamineItem[] {
  return sortItems(
    [...new Map(items.map((item) => [item.id, item] as const)).values()],
  )
}

export function createIngredientMatchIndex(
  items: readonly HistamineItem[],
): IngredientMatchIndex {
  const byName = new Map<string, HistamineItem[]>()
  const byAlias = new Map<string, HistamineItem[]>()
  const byENumber = new Map<string, HistamineItem[]>()
  const phraseMap = new Map<string, HistamineItem[]>()

  for (const item of items) {
    const normalizedName = normalizeIngredientTerm(item.name)
    appendToMap(byName, normalizedName, item)
    appendToMap(phraseMap, normalizedName, item)

    for (const eNumber of extractNormalizedENumbers(item.name)) {
      appendToMap(byENumber, eNumber, item)
    }

    for (const alias of item.aliases) {
      const normalizedAlias = normalizeIngredientTerm(alias)
      if (!E_NUMBER_ONLY_PATTERN.test(normalizedAlias)) {
        appendToMap(byAlias, normalizedAlias, item)
        appendToMap(phraseMap, normalizedAlias, item)
      }
      for (const eNumber of extractNormalizedENumbers(alias)) {
        appendToMap(byENumber, eNumber, item)
      }
    }
  }

  const phrases = [...phraseMap.entries()]
    .filter(
      ([normalizedPhrase]) =>
        normalizedPhrase.length >= 4 && !E_NUMBER_ONLY_PATTERN.test(normalizedPhrase),
    )
    .map(([normalizedPhrase, phraseItems]) => ({
      normalizedPhrase,
      items: sortItems(phraseItems),
    }))
    .sort(
      (left, right) =>
        right.normalizedPhrase.replace(/\s/g, '').length -
          left.normalizedPhrase.replace(/\s/g, '').length ||
        left.normalizedPhrase.localeCompare(right.normalizedPhrase, 'sv'),
    )

  const candidateTerms = phrases
    .filter(
      ({ normalizedPhrase }) =>
        normalizedPhrase.length >= 7 &&
        !/\d/u.test(normalizedPhrase) &&
        normalizedPhrase.split(' ').length <= 4,
    )
    .map(({ normalizedPhrase, items: phraseItems }) => ({
      normalizedTerm: normalizedPhrase,
      items: phraseItems,
    }))

  return {
    items: sortItems(items),
    byName,
    byAlias,
    byENumber,
    phrases,
    candidateTerms,
  }
}

export const defaultIngredientMatchIndex = createIngredientMatchIndex(
  sighiDataset.items,
)

function materialSignature(item: HistamineItem): string {
  return JSON.stringify({
    category: item.category,
    subcategory: item.subcategory ?? null,
    rating: item.rating,
    triggers: item.triggers,
    sourceColumns: item.sourceColumns,
    uncertainTriggerColumns: item.uncertainTriggerColumns ?? [],
    notes: item.notes ?? null,
    reviewNeeded: item.reviewNeeded ?? false,
  })
}

function areMateriallyEquivalent(items: readonly HistamineItem[]): boolean {
  return new Set(items.map(materialSignature)).size === 1
}

function triggerLabels(item: HistamineItem): Array<'H!' | 'H' | 'A' | 'L' | 'B'> {
  const labels: Array<'H!' | 'H' | 'A' | 'L' | 'B'> = []
  if (item.triggers.highlyPerishable) labels.push('H!')
  if (item.triggers.highHistamine) labels.push('H')
  if (item.triggers.otherBiogenicAmines) labels.push('A')
  if (item.triggers.liberator) labels.push('L')
  if (item.triggers.daoBlocker) labels.push('B')
  return labels
}

function toCandidate(
  item: HistamineItem,
  matchMethod: MatchMethod,
  confidence: number,
): MatchCandidate {
  return {
    itemId: item.id,
    matchedName: item.name,
    rating: item.rating,
    category: item.category,
    subcategory: item.subcategory ?? null,
    sourcePage: item.source.page,
    matchMethod,
    confidence,
  }
}

function unknownResult(ingredient: ParsedIngredient): IngredientAnalysisResult {
  return {
    originalText: ingredient.originalText,
    normalizedText: ingredient.normalizedText,
    percentage: ingredient.percentage,
    matchStatus: 'unknown',
    matchMessage: 'Ingrediensen kunde inte matchas tillförlitligt mot databasen.',
    matchMethod: null,
    confidence: null,
    sourceItemId: null,
    matchedName: null,
    rating: null,
    category: null,
    subcategory: null,
    sourcePage: null,
    triggers: null,
    sourceColumns: null,
    triggerLabels: [],
    uncertainTriggerColumns: [],
    freshnessSensitive: false,
    freshnessLabel: null,
    notes: null,
    sourceReviewNeeded: false,
    processWarnings: ingredient.processWarnings,
    candidates: [],
  }
}

function choosePreferredItem(
  items: readonly HistamineItem[],
  normalizedQuery: string,
): HistamineItem {
  return [...items].sort((left, right) => {
    const leftExact = normalizeIngredientTerm(left.name) === normalizedQuery ? 0 : 1
    const rightExact = normalizeIngredientTerm(right.name) === normalizedQuery ? 0 : 1
    const leftStartsWith = normalizeIngredientTerm(left.name).startsWith(normalizedQuery)
      ? 0
      : 1
    const rightStartsWith = normalizeIngredientTerm(right.name).startsWith(normalizedQuery)
      ? 0
      : 1
    return (
      leftExact - rightExact ||
      leftStartsWith - rightStartsWith ||
      left.source.page - right.source.page ||
      left.name.localeCompare(right.name, 'sv') ||
      left.id.localeCompare(right.id, 'sv')
    )
  })[0] as HistamineItem
}

function resolvedResult(
  ingredient: ParsedIngredient,
  sourceItems: readonly HistamineItem[],
  matchMethod: MatchMethod,
  confidence: number,
  normalizedQuery: string,
  forcePossible = false,
): IngredientAnalysisResult {
  const items = deduplicateItems(sourceItems)
  if (!items.length) {
    return unknownResult(ingredient)
  }

  const possible = forcePossible || !areMateriallyEquivalent(items)
  const candidates = items.map((item) => toCandidate(item, matchMethod, confidence))

  if (possible) {
    return {
      ...unknownResult(ingredient),
      matchStatus: 'possible_match',
      matchMessage:
        'En möjlig kandidat hittades, men träffen är inte tillräckligt tillförlitlig för att bekräftas.',
      matchMethod,
      confidence,
      candidates,
    }
  }

  const item = choosePreferredItem(items, normalizedQuery)
  return {
    originalText: ingredient.originalText,
    normalizedText: ingredient.normalizedText,
    percentage: ingredient.percentage,
    matchStatus: 'matched',
    matchMessage: 'Ingrediensen matchades tillförlitligt mot databasen.',
    matchMethod,
    confidence,
    sourceItemId: item.id,
    matchedName: item.name,
    rating: item.rating,
    category: item.category,
    subcategory: item.subcategory ?? null,
    sourcePage: item.source.page,
    triggers: { ...item.triggers },
    sourceColumns: { ...item.sourceColumns },
    triggerLabels: triggerLabels(item),
    uncertainTriggerColumns: [...(item.uncertainTriggerColumns ?? [])],
    freshnessSensitive: item.triggers.highlyPerishable,
    freshnessLabel: item.triggers.highlyPerishable ? 'Färskhetskänslig' : null,
    notes: item.notes ?? null,
    sourceReviewNeeded: item.reviewNeeded === true,
    processWarnings: ingredient.processWarnings,
    candidates: items.length > 1 ? candidates : [],
  }
}

function phraseContainedIn(form: string, phrase: string): boolean {
  return (
    form === phrase ||
    form.startsWith(`${phrase} `) ||
    form.endsWith(` ${phrase}`) ||
    form.includes(` ${phrase} `)
  )
}

function hasOnlySafeRemainder(form: string, phrase: string): boolean {
  const phraseStart =
    form === phrase
      ? 0
      : form.startsWith(`${phrase} `)
        ? 0
        : form.indexOf(` ${phrase} `) >= 0
          ? form.indexOf(` ${phrase} `) + 1
          : form.endsWith(` ${phrase}`)
            ? form.length - phrase.length
            : -1

  if (phraseStart < 0) {
    return false
  }

  const remainder = `${form.slice(0, phraseStart)} ${form.slice(phraseStart + phrase.length)}`
    .trim()
    .split(/\s+/u)
    .filter(Boolean)
    .filter((token) => !E_NUMBER_ONLY_PATTERN.test(token))

  return remainder.every((token) => SAFE_REMAINDER_TOKENS.has(token))
}

function levenshteinDistanceAtMostOne(left: string, right: string): number {
  if (left === right) return 0
  if (Math.abs(left.length - right.length) > 1) return 2

  if (left.length === right.length) {
    let differences = 0
    for (let index = 0; index < left.length; index += 1) {
      if (left[index] !== right[index]) {
        differences += 1
        if (differences > 1) return 2
      }
    }
    return differences
  }

  const shorter = left.length < right.length ? left : right
  const longer = left.length < right.length ? right : left
  let shorterIndex = 0
  let longerIndex = 0
  let edits = 0

  while (shorterIndex < shorter.length && longerIndex < longer.length) {
    if (shorter[shorterIndex] === longer[longerIndex]) {
      shorterIndex += 1
      longerIndex += 1
    } else {
      edits += 1
      longerIndex += 1
      if (edits > 1) return 2
    }
  }

  return 1
}

function findCautiousCandidates(
  forms: readonly string[],
  index: IngredientMatchIndex,
): { items: HistamineItem[]; query: string; confidence: number } | null {
  for (const form of forms) {
    if (
      form.length < 7 ||
      /\d/u.test(form) ||
      form.split(' ').length > 4 ||
      E_NUMBER_ONLY_PATTERN.test(form)
    ) {
      continue
    }

    const matches: Array<{
      normalizedTerm: string
      items: readonly HistamineItem[]
      distance: number
    }> = []
    for (const candidate of index.candidateTerms) {
      if (
        candidate.normalizedTerm.slice(0, 2) !== form.slice(0, 2) ||
        candidate.normalizedTerm.at(-1) !== form.at(-1)
      ) {
        continue
      }
      const distance = levenshteinDistanceAtMostOne(form, candidate.normalizedTerm)
      if (distance === 1) {
        matches.push({ ...candidate, distance })
      }
    }

    const uniqueTerms = new Map(
      matches.map((match) => [match.normalizedTerm, match] as const),
    )
    if (uniqueTerms.size === 1) {
      const match = [...uniqueTerms.values()][0]
      if (match) {
        const confidence = Math.min(
          0.85,
          1 - match.distance / Math.max(form.length, match.normalizedTerm.length),
        )
        return {
          items: deduplicateItems(match.items),
          query: form,
          confidence: Number(confidence.toFixed(2)),
        }
      }
    }
  }

  return null
}

export function matchIngredient(
  ingredient: ParsedIngredient,
  index: IngredientMatchIndex = defaultIngredientMatchIndex,
): IngredientAnalysisResult {
  const forms = buildIngredientMatchForms(ingredient.originalText)
  if (!forms.length) {
    return unknownResult(ingredient)
  }

  for (const form of forms) {
    const exactNames = index.byName.get(form)
    if (exactNames?.length) {
      return resolvedResult(ingredient, exactNames, 'exact_name', 1, form)
    }
  }

  for (const form of forms) {
    const exactAliases = index.byAlias.get(form)
    if (exactAliases?.length) {
      return resolvedResult(ingredient, exactAliases, 'exact_alias', 0.99, form)
    }
  }

  const eNumbers = extractNormalizedENumbers(ingredient.originalText)
  if (eNumbers.length) {
    const eNumberItems = eNumbers.flatMap((eNumber) => index.byENumber.get(eNumber) ?? [])
    if (eNumberItems.length) {
      return resolvedResult(
        ingredient,
        eNumberItems,
        'exact_e_number',
        0.99,
        eNumbers[0] ?? '',
        eNumbers.length > 1 && !areMateriallyEquivalent(eNumberItems),
      )
    }
  }

  for (const form of forms) {
    const containedPhrases = index.phrases.filter(({ normalizedPhrase }) =>
      phraseContainedIn(form, normalizedPhrase),
    )
    if (!containedPhrases.length) {
      continue
    }

    const longestLength = containedPhrases[0]?.normalizedPhrase.replace(/\s/g, '').length
    const longest = containedPhrases.filter(
      ({ normalizedPhrase }) =>
        normalizedPhrase.replace(/\s/g, '').length === longestLength,
    )
    const phraseItems = longest.flatMap((match) => match.items)
    const phrase = longest[0]?.normalizedPhrase ?? form
    const forcePossible =
      longest.length > 1 || !hasOnlySafeRemainder(form, phrase)

    return resolvedResult(
      ingredient,
      phraseItems,
      'longest_phrase',
      forcePossible ? 0.72 : 0.9,
      phrase,
      forcePossible,
    )
  }

  const cautiousCandidate = findCautiousCandidates(forms, index)
  if (cautiousCandidate) {
    return resolvedResult(
      ingredient,
      cautiousCandidate.items,
      'cautious_candidate',
      cautiousCandidate.confidence,
      cautiousCandidate.query,
      true,
    )
  }

  return unknownResult(ingredient)
}

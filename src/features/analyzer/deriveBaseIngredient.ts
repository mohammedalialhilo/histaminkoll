import { normalizeIngredientTerm } from '../../lib/normalizeIngredient'
import type { HistamineItem } from '../../types/histamineItem'
import {
  buildIngredientMatchForms,
  extractNormalizedENumbers,
} from './normalizeIngredientText'
import {
  CURATED_DERIVATIVE_RELATIONSHIPS,
  CURATED_SWEDISH_BASE_STEMS,
  GENERIC_DERIVATIVE_SUFFIXES,
  SAFE_DERIVATIVE_MODIFIERS,
} from './derivativeRules'
import type {
  DerivedIngredientSource,
  IngredientMatchIndex,
} from './types'

interface ResolvedBase {
  status: 'resolved'
  item: HistamineItem
}

interface UnresolvedBase {
  status: 'missing' | 'ambiguous'
}

type BaseResolution = ResolvedBase | UnresolvedBase

export type BaseIngredientDerivation =
  | {
      status: 'resolved'
      kind: 'derived' | 'compound_derived'
      sources: DerivedIngredientSource[]
      unresolvedParts: string[]
      normalizedForm: string
    }
  | {
      status: 'uncertain'
      sources: DerivedIngredientSource[]
      unresolvedParts: string[]
      normalizedForm: string
    }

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

function materiallyEquivalent(items: readonly HistamineItem[]): boolean {
  return new Set(items.map(materialSignature)).size === 1
}

function deduplicateItems(items: readonly HistamineItem[]): HistamineItem[] {
  return [
    ...new Map(
      [...items]
        .sort(
          (left, right) =>
            left.source.page - right.source.page ||
            left.name.localeCompare(right.name, 'sv') ||
            left.id.localeCompare(right.id, 'sv'),
        )
        .map((item) => [item.id, item] as const),
    ).values(),
  ]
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

function toDerivedSource(
  item: HistamineItem,
  relationship: DerivedIngredientSource['relationship'],
): DerivedIngredientSource {
  return {
    itemId: item.id,
    name: item.name,
    rating: item.rating,
    category: item.category,
    subcategory: item.subcategory ?? null,
    sourcePage: item.source.page,
    relationship,
    triggers: { ...item.triggers },
    sourceColumns: { ...item.sourceColumns },
    triggerLabels: triggerLabels(item),
    uncertainTriggerColumns: [...(item.uncertainTriggerColumns ?? [])],
    notes: item.notes ?? null,
    sourceReviewNeeded: item.reviewNeeded === true,
  }
}

function baseTermCandidates(stem: string): string[] {
  const normalized = normalizeIngredientTerm(stem)
  const candidates = [normalized]
  const curated = CURATED_SWEDISH_BASE_STEMS[normalized]
  if (curated) candidates.push(curated)

  if (normalized.endsWith('s') && normalized.length > 3) {
    const withoutLinkingS = normalized.slice(0, -1)
    candidates.push(withoutLinkingS, `${withoutLinkingS}e`)
  }
  if (normalized.length > 3) candidates.push(`${normalized}e`)

  return [...new Set(candidates.filter(Boolean))]
}

function resolveBaseTerm(term: string, index: IngredientMatchIndex): BaseResolution {
  for (const candidate of baseTermCandidates(term)) {
    const exactNames = deduplicateItems(index.byName.get(candidate) ?? [])
    if (exactNames.length) {
      return materiallyEquivalent(exactNames)
        ? { status: 'resolved', item: exactNames[0] as HistamineItem }
        : { status: 'ambiguous' }
    }

    const exactAliases = deduplicateItems(index.byAlias.get(candidate) ?? [])
    if (exactAliases.length) {
      return materiallyEquivalent(exactAliases)
        ? { status: 'resolved', item: exactAliases[0] as HistamineItem }
        : { status: 'ambiguous' }
    }
  }

  return { status: 'missing' }
}

function stripLeadingModifiers(value: string): string {
  const tokens = value.split(' ').filter(Boolean)
  while (tokens[0] && SAFE_DERIVATIVE_MODIFIERS.has(tokens[0])) tokens.shift()
  return tokens.join(' ')
}

function extractGenericBaseTerms(form: string): string[] | null {
  const withoutModifiers = stripLeadingModifiers(form)

  for (const rule of GENERIC_DERIVATIVE_SUFFIXES) {
    for (const suffix of rule.normalizedSuffixes) {
      if (!withoutModifiers.endsWith(suffix)) continue
      const baseExpression = withoutModifiers.slice(0, -suffix.length).trim()
      if (!baseExpression || baseExpression.length < 3) continue

      const terms = baseExpression
        .split(/\s+och\s+/u)
        .map((term) => stripLeadingModifiers(term.trim()))
        .filter(Boolean)
      if (terms.length) return terms
    }
  }

  return null
}

function findCuratedBaseTerms(form: string): readonly string[] | null {
  const withoutModifiers = stripLeadingModifiers(form)
  return (
    CURATED_DERIVATIVE_RELATIONSHIPS.find(({ forms }) =>
      forms.includes(form) || forms.includes(withoutModifiers),
    )?.baseTerms ?? null
  )
}

function exactDeclaredComponent(
  component: string,
  index: IngredientMatchIndex,
): BaseResolution {
  const forms = buildIngredientMatchForms(component)
  for (const form of forms) {
    const names = deduplicateItems(index.byName.get(form) ?? [])
    if (names.length) {
      return materiallyEquivalent(names)
        ? { status: 'resolved', item: names[0] as HistamineItem }
        : { status: 'ambiguous' }
    }
  }
  for (const form of forms) {
    const aliases = deduplicateItems(index.byAlias.get(form) ?? [])
    if (aliases.length) {
      return materiallyEquivalent(aliases)
        ? { status: 'resolved', item: aliases[0] as HistamineItem }
        : { status: 'ambiguous' }
    }
  }

  const eNumbers = extractNormalizedENumbers(component)
  const eNumberItems = deduplicateItems(
    eNumbers.flatMap((eNumber) => index.byENumber.get(eNumber) ?? []),
  )
  if (eNumberItems.length) {
    return materiallyEquivalent(eNumberItems)
      ? { status: 'resolved', item: eNumberItems[0] as HistamineItem }
      : { status: 'ambiguous' }
  }

  return { status: 'missing' }
}

function declaredComponents(originalText: string): string[] {
  const components: string[] = []
  for (const match of originalText.matchAll(/\(([^()]*)\)/gu)) {
    for (const component of (match[1] ?? '').split(/[,;]/u)) {
      const cleaned = component.trim()
      if (cleaned) components.push(cleaned)
    }
  }
  return components
}

function deduplicateSources(
  sources: readonly DerivedIngredientSource[],
): DerivedIngredientSource[] {
  const byItem = new Map<string, DerivedIngredientSource>()
  for (const source of sources) {
    const existing = byItem.get(source.itemId)
    if (!existing || source.relationship === 'base_ingredient') {
      byItem.set(source.itemId, source)
    }
  }
  return [...byItem.values()]
}

export function deriveBaseIngredient(
  originalText: string,
  forms: readonly string[],
  index: IngredientMatchIndex,
): BaseIngredientDerivation | null {
  for (const form of forms) {
    const normalizedForm = normalizeIngredientTerm(form)
    const baseTerms =
      findCuratedBaseTerms(normalizedForm) ?? extractGenericBaseTerms(normalizedForm)
    if (!baseTerms) continue

    const sources: DerivedIngredientSource[] = []
    const unresolvedParts: string[] = []
    for (const baseTerm of baseTerms) {
      const resolution = resolveBaseTerm(baseTerm, index)
      if (resolution.status === 'resolved') {
        sources.push(toDerivedSource(resolution.item, 'base_ingredient'))
      } else {
        unresolvedParts.push(baseTerm)
      }
    }

    if (unresolvedParts.length > 0) {
      return {
        status: 'uncertain',
        sources: deduplicateSources(sources),
        unresolvedParts,
        normalizedForm,
      }
    }

    for (const component of declaredComponents(originalText)) {
      const resolution = exactDeclaredComponent(component, index)
      if (resolution.status === 'resolved') {
        sources.push(toDerivedSource(resolution.item, 'declared_component'))
      } else {
        unresolvedParts.push(component)
      }
    }

    const uniqueSources = deduplicateSources(sources)
    if (!uniqueSources.length) continue
    return {
      status: 'resolved',
      kind: uniqueSources.length > 1 ? 'compound_derived' : 'derived',
      sources: uniqueSources,
      unresolvedParts,
      normalizedForm,
    }
  }

  return null
}

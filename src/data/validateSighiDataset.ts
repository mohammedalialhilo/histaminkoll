import type {
  CompatibilityRating,
  HistamineItem,
  SighiDataset,
} from '../types/histamineItem'

const EXPECTED_ITEM_COUNT = 936
const ratings = new Set<unknown>([0, 1, 2, 3, '?', '-'])
const richInHistamineValues = new Set<unknown>([null, 'H!', 'H', '?'])
const otherAminesValues = new Set<unknown>([null, 'A', '?'])
const liberatorValues = new Set<unknown>([null, 'L', '?', '!'])
const blockerValues = new Set<unknown>([null, 'B', '?'])

export type SighiDatasetValidation =
  | { valid: true; dataset: SighiDataset; errors: readonly [] }
  | { valid: false; dataset: null; errors: readonly string[] }

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0
}

function isRating(value: unknown): value is CompatibilityRating {
  return ratings.has(value)
}

function validateItem(
  value: unknown,
  index: number,
  ids: Set<string>,
  errors: string[],
): value is HistamineItem {
  const location = `items[${index}]`
  if (!isRecord(value)) {
    errors.push(`${location} är inte ett objekt.`)
    return false
  }

  if (!isNonEmptyString(value.id)) {
    errors.push(`${location} saknar id.`)
  } else if (ids.has(value.id)) {
    errors.push(`${location} har ett id som redan används.`)
  } else {
    ids.add(value.id)
  }

  if (!isNonEmptyString(value.name)) errors.push(`${location} saknar namn.`)
  if (!isNonEmptyString(value.category)) errors.push(`${location} saknar kategori.`)
  if (value.subcategory !== undefined && !isNonEmptyString(value.subcategory)) {
    errors.push(`${location} har ogiltig underkategori.`)
  }
  if (value.notes !== undefined && !isNonEmptyString(value.notes)) {
    errors.push(`${location} har ogiltig anmärkning.`)
  }
  if (
    !Array.isArray(value.aliases) ||
    value.aliases.some((alias) => !isNonEmptyString(alias))
  ) {
    errors.push(`${location} har ogiltiga alias.`)
  }
  if (!isRating(value.rating)) errors.push(`${location} har ett ogiltigt index.`)

  const triggers = value.triggers
  const triggerKeys = [
    'highlyPerishable',
    'highHistamine',
    'otherBiogenicAmines',
    'liberator',
    'daoBlocker',
  ] as const
  const validTriggers =
    isRecord(triggers) &&
    triggerKeys.every((key) => typeof triggers[key] === 'boolean')
  if (
    !isRecord(triggers) ||
    triggerKeys.some((key) => typeof triggers[key] !== 'boolean')
  ) {
    errors.push(`${location} har ogiltiga triggerfält.`)
  }

  const sourceColumns = value.sourceColumns
  const validSourceColumns =
    isRecord(sourceColumns) &&
    isRating(sourceColumns.histamineCompatibility) &&
    richInHistamineValues.has(sourceColumns.richInHistamine) &&
    otherAminesValues.has(sourceColumns.otherAmines) &&
    liberatorValues.has(sourceColumns.liberator) &&
    blockerValues.has(sourceColumns.blocker)
  if (
    !isRecord(sourceColumns) ||
    !isRating(sourceColumns.histamineCompatibility) ||
    !richInHistamineValues.has(sourceColumns.richInHistamine) ||
    !otherAminesValues.has(sourceColumns.otherAmines) ||
    !liberatorValues.has(sourceColumns.liberator) ||
    !blockerValues.has(sourceColumns.blocker)
  ) {
    errors.push(`${location} har ogiltiga källkolumner.`)
  } else if (sourceColumns.histamineCompatibility !== value.rating) {
    errors.push(`${location} har ett index som avviker från källkolumnen.`)
  }

  if (validTriggers && validSourceColumns) {
    const expectedTriggers = {
      highlyPerishable: sourceColumns.richInHistamine === 'H!',
      highHistamine: sourceColumns.richInHistamine === 'H',
      otherBiogenicAmines: sourceColumns.otherAmines === 'A',
      liberator: sourceColumns.liberator === 'L',
      daoBlocker: sourceColumns.blocker === 'B',
    }
    if (
      triggerKeys.some((key) => triggers[key] !== expectedTriggers[key])
    ) {
      errors.push(`${location} har triggerfält som avviker från källkolumnerna.`)
    }

    const expectedUncertainColumns = [
      sourceColumns.richInHistamine === '?' ? 'richInHistamine' : null,
      sourceColumns.otherAmines === '?' ? 'otherAmines' : null,
      sourceColumns.liberator === '?' ? 'liberator' : null,
      sourceColumns.blocker === '?' ? 'blocker' : null,
    ].filter((column): column is string => column !== null)
    const uncertainColumns = value.uncertainTriggerColumns ?? []
    if (
      !Array.isArray(uncertainColumns) ||
      uncertainColumns.length !== expectedUncertainColumns.length ||
      expectedUncertainColumns.some((column) => !uncertainColumns.includes(column))
    ) {
      errors.push(`${location} har felaktiga osäkerhetsmarkeringar.`)
    }
  }

  const source = value.source
  if (
    !isRecord(source) ||
    !Number.isInteger(source.page) ||
    (source.page as number) < 4 ||
    (source.page as number) > 28
  ) {
    errors.push(`${location} har ogiltig källhänvisning.`)
  }

  if (value.reviewNeeded !== undefined && value.reviewNeeded !== true) {
    errors.push(`${location} har ogiltig granskningsmarkering.`)
  }
  if (
    validSourceColumns &&
    (value.reviewNeeded === true) !== (sourceColumns.liberator === '!')
  ) {
    errors.push(`${location} har granskningsmarkering som avviker från källkolumnen.`)
  }

  return true
}

/**
 * Kontrollerar det bundlade datasetet innan det används för medicinskt känslig
 * presentation. Den reproducerbara Python-valideringen är mer omfattande och
 * kontrollerar även PDF-källan; denna kontroll skyddar körningen i webbläsaren.
 */
export function validateSighiDataset(value: unknown): SighiDatasetValidation {
  const errors: string[] = []

  if (!isRecord(value)) {
    return { valid: false, dataset: null, errors: ['Datasetet är inte ett objekt.'] }
  }

  if (value.schemaVersion !== 1) errors.push('Datasetet har fel schemaversion.')
  if (value.language !== 'sv') errors.push('Datasetet har fel språk.')

  const source = value.source
  if (
    !isRecord(source) ||
    source.organization !== 'SIGHI' ||
    source.documentDate !== '2024-08-29'
  ) {
    errors.push('Datasetets källmetadata är ogiltig.')
  }

  if (!Array.isArray(value.items)) {
    errors.push('Datasetets poster saknas.')
  } else {
    if (value.items.length !== EXPECTED_ITEM_COUNT) {
      errors.push(`Datasetet ska innehålla ${EXPECTED_ITEM_COUNT} poster.`)
    }

    const ids = new Set<string>()
    value.items.forEach((item, index) => validateItem(item, index, ids, errors))

    const representedPages = new Set(
      value.items.flatMap((item) =>
        isRecord(item) && isRecord(item.source) && Number.isInteger(item.source.page)
          ? [item.source.page as number]
          : [],
      ),
    )
    if (
      representedPages.size !== 25 ||
      Array.from({ length: 25 }, (_, index) => index + 4).some(
        (page) => !representedPages.has(page),
      )
    ) {
      errors.push('Datasetet representerar inte samtliga källsidor 4–28.')
    }

    const reviewNeededCount = value.items.filter(
      (item) => isRecord(item) && item.reviewNeeded === true,
    ).length
    if (reviewNeededCount !== 1) {
      errors.push('Datasetet ska innehålla en källpost som behöver granskas.')
    }
  }

  if (errors.length > 0) return { valid: false, dataset: null, errors }

  return {
    valid: true,
    dataset: value as unknown as SighiDataset,
    errors: [],
  }
}

import { sighiDataset, sighiDatasetValidation } from '../../src/data/sighi'
import { validateSighiDataset } from '../../src/data/validateSighiDataset'
import { normalizeIngredientTerm } from '../../src/lib/normalizeIngredient'

describe('genererad SIGHI-data', () => {
  it('klarar frontendens runtimevalidering', () => {
    expect(sighiDatasetValidation).toMatchObject({ valid: true, errors: [] })
  })

  it('avvisar ett strukturellt trasigt dataset utan att kasta', () => {
    const missingItems = validateSighiDataset({ ...sighiDataset, items: null })
    const invalidRating = structuredClone(sighiDataset) as unknown as {
      items: Array<{ rating: unknown }>
    }
    if (invalidRating.items[0]) invalidRating.items[0].rating = 99

    expect(missingItems).toMatchObject({ valid: false, dataset: null })
    expect(validateSighiDataset(invalidRating)).toMatchObject({
      valid: false,
      dataset: null,
    })
  })

  it('innehåller spårbar källinformation och inga poster från tomsidorna', () => {
    expect(sighiDataset.source).toMatchObject({
      organization: 'SIGHI',
      documentDate: '2024-08-29',
    })
    expect(sighiDataset.items).toHaveLength(936)
    expect(
      sighiDataset.items.some((item) => [29, 30, 31, 32].includes(item.source.page)),
    ).toBe(false)
  })

  it('innehåller endast den publika metadata som frontend behöver', () => {
    const dataset = sighiDataset as unknown as Record<string, unknown>
    const firstItem = sighiDataset.items[0] as unknown as Record<string, unknown>
    const firstSource = firstItem.source as Record<string, unknown>

    expect(dataset).not.toHaveProperty('extraction')
    expect(sighiDataset.source).not.toHaveProperty('pdfFile')
    expect(sighiDataset.source).not.toHaveProperty('pdfSha256')
    expect(firstSource).toEqual({ page: 4 })
    expect(firstItem).not.toHaveProperty('reviewReasons')

    const serializedDataset = JSON.stringify(sighiDataset)
    expect(serializedDataset).not.toMatch(
      /reference[\\/]|\.pdf|pdfSha256|tableRow|reviewReasons|extraction/iu,
    )
  })

  it('bevarar äggraden och dess konservativa alias', () => {
    const egg = sighiDataset.items.find(
      (item) => item.name === 'ägg, hönsägg, hela ägg',
    )

    expect(egg).toMatchObject({
      category: 'Animaliska livsmedel',
      subcategory: 'Ägg',
      aliases: ['ägg', 'hönsägg', 'hela ägg'],
      rating: 1,
      triggers: { liberator: true },
      source: { page: 4 },
    })
  })

  it('gör E211 sökbart med eller utan mellanslag och skiftläge', () => {
    const e211 = sighiDataset.items.find((item) => item.name === 'E211,Natriumbensoat')
    const searchableTerms = [e211?.name ?? '', ...(e211?.aliases ?? [])].map(
      normalizeIngredientTerm,
    )

    for (const input of ['E211', 'E 211', 'e211', 'e 211']) {
      expect(searchableTerms).toContain(normalizeIngredientTerm(input))
    }
  })

  it('bevarar den odefinierade markeringen utan att gissa en trigger', () => {
    const cornflakes = sighiDataset.items.find((item) =>
      item.name.startsWith('cornflakes'),
    )

    expect(cornflakes).toMatchObject({
      sourceColumns: { liberator: '!' },
      triggers: { liberator: false },
      reviewNeeded: true,
    })
  })

  it('bevarar kommentarer och explicit osäker kolumninformation', () => {
    const ricotta = sighiDataset.items.find((item) => item.name === 'ricotta')
    const pasteurizedMilk = sighiDataset.items.find(
      (item) => item.name === 'mjölk, pastöriserad',
    )

    expect(ricotta).toMatchObject({
      notes: 'Framställs vanligtvis med →citronsyra',
      source: { page: 5 },
    })
    expect(pasteurizedMilk).toMatchObject({
      sourceColumns: { liberator: '?' },
      uncertainTriggerColumns: ['liberator'],
      triggers: { liberator: false },
    })
  })
})

export type CompatibilityRating = 0 | 1 | 2 | 3 | '?' | '-'

export type RichInHistamineColumn = 'H!' | 'H' | '?' | null
export type OtherAminesColumn = 'A' | '?' | null
export type LiberatorColumn = 'L' | '?' | '!' | null
export type BlockerColumn = 'B' | '?' | null

export interface HistamineTriggers {
  highlyPerishable: boolean
  highHistamine: boolean
  otherBiogenicAmines: boolean
  liberator: boolean
  daoBlocker: boolean
}

export interface SighiSourceColumns {
  histamineCompatibility: CompatibilityRating
  richInHistamine: RichInHistamineColumn
  otherAmines: OtherAminesColumn
  liberator: LiberatorColumn
  blocker: BlockerColumn
}

export type UncertainTriggerColumn =
  | 'richInHistamine'
  | 'otherAmines'
  | 'liberator'
  | 'blocker'

export interface HistamineItem {
  id: string
  category: string
  subcategory?: string
  name: string
  aliases: string[]
  rating: CompatibilityRating
  triggers: HistamineTriggers
  sourceColumns: SighiSourceColumns
  uncertainTriggerColumns?: UncertainTriggerColumn[]
  notes?: string
  source: {
    page: number
  }
  reviewNeeded?: true
}

export interface SighiDataset {
  schemaVersion: 1
  language: 'sv'
  source: {
    organization: 'SIGHI'
    documentDate: '2024-08-29'
  }
  items: HistamineItem[]
}

import type {
  CompatibilityRating,
  HistamineItem,
  HistamineTriggers,
  SighiSourceColumns,
  UncertainTriggerColumn,
} from '../../types/histamineItem'

export type NumericCompatibilityRating = 0 | 1 | 2 | 3
export type NonNumericCompatibilityRating = '?' | '-'
export type MatchStatus = 'matched' | 'possible_match' | 'unknown'
export type MatchType =
  | 'exact'
  | 'alias'
  | 'e_number'
  | 'modified_explicit'
  | 'derived'
  | 'compound_derived'
  | 'possible_match'
  | 'unknown'

export type MatchMethod =
  | 'exact_name'
  | 'exact_alias'
  | 'exact_e_number'
  | 'derived_base'
  | 'compound_derived'
  | 'longest_phrase'
  | 'cautious_candidate'

export type ProcessKeyword =
  | 'fermenterad'
  | 'fermenterat'
  | 'jäst'
  | 'lagrad'
  | 'mogna'
  | 'mognad'
  | 'rökt'
  | 'torkad'
  | 'inlagd'
  | 'syrad'
  | 'kulturerad'

export interface ProcessWarning {
  code: 'processing_or_freshness_may_affect_result'
  keyword: ProcessKeyword
  observedForm: string
  message: 'Bearbetning eller färskhet kan påverka resultatet. Källans index har inte ändrats.'
}

export interface ParsedIngredient {
  originalText: string
  normalizedText: string
  percentage: number | null
  processWarnings: ProcessWarning[]
}

export interface ParsedIngredientList {
  rawInput: string
  normalizedInput: string
  ingredients: ParsedIngredient[]
  traceIngredients: ParsedIngredient[]
  traceSection: {
    detected: boolean
    kind: 'may_contain_traces' | 'may_contain' | null
    originalText: string | null
  }
}

export interface MatchCandidate {
  itemId: string
  matchedName: string
  rating: CompatibilityRating
  category: string
  subcategory: string | null
  sourcePage: number
  matchMethod: MatchMethod
  confidence: number
}

export interface DerivedIngredientSource {
  itemId: string
  name: string
  rating: CompatibilityRating
  category: string
  subcategory: string | null
  sourcePage: number
  relationship: 'base_ingredient' | 'declared_component'
  triggers: HistamineTriggers
  sourceColumns: SighiSourceColumns
  triggerLabels: Array<'H!' | 'H' | 'A' | 'L' | 'B'>
  uncertainTriggerColumns: UncertainTriggerColumn[]
  notes: string | null
  sourceReviewNeeded: boolean
}

export interface IngredientAnalysisResult {
  originalText: string
  normalizedText: string
  percentage: number | null
  matchStatus: MatchStatus
  matchType: MatchType
  matchMessage:
    | 'Ingrediensen matchades tillförlitligt mot databasen.'
    | 'En möjlig kandidat hittades, men träffen är inte tillräckligt tillförlitlig för att bekräftas.'
    | 'Ingrediensen bedömdes utifrån en tydligt identifierad basingrediens i källistan.'
    | 'Ingrediensen kunde inte matchas tillförlitligt mot databasen.'
  matchMethod: MatchMethod | null
  confidence: number | null
  sourceItemId: string | null
  matchedName: string | null
  rating: CompatibilityRating | null
  effectiveRating: CompatibilityRating | null
  category: string | null
  subcategory: string | null
  sourcePage: number | null
  triggers: HistamineTriggers | null
  sourceColumns: SighiSourceColumns | null
  triggerLabels: Array<'H!' | 'H' | 'A' | 'L' | 'B'>
  uncertainTriggerColumns: UncertainTriggerColumn[]
  freshnessSensitive: boolean
  freshnessLabel: 'Färskhetskänslig' | null
  notes: string | null
  sourceReviewNeeded: boolean
  processWarnings: ProcessWarning[]
  candidates: MatchCandidate[]
  derivedFrom: DerivedIngredientSource[]
  derivation: string | null
  derivationComplete: boolean
  unresolvedDerivedParts: string[]
}

export interface OverallRatingResult {
  overallKnownRating: NumericCompatibilityRating | null
  analysisComplete: boolean
  status: 'complete' | 'partial' | 'cannot_assess'
  label:
    | 'Analys klar'
    | 'Delvis analys – alla ingredienser kunde inte bedömas.'
    | 'Kan inte bedömas'
  nonNumericRatings: Array<{
    originalText: string
    matchedName: string
    rating: NonNumericCompatibilityRating
  }>
  unresolvedIngredients: string[]
}

export interface IngredientAnalysis {
  rawInput: string
  normalizedInput: string
  ingredients: IngredientAnalysisResult[]
  traceIngredients: IngredientAnalysisResult[]
  traceSection: ParsedIngredientList['traceSection'] & {
    disclaimer: 'Spårinformation hålls separat. HistaminKoll ersätter inte bedömning av allergivarningar.'
  }
  processWarnings: ProcessWarning[]
  overallKnownRating: NumericCompatibilityRating | null
  analysisComplete: boolean
  overall: OverallRatingResult
}

export interface IngredientMatchIndex {
  readonly items: readonly HistamineItem[]
  readonly byName: ReadonlyMap<string, readonly HistamineItem[]>
  readonly byAlias: ReadonlyMap<string, readonly HistamineItem[]>
  readonly byENumber: ReadonlyMap<string, readonly HistamineItem[]>
  readonly phrases: readonly {
    normalizedPhrase: string
    items: readonly HistamineItem[]
  }[]
  readonly candidateTerms: readonly {
    normalizedTerm: string
    items: readonly HistamineItem[]
  }[]
}

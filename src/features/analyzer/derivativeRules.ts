/**
 * Only transformations that describe a recognisable form of the same food are
 * generic. Extract, powder, juice, cordial, oil, vinegar and sauce deliberately
 * stay outside this list because processing can materially change their source
 * assessment and many have their own SIGHI rows.
 */
export const GENERIC_DERIVATIVE_SUFFIXES = [
  { normalizedSuffixes: ['puré', 'puree', 'pure'], displayName: 'puré' },
  { normalizedSuffixes: ['mos'], displayName: 'mos' },
  { normalizedSuffixes: ['pasta'], displayName: 'pasta' },
] as const

export const SAFE_DERIVATIVE_MODIFIERS = new Set([
  'ekologisk',
  'ekologiska',
  'ekologiskt',
  'koncentrerad',
  'koncentrerade',
  'koncentrerat',
])

/** Explicitly reviewed relationships that are not enabled as generic suffixes. */
export const CURATED_DERIVATIVE_RELATIONSHIPS: ReadonlyArray<{
  forms: readonly string[]
  baseTerms: readonly string[]
}> = [
  {
    forms: ['tomatkoncentrat', 'tomat koncentrat', 'koncentrerad tomat'],
    baseTerms: ['tomat'],
  },
]

/** Limited Swedish composition stems; every output must still match an exact name/alias. */
export const CURATED_SWEDISH_BASE_STEMS: Readonly<Record<string, string>> = {
  äppel: 'äpple',
  jordgubb: 'jordgubbe',
  jordgubbs: 'jordgubbe',
}

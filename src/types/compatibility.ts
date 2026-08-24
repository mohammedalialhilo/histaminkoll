export type CompatibilityIndex = '0' | '1' | '2' | '3' | '?' | '-'

export type CompatibilityTone = 'green' | 'yellow' | 'orange' | 'red' | 'gray'

export interface CompatibilityLevel {
  index: CompatibilityIndex
  label: string
  riskLabel: string
  tone: CompatibilityTone
}

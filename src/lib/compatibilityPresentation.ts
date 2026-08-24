import type { CompatibilityRating } from '../types/histamineItem'

export type CompatibilityTone = 'green' | 'yellow' | 'orange' | 'red' | 'gray'

export interface CompatibilityPresentation {
  index: '0' | '1' | '2' | '3' | '?' | '-'
  riskLabel: string
  description: string
  tone: CompatibilityTone
}

const presentations: Record<CompatibilityRating, CompatibilityPresentation> = {
  0: {
    index: '0',
    riskLabel: 'Låg risk',
    description: 'Tolereras väl enligt källistan',
    tone: 'green',
  },
  1: {
    index: '1',
    riskLabel: 'Viss risk',
    description: 'Måttlig tolerans',
    tone: 'yellow',
  },
  2: {
    index: '2',
    riskLabel: 'Hög risk',
    description: 'Dålig tolerans',
    tone: 'orange',
  },
  3: {
    index: '3',
    riskLabel: 'Mycket hög risk',
    description: 'Mycket dålig tolerans',
    tone: 'red',
  },
  '?': {
    index: '?',
    riskLabel: 'Osäkert',
    description: 'Otillräcklig eller motsägelsefull information',
    tone: 'gray',
  },
  '-': {
    index: '-',
    riskLabel: 'Kan inte bedömas generellt',
    description: 'Ingen generell bedömning är möjlig enligt källistan',
    tone: 'gray',
  },
}

export const unknownPresentation: CompatibilityPresentation = {
  index: '?',
  riskLabel: 'Okänd ingrediens',
  description: 'Ingrediensen kunde inte matchas tillförlitligt mot databasen.',
  tone: 'gray',
}

export const possiblePresentation: CompatibilityPresentation = {
  index: '?',
  riskLabel: 'Möjlig träff',
  description: 'Träffen behöver granskas innan den kan bekräftas.',
  tone: 'gray',
}

export function getCompatibilityPresentation(
  rating: CompatibilityRating,
): CompatibilityPresentation {
  return presentations[rating]
}

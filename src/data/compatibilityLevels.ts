import type { CompatibilityLevel } from '../types/compatibility'

export const compatibilityLevels: readonly CompatibilityLevel[] = [
  {
    index: '0',
    label: 'Tolereras väl enligt källistan',
    riskLabel: 'Låg risk',
    tone: 'green',
  },
  {
    index: '1',
    label: 'Måttlig tolerans',
    riskLabel: 'Viss risk',
    tone: 'yellow',
  },
  {
    index: '2',
    label: 'Dålig tolerans',
    riskLabel: 'Hög risk',
    tone: 'orange',
  },
  {
    index: '3',
    label: 'Mycket dålig tolerans',
    riskLabel: 'Mycket hög risk',
    tone: 'red',
  },
  {
    index: '?',
    label: 'Otillräcklig eller motsägelsefull information',
    riskLabel: 'Osäkert',
    tone: 'gray',
  },
  {
    index: '-',
    label: 'Ingen generell bedömning möjlig',
    riskLabel: 'Kan inte bedömas generellt',
    tone: 'gray',
  },
] as const

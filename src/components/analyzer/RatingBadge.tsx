import type { CompatibilityPresentation } from '../../lib/compatibilityPresentation'

interface RatingBadgeProps {
  presentation: CompatibilityPresentation
  compact?: boolean
}

export function RatingBadge({ presentation, compact = false }: RatingBadgeProps) {
  return (
    <div
      className={`rating-badge rating-badge--${presentation.tone}${compact ? ' rating-badge--compact' : ''}`}
      role="group"
      aria-label={`Index ${presentation.index}. ${presentation.riskLabel}. ${presentation.description}.`}
    >
      <span className="rating-badge__index" aria-hidden="true">
        {presentation.index}
      </span>
      <span className="rating-badge__text" aria-hidden="true">
        <strong>{presentation.riskLabel}</strong>
        <span>{presentation.description}</span>
      </span>
    </div>
  )
}

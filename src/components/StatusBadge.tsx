import type { CompatibilityLevel } from '../types/compatibility'

interface StatusBadgeProps {
  level: CompatibilityLevel
}

export function StatusBadge({ level }: StatusBadgeProps) {
  const ariaLabel = `Index ${level.index}. ${level.label}. Förenklad risknivå: ${level.riskLabel}.`

  return (
    <article
      className={`status-card status-card--${level.tone}`}
      role="listitem"
      aria-label={ariaLabel}
    >
      <span className="status-card__index" aria-hidden="true">
        {level.index}
      </span>
      <span className="status-card__copy" aria-hidden="true">
        <strong>{level.label}</strong>
        <span>{level.riskLabel}</span>
      </span>
    </article>
  )
}

import type { CompatibilityLevel } from '../types/compatibility'

interface StatusBadgeProps {
  level: CompatibilityLevel
}

export function StatusBadge({ level }: StatusBadgeProps) {
  const ariaLabel = `Index ${level.index}. ${level.label}. Förenklad risknivå: ${level.riskLabel}.`

  return (
    <article
      className={`index-key__item index-key__item--${level.tone}`}
      role="listitem"
      aria-label={ariaLabel}
    >
      <span className="index-key__index" aria-hidden="true">
        {level.index}
      </span>
      <span className="index-key__copy" aria-hidden="true">
        <strong>{level.riskLabel}</strong>
        <span>{level.label}</span>
      </span>
    </article>
  )
}

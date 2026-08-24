import {
  getCompatibilityPresentation,
  possiblePresentation,
  unknownPresentation,
} from '../../lib/compatibilityPresentation'
import type { IngredientAnalysisResult } from '../../features/analyzer'
import { RatingBadge } from './RatingBadge'

const flagLabels = {
  'H!': 'Färskhetskänslig',
  H: 'Hög histaminhalt',
  A: 'Andra biogena aminer',
  L: 'Histaminfrisättare',
  B: 'DAO-/enzymblockerare',
} as const

interface IngredientResultCardProps {
  result: IngredientAnalysisResult
}

export function IngredientResultCard({ result }: IngredientResultCardProps) {
  const presentation =
    result.matchStatus === 'possible_match'
      ? possiblePresentation
      : result.rating !== null
        ? getCompatibilityPresentation(result.rating)
        : unknownPresentation
  const title = result.matchedName ?? result.originalText

  return (
    <article className={`ingredient-result ingredient-result--${presentation.tone}`}>
      <div className="ingredient-result__top">
        <div className="ingredient-result__heading">
          <p className="ingredient-result__status">
            {result.matchStatus === 'matched'
              ? 'Identifierad ingrediens'
              : result.matchStatus === 'possible_match'
                ? 'Möjlig matchning'
                : 'Okänd ingrediens'}
          </p>
          <h4>{title}</h4>
          <p className="ingredient-result__original">
            Din text: <q>{result.originalText}</q>
          </p>
        </div>
        <RatingBadge presentation={presentation} compact />
      </div>

      {result.matchStatus === 'unknown' && (
        <p className="ingredient-result__notice">{result.matchMessage}</p>
      )}

      {result.matchStatus === 'possible_match' && (
        <div className="ingredient-result__notice">
          <p>{result.matchMessage}</p>
          {result.candidates.length > 0 && (
            <div>
              <strong>Möjliga kandidater:</strong>
              <ul>
                {result.candidates.slice(0, 4).map((candidate) => (
                  <li key={candidate.itemId}>
                    {candidate.matchedName} – index {candidate.rating}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {result.matchStatus === 'matched' && (
        <>
          <dl className="ingredient-result__metadata">
            <div>
              <dt>Kategori</dt>
              <dd>
                {result.category}
                {result.subcategory ? ` / ${result.subcategory}` : ''}
              </dd>
            </div>
            {result.percentage !== null && (
              <div>
                <dt>Angiven mängd</dt>
                <dd>{result.percentage.toLocaleString('sv-SE')} %</dd>
              </div>
            )}
          </dl>

          {result.triggerLabels.length > 0 && (
            <ul className="flag-list" aria-label={`Flaggor för ${title}`}>
              {result.triggerLabels.map((flag) => (
                <li key={flag}>
                  <span aria-hidden="true">{flag}</span>
                  {flagLabels[flag]}
                </li>
              ))}
            </ul>
          )}

          {result.uncertainTriggerColumns.length > 0 && (
            <p className="ingredient-result__source-note">
              Källistan innehåller osäker information för en eller flera symbolkolumner.
            </p>
          )}

          {result.sourceReviewNeeded && (
            <p className="ingredient-result__source-note">
              Källposten innehåller en odefinierad markering som inte har tolkats.
              Indexet återges oförändrat från källistan.
            </p>
          )}

          {result.processWarnings.map((warning) => (
            <p className="process-warning" key={`${warning.keyword}:${warning.observedForm}`}>
              <span aria-hidden="true">!</span> {warning.message}
            </p>
          ))}

          {result.notes && (
            <div className="ingredient-result__notes">
              <strong>Källans anmärkning</strong>
              <p>{result.notes}</p>
            </div>
          )}

          <p className="ingredient-result__source">
            Källa: SIGHI, sida {result.sourcePage}
          </p>
        </>
      )}
    </article>
  )
}

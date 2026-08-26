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
  const isDerived =
    result.matchType === 'derived' || result.matchType === 'compound_derived'
  const presentation =
    result.matchStatus === 'possible_match'
      ? possiblePresentation
      : result.rating !== null
        ? getCompatibilityPresentation(result.rating)
        : unknownPresentation
  const title = isDerived ? result.originalText : (result.matchedName ?? result.originalText)

  return (
    <article className={`ingredient-result ingredient-result--${presentation.tone}`}>
      <div className="ingredient-result__top">
        <div className="ingredient-result__heading">
          <p className="ingredient-result__status">
            {result.matchStatus === 'matched'
              ? isDerived
                ? 'Härledd bedömning'
                : 'Explicit SIGHI-information'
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

      {isDerived && result.matchStatus === 'matched' && (
        <div className="ingredient-result__derived-note">
          <strong>
            Härledd från:{' '}
            {result.derivedFrom.map((source) => source.name).join(', ')}
          </strong>
          <p>
            {result.originalText} finns inte som en egen post i källistan.
            Bedömningen baseras därför på{' '}
            {result.derivedFrom.length === 1
              ? `basingrediensen ${result.derivedFrom[0]?.name ?? ''}`
              : 'de tydligt identifierade basingredienserna'}
            .
          </p>
          {!result.derivationComplete && (
            <p>
              Alla delar kunde inte bedömas entydigt. Resultatet visar den högsta
              bekräftade nivån och analysen är markerad som ofullständig.
            </p>
          )}
        </div>
      )}

      {result.matchStatus === 'matched' && (
        <>
          <dl className="ingredient-result__metadata">
            <div>
              <dt>{isDerived ? 'Basingrediensens kategori' : 'Kategori'}</dt>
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
            <div>
              {isDerived && (
                <p className="inherited-flag-label">Ärvda källflaggor</p>
              )}
              <ul
                className="flag-list"
                aria-label={`${isDerived ? 'Ärvda flaggor' : 'Flaggor'} för ${title}`}
              >
                {result.triggerLabels.map((flag) => (
                  <li key={flag}>
                    <span aria-hidden="true">{flag}</span>
                    {flagLabels[flag]}
                  </li>
                ))}
              </ul>
            </div>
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
              <strong>Observera:</strong> {warning.message}
            </p>
          ))}

          {result.notes && (
            <div className="ingredient-result__notes">
              <strong>Källans anmärkning</strong>
              <p>{result.notes}</p>
            </div>
          )}

          {isDerived ? (
            <div className="ingredient-result__source">
              {result.derivedFrom.map((source) => (
                <p key={source.itemId}>
                  Källa: SIGHI – {source.name}, sida {source.sourcePage}
                </p>
              ))}
            </div>
          ) : (
            <p className="ingredient-result__source">
              Källa: SIGHI, sida {result.sourcePage}
            </p>
          )}
        </>
      )}
    </article>
  )
}

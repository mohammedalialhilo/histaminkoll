import type {
  CompatibilityRating,
} from '../../types/histamineItem'
import type {
  IngredientAnalysis,
  IngredientAnalysisResult,
} from '../../features/analyzer'
import {
  getCompatibilityPresentation,
  unknownPresentation,
} from '../../lib/compatibilityPresentation'
import { IngredientResultCard } from './IngredientResultCard'
import { RatingBadge } from './RatingBadge'
import { SymbolLegend } from './SymbolLegend'

interface AnalysisResultsProps {
  analysis: IngredientAnalysis
  stale: boolean
}

const resultGroups: ReadonlyArray<{
  id: string
  heading: string
  matches: (result: IngredientAnalysisResult) => boolean
}> = [
  {
    id: 'very-high',
    heading: 'Mycket hög risk',
    matches: (result) => result.matchStatus === 'matched' && result.rating === 3,
  },
  {
    id: 'high',
    heading: 'Hög risk',
    matches: (result) => result.matchStatus === 'matched' && result.rating === 2,
  },
  {
    id: 'some',
    heading: 'Viss risk',
    matches: (result) => result.matchStatus === 'matched' && result.rating === 1,
  },
  {
    id: 'low',
    heading: 'Låg risk',
    matches: (result) => result.matchStatus === 'matched' && result.rating === 0,
  },
  {
    id: 'uncertain',
    heading: 'Osäkert / okänt',
    matches: (result) =>
      result.matchStatus !== 'matched' || result.rating === '?' || result.rating === '-',
  },
]

function getSummaryRating(analysis: IngredientAnalysis): CompatibilityRating | null {
  if (analysis.overallKnownRating !== null) return analysis.overallKnownRating
  if (analysis.overall.nonNumericRatings.some(({ rating }) => rating === '?')) return '?'
  if (analysis.overall.nonNumericRatings.some(({ rating }) => rating === '-')) return '-'
  return null
}

export function AnalysisResults({ analysis, stale }: AnalysisResultsProps) {
  const summaryRating = getSummaryRating(analysis)
  const summaryPresentation =
    summaryRating === null
      ? {
          ...unknownPresentation,
          index: '-' as const,
          riskLabel: 'Kan inte bedömas',
          description: 'Inga ingredienser kunde matchas tillförlitligt',
        }
      : getCompatibilityPresentation(summaryRating)
  const hasUnmatchedIngredients = analysis.ingredients.some(
    (result) => result.matchStatus !== 'matched',
  )
  const unresolvedCount = analysis.ingredients.filter(
    (result) => result.matchStatus !== 'matched',
  ).length
  const incompleteDerivationCount = analysis.ingredients.filter(
    (result) => result.matchStatus === 'matched' && !result.derivationComplete,
  ).length
  const hasIncompleteIngredients =
    hasUnmatchedIngredients || incompleteDerivationCount > 0

  return (
    <section className="analysis-results" aria-labelledby="results-heading">
      <div className={`summary-card summary-card--${summaryPresentation.tone}`}>
        <div className="summary-card__content">
          <p className="section-label">Analysresultat</p>
          <h2 id="results-heading">
            Histamin<wbr />kompatibilitets<wbr />index
          </h2>
          <RatingBadge presentation={summaryPresentation} />

          {hasIncompleteIngredients && (
            <p className="summary-card__partial">
              <strong>Delvis analys</strong>
              <span>
                {hasUnmatchedIngredients
                  ? unresolvedCount === 1
                    ? '1 ingrediens kunde inte matchas tillförlitligt.'
                    : `${unresolvedCount} ingredienser kunde inte matchas tillförlitligt.`
                  : incompleteDerivationCount === 1
                    ? '1 härledd ingrediens innehåller delar som inte kunde bedömas.'
                    : `${incompleteDerivationCount} härledda ingredienser innehåller delar som inte kunde bedömas.`}
              </span>
            </p>
          )}
          {!hasIncompleteIngredients && !analysis.analysisComplete && (
            <p className="summary-card__partial">
              <strong>Indexet är inte fullständigt</strong>
              <span>Analysen innehåller information som saknar ett numeriskt index.</span>
            </p>
          )}
          {stale && (
            <p className="summary-card__stale">
              Texten har ändrats sedan analysen. Analysera igen för ett uppdaterat resultat.
            </p>
          )}
        </div>

        <div
          className="summary-card__count"
          aria-label={`${analysis.ingredients.length} analyserade ingredienser`}
        >
          <strong>{analysis.ingredients.length}</strong>
          <span>analyserade</span>
        </div>
      </div>

      <div className="result-list-heading">
        <div>
          <p className="section-label">Detaljer</p>
          <h3>Ingredienser</h3>
        </div>
        <span>{analysis.ingredients.length} resultat</span>
      </div>

      <div className="result-groups" aria-label="Ingrediensresultat">
        {resultGroups.map((group) => {
          const results = analysis.ingredients.filter(group.matches)
          if (!results.length) return null

          return (
            <section className="result-group" key={group.id} aria-labelledby={`${group.id}-heading`}>
              <div className="result-group__heading">
                <h3 id={`${group.id}-heading`}>{group.heading}</h3>
                <span>{results.length}</span>
              </div>
              <div className="ingredient-results">
                {results.map((result, index) => (
                  <IngredientResultCard
                    result={result}
                    key={`${result.originalText}:${result.sourceItemId ?? result.matchStatus}:${index}`}
                  />
                ))}
              </div>
            </section>
          )
        })}
      </div>

      {analysis.traceSection.detected && (
        <section className="trace-results" aria-labelledby="trace-heading">
          <div className="trace-results__heading">
            <div>
              <h3 id="trace-heading">Kan innehålla / spårinformation</h3>
              <p>{analysis.traceSection.disclaimer}</p>
            </div>
          </div>
          <div className="ingredient-results">
            {analysis.traceIngredients.map((result, index) => (
              <IngredientResultCard
                result={result}
                key={`trace:${result.originalText}:${index}`}
              />
            ))}
          </div>
        </section>
      )}

      <SymbolLegend />
    </section>
  )
}

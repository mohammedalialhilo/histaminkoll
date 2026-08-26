import { useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { analyzeIngredients } from '../../features/analyzer'
import type { IngredientAnalysis } from '../../features/analyzer'
import { asIngredientText } from '../../features/ocr'
import type { IngredientText } from '../../features/ocr'
import { AnalysisResults } from './AnalysisResults'
import { ScanIngredientPanel } from './ScanIngredientPanel'

type InputMode = 'text' | 'scan'
type AnalyzeFunction = typeof analyzeIngredients
type AnalysisRunResult = 'success' | 'no_ingredients' | 'error'

interface AnalyzerToolProps {
  analyze?: AnalyzeFunction
}

export function AnalyzerTool({ analyze = analyzeIngredients }: AnalyzerToolProps) {
  const [mode, setMode] = useState<InputMode>('text')
  const [ingredientText, setIngredientText] = useState('')
  const [ocrText, setOcrText] = useState<IngredientText>(asIngredientText(''))
  const [lastAnalyzedText, setLastAnalyzedText] = useState('')
  const [lastAnalysisMode, setLastAnalysisMode] = useState<InputMode | null>(null)
  const [analysis, setAnalysis] = useState<IngredientAnalysis | null>(null)
  const [error, setError] = useState('')
  const [analysisError, setAnalysisError] = useState('')
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  const activeAnalyzedText = lastAnalysisMode === 'scan' ? ocrText : ingredientText
  const resultsAreStale = analysis !== null && activeAnalyzedText !== lastAnalyzedText

  function clearAnalysis() {
    setLastAnalyzedText('')
    setLastAnalysisMode(null)
    setAnalysis(null)
  }

  function runAnalysis(text: string, inputMode: InputMode): AnalysisRunResult {
    let nextAnalysis: IngredientAnalysis
    try {
      nextAnalysis = analyze(text)
    } catch {
      clearAnalysis()
      setAnalysisError(
        'Ingrediensdatabasen kunde inte läsas. Ladda om sidan och försök igen.',
      )
      return 'error'
    }

    if (nextAnalysis.ingredients.length === 0) {
      clearAnalysis()
      setAnalysisError('')
      return 'no_ingredients'
    }

    setAnalysis(nextAnalysis)
    setLastAnalyzedText(text)
    setLastAnalysisMode(inputMode)
    setAnalysisError('')
    return 'success'
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!ingredientText.trim()) {
      setError('Skriv eller klistra in minst en ingrediens innan du analyserar.')
      textareaRef.current?.focus()
      return
    }

    setError('')
    const result = runAnalysis(ingredientText, 'text')
    if (result === 'no_ingredients') {
      setError('Ingen ingrediens kunde identifieras. Skriv minst ett ingrediensnamn.')
      textareaRef.current?.focus()
    }
  }

  function handleClear() {
    setIngredientText('')
    if (lastAnalysisMode === 'text') {
      clearAnalysis()
    }
    setError('')
    setAnalysisError('')
    textareaRef.current?.focus()
  }

  return (
    <>
      <section className="analyzer" id="analysverktyg" aria-labelledby="intro-heading">
        <div className="mode-picker" role="group" aria-label="Välj inmatningssätt">
          <button
            type="button"
            className={`mode-option${mode === 'text' ? ' mode-option--active' : ''}`}
            aria-pressed={mode === 'text'}
            aria-controls="text-input-panel"
            onClick={() => setMode('text')}
          >
            Skriv ingredienser
          </button>

          <button
            type="button"
            className={`mode-option${mode === 'scan' ? ' mode-option--active' : ''}`}
            aria-pressed={mode === 'scan'}
            aria-controls="scan-input-panel"
            onClick={() => setMode('scan')}
          >
            Skanna ingredienslista
          </button>
        </div>

        <div className="input-panel" hidden={mode !== 'text'}>
          <form className="text-analyzer" id="text-input-panel" onSubmit={handleSubmit}>
            <div className="text-analyzer__field">
              <label htmlFor="ingredient-text">Ingrediensförteckning</label>
              <p id="ingredient-help">
                Klistra in hela ingrediensförteckningen från förpackningen.
              </p>
              <textarea
                ref={textareaRef}
                id="ingredient-text"
                name="ingredients"
                rows={7}
                value={ingredientText}
                aria-describedby={`ingredient-help${error ? ' ingredient-error' : ''}`}
                aria-invalid={Boolean(error)}
                placeholder="Ingredienser: vatten, vetemjöl, tomat, citronsyra (E330)"
                onChange={(event) => {
                  setIngredientText(event.target.value)
                  if (error) setError('')
                }}
              />
              {error && (
                <p className="field-error" id="ingredient-error" role="alert">
                  {error}
                </p>
              )}
            </div>

            <div className="text-analyzer__actions">
              <button className="button button--primary" type="submit">
                Analysera ingredienser
              </button>
              <button
                className="button button--secondary"
                type="button"
                onClick={handleClear}
                disabled={!ingredientText && !analysis}
              >
                Rensa
              </button>
            </div>
          </form>
        </div>

        <div className="input-panel" hidden={mode !== 'scan'}>
          <ScanIngredientPanel
            ingredientText={ocrText}
            onIngredientTextChange={setOcrText}
            onAnalyze={(text) => runAnalysis(text, 'scan')}
          />
        </div>

        {analysisError && (
          <div className="analysis-error" role="alert">
            <strong>Analysen kunde inte genomföras</strong>
            <p>{analysisError}</p>
          </div>
        )}
      </section>

      <div className="analysis-live" aria-live="polite" aria-atomic="false">
        {analysis && <AnalysisResults analysis={analysis} stale={resultsAreStale} />}
      </div>
    </>
  )
}

import { useEffect, useRef, useState } from 'react'
import type { ChangeEvent, FormEvent } from 'react'
import {
  preprocessIngredientImage,
  recognizeIngredientImage,
  validateImageFile,
} from '../../features/ocr'

const LOW_CONFIDENCE_THRESHOLD = 70

interface ScanIngredientPanelProps {
  ocrText: string
  onOcrTextChange: (text: string) => void
  onAnalyze: (text: string) => 'success' | 'no_ingredients' | 'error'
}

type OcrStatus = 'idle' | 'processing' | 'success' | 'error'

function isReadableText(text: string): boolean {
  return /[\p{L}\p{N}]{3}/u.test(text)
}

function formatFileSize(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toLocaleString('sv-SE', {
    maximumFractionDigits: 1,
    minimumFractionDigits: 1,
  })} MB`
}

export function ScanIngredientPanel({
  ocrText,
  onOcrTextChange,
  onAnalyze,
}: ScanIngredientPanelProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [fileError, setFileError] = useState('')
  const [ocrError, setOcrError] = useState('')
  const [reviewError, setReviewError] = useState('')
  const [ocrStatus, setOcrStatus] = useState<OcrStatus>('idle')
  const [progress, setProgress] = useState(0)
  const [confidence, setConfidence] = useState<number | null>(null)
  const previewUrlRef = useRef<string | null>(null)
  const ocrTextareaRef = useRef<HTMLTextAreaElement>(null)
  const isProcessing = ocrStatus === 'processing'

  useEffect(
    () => () => {
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current)
    },
    [],
  )

  function replacePreviewUrl(file: File | null) {
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current)

    const nextUrl = file ? URL.createObjectURL(file) : null
    previewUrlRef.current = nextUrl
    setPreviewUrl(nextUrl)
  }

  function resetOcrResult() {
    setOcrStatus('idle')
    setOcrError('')
    setReviewError('')
    setProgress(0)
    setConfidence(null)
    onOcrTextChange('')
  }

  function handleFileSelection(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return

    const validation = validateImageFile(file)
    if (!validation.valid) {
      setFileError(validation.message)
      return
    }

    setFileError('')
    setSelectedFile(file)
    replacePreviewUrl(file)
    resetOcrResult()
  }

  function removeSelectedImage() {
    setSelectedFile(null)
    replacePreviewUrl(null)
    setFileError('')
    resetOcrResult()
  }

  async function handleReadImage() {
    if (!selectedFile || isProcessing) return

    setOcrStatus('processing')
    setOcrError('')
    setReviewError('')
    setProgress(1)
    setConfidence(null)
    onOcrTextChange('')

    try {
      const preparedImage = await preprocessIngredientImage(selectedFile)
      const result = await recognizeIngredientImage(preparedImage, ({ progress: value }) => {
        const nextProgress = Math.round(Math.min(1, Math.max(0, value)) * 100)
        setProgress((currentProgress) => Math.max(currentProgress, nextProgress))
      })

      if (!isReadableText(result.text)) {
        setOcrStatus('error')
        setOcrError(
          'Ingen läsbar ingredienstext kunde identifieras. Försök med en skarpare bild med bättre ljus, eller skriv ingredienserna manuellt.',
        )
        return
      }

      onOcrTextChange(result.text)
      setConfidence(result.confidence)
      setProgress(100)
      setOcrStatus('success')
      requestAnimationFrame(() => ocrTextareaRef.current?.focus())
    } catch {
      setOcrStatus('error')
      setOcrError(
        'Texten kunde inte läsas från bilden. Försök med en skarpare bild med bättre ljus, eller skriv ingredienserna manuellt.',
      )
    }
  }

  function handleAnalyze(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!ocrText.trim()) {
      setReviewError('Kontrollera och fyll i den avlästa texten innan du analyserar.')
      ocrTextareaRef.current?.focus()
      return
    }

    setReviewError('')
    const analysisResult = onAnalyze(ocrText)
    if (analysisResult === 'no_ingredients') {
      setReviewError('Ingen ingrediens kunde identifieras. Skriv minst ett ingrediensnamn.')
      ocrTextareaRef.current?.focus()
    }
  }

  const roundedConfidence =
    confidence === null ? null : Math.round(Math.min(100, Math.max(0, confidence)))
  const hasLowConfidence =
    roundedConfidence !== null && roundedConfidence < LOW_CONFIDENCE_THRESHOLD

  return (
    <div className="scan-panel" id="scan-input-panel">
      <div className="scan-panel__heading">
        <span className="scan-panel__icon" aria-hidden="true">
          <svg viewBox="0 0 24 24">
            <path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M8 9h8v7H8z" />
          </svg>
        </span>
        <div>
          <h3>Skanna ingredienslista</h3>
          <p>Välj en bild från enheten eller ta ett nytt foto av ingredienslistan.</p>
        </div>
      </div>

      <aside className="privacy-note" aria-label="Integritetsinformation">
        <span aria-hidden="true">✓</span>
        <p>Din bild behandlas lokalt i webbläsaren och laddas inte upp för analys.</p>
      </aside>

      <div className="image-inputs" aria-label="Välj ingrediensbild">
        <div className="image-input-wrapper">
          <input
            className="image-input"
            id="ingredient-image-library"
            type="file"
            accept="image/*"
            disabled={isProcessing}
            onChange={handleFileSelection}
          />
          <label className="button button--secondary file-picker" htmlFor="ingredient-image-library">
            Välj befintlig bild
          </label>
        </div>

        <div className="image-input-wrapper">
          <input
            className="image-input"
            id="ingredient-image-camera"
            type="file"
            accept="image/*"
            capture="environment"
            disabled={isProcessing}
            onChange={handleFileSelection}
          />
          <label className="button button--secondary file-picker" htmlFor="ingredient-image-camera">
            Ta nytt foto
          </label>
        </div>
      </div>
      <p className="image-requirements">JPG, JPEG, PNG eller WebP. Högst 15 MB.</p>

      {fileError && (
        <p className="field-error scan-panel__error" role="alert">
          {fileError}
        </p>
      )}

      {selectedFile && previewUrl && (
        <div className="selected-image">
          <figure className="image-preview">
            <img src={previewUrl} alt="Förhandsvisning av vald ingrediensbild" />
            <figcaption>
              <span>{selectedFile.name}</span>
              <span>{formatFileSize(selectedFile.size)}</span>
            </figcaption>
          </figure>

          <div className="selected-image__actions">
            <button
              className="button button--primary"
              type="button"
              disabled={isProcessing}
              onClick={() => {
                void handleReadImage()
              }}
            >
              {isProcessing ? 'Läser text…' : 'Läs text från bilden'}
            </button>
            <button
              className="button button--secondary"
              type="button"
              disabled={isProcessing}
              onClick={removeSelectedImage}
            >
              Ta bort bild
            </button>
          </div>
        </div>
      )}

      {isProcessing && (
        <div className="ocr-progress" role="status" aria-live="polite">
          <div>
            <strong>Textigenkänning pågår</strong>
            <span>{progress} %</span>
          </div>
          <progress aria-label="Förlopp för textigenkänning" max="100" value={progress}>
            {progress} %
          </progress>
          <p>Bearbetningen sker lokalt och kan ta en stund.</p>
        </div>
      )}

      {ocrError && (
        <div className="ocr-error" role="alert">
          <strong>Textigenkänningen misslyckades</strong>
          <p>{ocrError}</p>
        </div>
      )}

      {ocrStatus === 'success' && (
        <form className="ocr-review" onSubmit={handleAnalyze}>
          <div className="ocr-review__heading">
            <h3>Kontrollera den avlästa texten</h3>
            {roundedConfidence !== null && (
              <span>Textigenkänningens tillförlitlighet: {roundedConfidence} %</span>
            )}
          </div>

          <p className="ocr-review__warning" id="ocr-review-help">
            Kontrollera den avlästa texten innan du analyserar. OCR kan göra fel.
          </p>
          {hasLowConfidence && (
            <p className="ocr-confidence-warning" role="status">
              Textigenkänningen är osäker. Kontrollera texten noggrant.
            </p>
          )}

          <label htmlFor="ocr-ingredient-text">Avläst ingredienstext</label>
          <textarea
            ref={ocrTextareaRef}
            id="ocr-ingredient-text"
            rows={7}
            value={ocrText}
            aria-describedby={`ocr-review-help${reviewError ? ' ocr-review-error' : ''}`}
            aria-invalid={Boolean(reviewError)}
            onChange={(event) => {
              onOcrTextChange(event.target.value)
              if (reviewError) setReviewError('')
            }}
          />
          {reviewError && (
            <p className="field-error" id="ocr-review-error" role="alert">
              {reviewError}
            </p>
          )}

          <div className="text-analyzer__actions">
            <button className="button button--primary" type="submit">
              Analysera ingredienser
            </button>
            <button
              className="button button--secondary"
              type="button"
              disabled={!ocrText}
              onClick={() => onOcrTextChange('')}
            >
              Rensa text
            </button>
          </div>
        </form>
      )}
    </div>
  )
}

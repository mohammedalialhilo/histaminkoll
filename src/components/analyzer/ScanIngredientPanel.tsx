import { useEffect, useRef, useState } from 'react'
import type { ChangeEvent, FormEvent } from 'react'
import {
  asIngredientText,
  detectIngredientRegion,
  IngredientSectionNotFoundError,
  performIngredientOcr,
  performLayoutOcr,
  preprocessIngredientImage,
  validateImageFile,
} from '../../features/ocr'
import type {
  IngredientRegionSource,
  IngredientText,
  NormalizedCropRectangle,
} from '../../features/ocr'
import { ImageCropSelector } from './ImageCropSelector'

const HIGH_CONFIDENCE_THRESHOLD = 80
const DEFAULT_MANUAL_CROP: NormalizedCropRectangle = {
  x: 0.05,
  y: 0.2,
  width: 0.9,
  height: 0.55,
}

interface ScanIngredientPanelProps {
  ingredientText: IngredientText
  onIngredientTextChange: (text: IngredientText) => void
  onAnalyze: (text: IngredientText) => 'success' | 'no_ingredients' | 'error'
}

type OcrStatus =
  | 'idle'
  | 'locating'
  | 'crop_review'
  | 'manual_crop'
  | 'recognizing'
  | 'success'
  | 'error'

function formatFileSize(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toLocaleString('sv-SE', {
    maximumFractionDigits: 1,
    minimumFractionDigits: 1,
  })} MB`
}

export function ScanIngredientPanel({
  ingredientText,
  onIngredientTextChange,
  onAnalyze,
}: ScanIngredientPanelProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [preparedImage, setPreparedImage] = useState<Blob | null>(null)
  const [crop, setCrop] = useState<NormalizedCropRectangle>(DEFAULT_MANUAL_CROP)
  const [cropSource, setCropSource] = useState<IngredientRegionSource>('manual')
  const [fileError, setFileError] = useState('')
  const [ocrError, setOcrError] = useState('')
  const [reviewError, setReviewError] = useState('')
  const [ocrStatus, setOcrStatus] = useState<OcrStatus>('idle')
  const [progress, setProgress] = useState(0)
  const [confidence, setConfidence] = useState<number | null>(null)
  const previewUrlRef = useRef<string | null>(null)
  const operationIdRef = useRef(0)
  const ocrTextareaRef = useRef<HTMLTextAreaElement>(null)
  const isProcessing = ocrStatus === 'locating' || ocrStatus === 'recognizing'

  useEffect(
    () => () => {
      operationIdRef.current += 1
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
    operationIdRef.current += 1
    setOcrStatus('idle')
    setPreparedImage(null)
    setCrop(DEFAULT_MANUAL_CROP)
    setCropSource('manual')
    setOcrError('')
    setReviewError('')
    setProgress(0)
    setConfidence(null)
    onIngredientTextChange(asIngredientText(''))
  }

  async function locateIngredientList(file: File) {
    const operationId = ++operationIdRef.current
    setOcrStatus('locating')
    setOcrError('')
    setProgress(1)

    try {
      const prepared = await preprocessIngredientImage(file)
      if (operationId !== operationIdRef.current) return
      setPreparedImage(prepared)
      const layout = await performLayoutOcr(prepared, ({ progress: value }) => {
        if (operationId !== operationIdRef.current) return
        setProgress(Math.round(Math.min(1, Math.max(0, value)) * 55))
      })
      if (operationId !== operationIdRef.current) return

      const detectedRegion = detectIngredientRegion(layout)
      if (!detectedRegion) {
        setCrop(DEFAULT_MANUAL_CROP)
        setCropSource('manual')
        setOcrStatus('manual_crop')
        setProgress(0)
        return
      }

      setCrop(detectedRegion.normalizedCrop)
      setCropSource('automatic')
      setOcrStatus('crop_review')
      setProgress(55)
    } catch {
      if (operationId !== operationIdRef.current) return
      setOcrStatus('error')
      setOcrError(
        'Bilden kunde inte undersökas. Försök med en skarpare bild eller markera ingredienslistan manuellt.',
      )
    }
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

    resetOcrResult()
    setFileError('')
    setSelectedFile(file)
    replacePreviewUrl(file)
    void locateIngredientList(file)
  }

  function removeSelectedImage() {
    resetOcrResult()
    setSelectedFile(null)
    replacePreviewUrl(null)
    setFileError('')
  }

  function beginManualCrop() {
    if (!preparedImage && selectedFile) {
      void locateIngredientList(selectedFile)
      return
    }
    setCropSource('manual')
    setOcrStatus('manual_crop')
    setOcrError('')
  }

  async function readSelectedRegion() {
    if (!preparedImage || isProcessing) return
    const operationId = ++operationIdRef.current
    setOcrStatus('recognizing')
    setOcrError('')
    setReviewError('')
    setProgress(56)
    setConfidence(null)
    onIngredientTextChange(asIngredientText(''))

    try {
      const result = await performIngredientOcr(
        preparedImage,
        crop,
        cropSource,
        ({ progress: value }) => {
          if (operationId !== operationIdRef.current) return
          setProgress(55 + Math.round(Math.min(1, Math.max(0, value)) * 45))
        },
      )
      if (operationId !== operationIdRef.current) return

      onIngredientTextChange(result.ingredientText)
      setConfidence(result.confidence)
      setProgress(100)
      setOcrStatus('success')
      requestAnimationFrame(() => ocrTextareaRef.current?.focus())
    } catch (error) {
      if (operationId !== operationIdRef.current) return
      if (error instanceof IngredientSectionNotFoundError) {
        setCropSource('manual')
        setOcrStatus('manual_crop')
        setOcrError(
          'Texten i markeringen kunde inte identifieras säkert som en ingredienslista. Justera markeringen eller skriv ingredienserna manuellt.',
        )
        return
      }
      setOcrStatus('error')
      setOcrError(
        'Texten kunde inte läsas från markeringen. Försök med bättre ljus, en skarpare bild eller en ny beskärning.',
      )
    }
  }

  function handleAnalyze(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!ingredientText.trim()) {
      setReviewError('Kontrollera och fyll i ingredienslistan innan du analyserar.')
      ocrTextareaRef.current?.focus()
      return
    }

    setReviewError('')
    const analysisResult = onAnalyze(ingredientText)
    if (analysisResult === 'no_ingredients') {
      setReviewError('Ingen ingrediens kunde identifieras. Skriv minst ett ingrediensnamn.')
      ocrTextareaRef.current?.focus()
    }
  }

  const hasHighConfidence = confidence !== null && confidence >= HIGH_CONFIDENCE_THRESHOLD

  return (
    <div className="scan-panel" id="scan-input-panel">
      <div className="scan-panel__heading">
        <h3>Fotografera eller välj en bild</h3>
        <p>Fotografera baksidan så rakt och tydligt som möjligt.</p>
      </div>

      <p className="privacy-note">Bilden behandlas lokalt i din webbläsare.</p>

      <div className="image-inputs" aria-label="Välj ingrediensbild">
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
          <label className="button button--primary file-picker" htmlFor="ingredient-image-camera">
            Ta foto
          </label>
        </div>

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
            Välj bild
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
        <div className="selected-image selected-image--crop-flow">
          {ocrStatus === 'crop_review' || ocrStatus === 'manual_crop' ? (
            <ImageCropSelector
              imageUrl={previewUrl}
              crop={crop}
              adjustable={ocrStatus === 'manual_crop'}
              onChange={setCrop}
            />
          ) : (
            <figure className="image-preview">
              <img src={previewUrl} alt="Förhandsvisning av vald ingrediensbild" />
              <figcaption>
                <span>{selectedFile.name}</span>
                <span>{formatFileSize(selectedFile.size)}</span>
              </figcaption>
            </figure>
          )}

          <div className="selected-image__content">
            {ocrStatus === 'crop_review' && (
              <div className="crop-message" role="status">
                <strong>Vi hittade ingredienslistan. Kontrollera markeringen.</strong>
                <p>Endast text inom markeringen läses i nästa steg.</p>
                <div className="selected-image__actions">
                  <button
                    className="button button--primary"
                    type="button"
                    onClick={() => void readSelectedRegion()}
                  >
                    Använd markerat område
                  </button>
                  <button className="button button--secondary" type="button" onClick={beginManualCrop}>
                    Justera område
                  </button>
                </div>
              </div>
            )}

            {ocrStatus === 'manual_crop' && (
              <div className="crop-message" role="status">
                <strong>Ingredienslistan kunde inte identifieras automatiskt.</strong>
                <p>
                  Markera ingrediensförteckningen i bilden eller skriv ingredienserna manuellt.
                </p>
                <p>Markera ingredienslistan i bilden för bättre textigenkänning.</p>
                {ocrError && <p className="field-error">{ocrError}</p>}
                <div className="selected-image__actions">
                  <button
                    className="button button--primary"
                    type="button"
                    onClick={() => void readSelectedRegion()}
                  >
                    Använd markerat område
                  </button>
                </div>
              </div>
            )}

            {(ocrStatus === 'idle' || ocrStatus === 'error') && (
              <div className="selected-image__actions">
                <button className="button button--primary" type="button" onClick={beginManualCrop}>
                  Beskär ingredienslistan
                </button>
              </div>
            )}

            {ocrStatus === 'locating' && (
              <div className="selected-image__actions">
                <button className="button button--secondary" type="button" disabled>
                  Beskär ingredienslistan
                </button>
              </div>
            )}

            {ocrStatus !== 'success' && (
              <button
                className="button button--text remove-image-button"
                type="button"
                disabled={isProcessing}
                onClick={removeSelectedImage}
              >
                Ta bort bild
              </button>
            )}
          </div>
        </div>
      )}

      {isProcessing && (
        <div className="ocr-progress" role="status" aria-live="polite">
          <div>
            <strong>
              {ocrStatus === 'locating'
                ? 'Söker efter ingredienslistan'
                : 'Läser den markerade ingredienslistan'}
            </strong>
            <span>{progress} %</span>
          </div>
          <progress aria-label="Förlopp för textigenkänning" max="100" value={progress}>
            {progress} %
          </progress>
          <p>Bild och text behandlas bara lokalt i webbläsaren.</p>
        </div>
      )}

      {ocrStatus === 'error' && ocrError && (
        <div className="ocr-error" role="alert">
          <strong>Textigenkänningen misslyckades</strong>
          <p>{ocrError}</p>
        </div>
      )}

      {ocrStatus === 'success' && (
        <form className="ocr-review" onSubmit={handleAnalyze}>
          <div className="ocr-review__heading">
            <h3>Kontrollera ingredienslistan</h3>
          </div>

          <p id="ocr-review-help">
            Kontrollera att ingredienserna har lästs rätt innan analys.
          </p>
          <p
            className={hasHighConfidence ? 'ocr-confidence-high' : 'ocr-confidence-warning'}
            role="status"
          >
            {hasHighConfidence
              ? 'Hög textigenkänningssäkerhet'
              : 'Kontrollera texten noggrant – delar av texten kunde vara svåra att läsa.'}
          </p>

          <label htmlFor="ocr-ingredient-text">Avlästa ingredienser</label>
          <textarea
            ref={ocrTextareaRef}
            id="ocr-ingredient-text"
            rows={8}
            value={ingredientText}
            aria-describedby={`ocr-review-help${reviewError ? ' ocr-review-error' : ''}`}
            aria-invalid={Boolean(reviewError)}
            onChange={(event) => {
              onIngredientTextChange(asIngredientText(event.target.value))
              if (reviewError) setReviewError('')
            }}
          />
          {reviewError && (
            <p className="field-error" id="ocr-review-error" role="alert">
              {reviewError}
            </p>
          )}

          <div className="text-analyzer__actions ocr-review__actions">
            <button className="button button--primary" type="submit">
              Analysera ingredienser
            </button>
            <button
              className="button button--secondary"
              type="button"
              onClick={() => void readSelectedRegion()}
            >
              Läs bilden igen
            </button>
            <button className="button button--secondary" type="button" onClick={beginManualCrop}>
              Justera beskärning
            </button>
            <button className="button button--secondary" type="button" onClick={removeSelectedImage}>
              Ta bort bild
            </button>
          </div>
        </form>
      )}
    </div>
  )
}

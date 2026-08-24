import type { OcrProgressCallback, OcrRecognitionResult } from './types'

const ocrAssetRoot = `${import.meta.env.BASE_URL}ocr-assets`

interface TesseractProgressMessage {
  status: string
  progress: number
}

function mapTesseractProgress(message: TesseractProgressMessage): number {
  const boundedProgress = Math.min(1, Math.max(0, message.progress))

  switch (message.status) {
    case 'loading tesseract core':
      return 0.05 + boundedProgress * 0.2
    case 'loading language traineddata':
      return 0.25 + boundedProgress * 0.3
    case 'initializing api':
      return 0.55 + boundedProgress * 0.1
    case 'recognizing text':
      return 0.65 + boundedProgress * 0.35
    default:
      return Math.max(0.02, boundedProgress * 0.1)
  }
}

export async function recognizeIngredientImage(
  image: Blob,
  onProgress?: OcrProgressCallback,
): Promise<OcrRecognitionResult> {
  onProgress?.({ progress: 0.02 })

  const { default: Tesseract } = await import(
    'tesseract.js/dist/tesseract.esm.min.js'
  )
  const { createWorker, OEM, PSM } = Tesseract
  let worker: Awaited<ReturnType<typeof createWorker>> | null = null

  try {
    worker = await createWorker('swe', OEM.LSTM_ONLY, {
      workerPath: `${ocrAssetRoot}/worker.min.js`,
      corePath: `${ocrAssetRoot}/core`,
      langPath: `${ocrAssetRoot}/lang`,
      cacheMethod: 'none',
      gzip: true,
      workerBlobURL: false,
      logger: (message) => {
        onProgress?.({ progress: mapTesseractProgress(message) })
      },
    })

    await worker.setParameters({
      tessedit_pageseg_mode: PSM.AUTO,
      preserve_interword_spaces: '1',
    })

    const result = await worker.recognize(image, { rotateAuto: true })
    onProgress?.({ progress: 1 })

    return {
      text: result.data.text.replace(/\r\n?/g, '\n').trim(),
      confidence: Number.isFinite(result.data.confidence)
        ? result.data.confidence
        : null,
    }
  } finally {
    await worker?.terminate()
  }
}

import type { OcrProgressCallback } from './ocrTypes'

const ocrAssetRoot = `${import.meta.env.BASE_URL}ocr-assets`

interface TesseractProgressMessage {
  status: string
  progress: number
}

type TesseractModule = typeof import('tesseract.js')
type TesseractWorker = Awaited<ReturnType<TesseractModule['createWorker']>>

let workerPromise: Promise<TesseractWorker> | null = null
let modulePromise: Promise<TesseractModule> | null = null
let currentProgressCallback: OcrProgressCallback | undefined
let currentStage: 'layout' | 'ingredient' = 'layout'
let operationQueue: Promise<void> = Promise.resolve()

function mapTesseractProgress(message: TesseractProgressMessage): number {
  const boundedProgress = Math.min(1, Math.max(0, message.progress))

  switch (message.status) {
    case 'loading tesseract core':
      return 0.02 + boundedProgress * 0.18
    case 'loading language traineddata':
      return 0.2 + boundedProgress * 0.28
    case 'initializing api':
      return 0.48 + boundedProgress * 0.12
    case 'recognizing text':
      return 0.6 + boundedProgress * 0.4
    default:
      return Math.max(0.01, boundedProgress * 0.08)
  }
}

async function getTesseractModule(): Promise<TesseractModule> {
  modulePromise ??= import('tesseract.js/dist/tesseract.esm.min.js').then(
    ({ default: Tesseract }) => Tesseract,
  )
  return modulePromise
}

async function createLocalWorker(): Promise<TesseractWorker> {
  const Tesseract = await getTesseractModule()
  return Tesseract.createWorker('swe', Tesseract.OEM.LSTM_ONLY, {
    workerPath: `${ocrAssetRoot}/worker.min.js`,
    corePath: `${ocrAssetRoot}/core`,
    langPath: `${ocrAssetRoot}/lang`,
    cacheMethod: 'none',
    gzip: true,
    workerBlobURL: false,
    logger: (message) => {
      currentProgressCallback?.({
        progress: mapTesseractProgress(message),
        stage: currentStage,
      })
    },
  })
}

async function getWorker(): Promise<TesseractWorker> {
  workerPromise ??= createLocalWorker().catch((error: unknown) => {
    workerPromise = null
    throw error
  })
  return workerPromise
}

export async function withTesseractWorker<T>(
  stage: 'layout' | 'ingredient',
  onProgress: OcrProgressCallback | undefined,
  operation: (worker: TesseractWorker, module: TesseractModule) => Promise<T>,
): Promise<T> {
  let resolveQueue: (() => void) | undefined
  const precedingOperation = operationQueue
  operationQueue = new Promise<void>((resolve) => {
    resolveQueue = resolve
  })
  await precedingOperation

  currentStage = stage
  currentProgressCallback = onProgress
  onProgress?.({ progress: 0.01, stage })

  try {
    const [worker, module] = await Promise.all([getWorker(), getTesseractModule()])
    return await operation(worker, module)
  } finally {
    currentProgressCallback = undefined
    resolveQueue?.()
  }
}

export async function terminateOcrWorker(): Promise<void> {
  const existingWorker = workerPromise
  workerPromise = null
  if (!existingWorker) return

  try {
    const worker = await existingWorker
    await worker.terminate()
  } catch {
    // A failed/partially initialized worker has no additional resource to release.
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', () => {
    void terminateOcrWorker()
  })
}

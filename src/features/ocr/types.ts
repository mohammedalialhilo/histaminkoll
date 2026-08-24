export interface OcrProgressUpdate {
  progress: number
}

export interface OcrRecognitionResult {
  text: string
  confidence: number | null
}

export type OcrProgressCallback = (update: OcrProgressUpdate) => void

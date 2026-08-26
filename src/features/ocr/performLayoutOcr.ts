import { loadImageSource } from './preprocessImage'
import { asRawOcrText } from './ocrTypes'
import type {
  OcrBlock,
  OcrBoundingBox,
  OcrLayoutResult,
  OcrLine,
  OcrProgressCallback,
  OcrWord,
} from './ocrTypes'
import { withTesseractWorker } from './tesseractWorker'

function copyBox(box: Tesseract.Bbox): OcrBoundingBox {
  return { x0: box.x0, y0: box.y0, x1: box.x1, y1: box.y1 }
}

function copyBlocks(blocks: Tesseract.Block[] | null): {
  blocks: OcrBlock[]
  lines: OcrLine[]
} {
  const copiedLines: OcrLine[] = []
  const copiedBlocks = (blocks ?? []).map((block, blockIndex): OcrBlock => ({
    text: block.text,
    confidence: block.confidence,
    bbox: copyBox(block.bbox),
    paragraphs: block.paragraphs.map((paragraph, paragraphIndex) => ({
      text: paragraph.text,
      confidence: paragraph.confidence,
      bbox: copyBox(paragraph.bbox),
      lines: paragraph.lines.map((line, lineIndex) => {
        const words: OcrWord[] = line.words.map((word) => ({
          text: word.text,
          confidence: word.confidence,
          bbox: copyBox(word.bbox),
        }))
        const copiedLine: OcrLine = {
          text: line.text.replace(/\s+$/u, ''),
          confidence: line.confidence,
          bbox: copyBox(line.bbox),
          words,
          blockIndex,
          paragraphIndex,
          lineIndex,
        }
        copiedLines.push(copiedLine)
        return copiedLine
      }),
    })),
  }))

  return { blocks: copiedBlocks, lines: copiedLines }
}

export async function performLayoutOcr(
  image: Blob,
  onProgress?: OcrProgressCallback,
): Promise<OcrLayoutResult> {
  const loaded = await loadImageSource(image)
  const imageWidth = loaded.width
  const imageHeight = loaded.height
  loaded.close()

  return withTesseractWorker('layout', onProgress, async (worker, Tesseract) => {
    await worker.setParameters({
      tessedit_pageseg_mode: Tesseract.PSM.AUTO,
      preserve_interword_spaces: '1',
    })

    const result = await worker.recognize(
      image,
      // EXIF orientation is already applied during preprocessing. Keeping layout
      // coordinates in that source space makes the subsequent crop exact.
      { rotateAuto: false },
      { text: true, blocks: true },
    )
    const layout = copyBlocks(result.data.blocks)
    onProgress?.({ progress: 1, stage: 'layout' })

    return {
      rawOcrText: asRawOcrText(result.data.text.replace(/\r\n?/gu, '\n').trim()),
      confidence: Number.isFinite(result.data.confidence) ? result.data.confidence : null,
      blocks: layout.blocks,
      lines: layout.lines,
      imageWidth,
      imageHeight,
    }
  })
}

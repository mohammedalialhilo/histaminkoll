import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from '../../src/App'
import { analyzeIngredients } from '../../src/features/analyzer'
import { AnalyzerTool } from '../../src/components/analyzer/AnalyzerTool'
import { preprocessIngredientImage } from '../../src/features/ocr/preprocessImage'
import { performIngredientOcr } from '../../src/features/ocr/performIngredientOcr'
import { performLayoutOcr } from '../../src/features/ocr/performLayoutOcr'
import { IngredientSectionNotFoundError } from '../../src/features/ocr/performIngredientOcr'
import { asIngredientText, asRawOcrText } from '../../src/features/ocr/ocrTypes'
import { MAX_IMAGE_SIZE_BYTES } from '../../src/features/ocr/validateImageFile'
import type { OcrLayoutResult, OcrLine } from '../../src/features/ocr/ocrTypes'

vi.mock('../../src/features/ocr/preprocessImage', async (importOriginal) => {
  const original = await importOriginal<typeof import('../../src/features/ocr/preprocessImage')>()
  return { ...original, preprocessIngredientImage: vi.fn() }
})

vi.mock('../../src/features/ocr/performLayoutOcr', () => ({
  performLayoutOcr: vi.fn(),
}))

vi.mock('../../src/features/ocr/performIngredientOcr', async (importOriginal) => {
  const original = await importOriginal<typeof import('../../src/features/ocr/performIngredientOcr')>()
  return { ...original, performIngredientOcr: vi.fn() }
})

const mockPreprocess = vi.mocked(preprocessIngredientImage)
const mockLayoutOcr = vi.mocked(performLayoutOcr)
const mockIngredientOcr = vi.mocked(performIngredientOcr)

function makeLine(text: string, y: number): OcrLine {
  return {
    text,
    confidence: 92,
    bbox: { x0: 80, y0: y, x1: 760, y1: y + 34 },
    words: [],
    blockIndex: 0,
    paragraphIndex: 0,
    lineIndex: y,
  }
}

function makeLayout(withHeading = true): OcrLayoutResult {
  const lines = withHeading
    ? [
        makeLine('TOMATKETCHUP', 60),
        makeLine('INGREDIENSER:', 300),
        makeLine('Tomat, socker, ättika, salt.', 350),
        makeLine('NÄRINGSVÄRDE', 430),
        makeLine('Energi 309 kJ', 480),
      ]
    : [
        makeLine('TOMATKETCHUP', 60),
        makeLine('NÄRINGSVÄRDE', 300),
        makeLine('Energi 309 kJ', 350),
      ]

  return {
    rawOcrText: asRawOcrText(lines.map((line) => line.text).join('\n')),
    confidence: 90,
    blocks: [],
    lines,
    imageWidth: 900,
    imageHeight: 1200,
  }
}

async function openScanMode() {
  const user = userEvent.setup()
  await user.click(screen.getByRole('button', { name: /Skanna ingredienslista/i }))
  return user
}

function selectLibraryImage(file: File) {
  fireEvent.change(screen.getByLabelText('Välj bild'), {
    target: { files: [file] },
  })
}

async function selectAndWaitForAutomaticCrop() {
  selectLibraryImage(new File(['bild'], 'etikett.webp', { type: 'image/webp' }))
  await screen.findByText('Vi hittade ingredienslistan. Kontrollera markeringen.')
}

describe('lokalt tvåstegs-OCR-flöde', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockPreprocess.mockResolvedValue(new Blob(['bearbetad bild'], { type: 'image/jpeg' }))
    mockLayoutOcr.mockResolvedValue(makeLayout())
    mockIngredientOcr.mockResolvedValue({
      ingredientText: asIngredientText('Tomat, socker, ättika, salt.'),
      confidence: 91,
      source: 'automatic',
      preprocessing: 'color',
    })
  })

  it('erbjuder kamera/bildbibliotek, lokal integritet och granskar automatisk beskärning', async () => {
    const { unmount } = render(<App />)
    await openScanMode()

    expect(screen.getByLabelText('Välj bild')).toHaveAttribute('accept', 'image/*')
    expect(screen.getByLabelText('Ta foto')).toHaveAttribute('capture', 'environment')
    expect(screen.getByText('Bilden behandlas lokalt i din webbläsare.')).toBeInTheDocument()

    await selectAndWaitForAutomaticCrop()
    expect(
      screen.getByAltText('Bild med markerat område för ingredienslistan'),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Använd markerat område' })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Justera område' })).toBeEnabled()

    const revokeObjectUrlMock = Object.getOwnPropertyDescriptor(
      URL,
      'revokeObjectURL',
    )?.value as ReturnType<typeof vi.fn>
    unmount()
    expect(revokeObjectUrlMock).toHaveBeenCalled()
  })

  it('avvisar fel filtyp och för stora bilder före OCR', async () => {
    render(<App />)
    await openScanMode()

    selectLibraryImage(new File(['bild'], 'ingredienser.gif', { type: 'image/gif' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Filformatet stöds inte.')
    expect(mockLayoutOcr).not.toHaveBeenCalled()

    const largeFile = new File(['bild'], 'stor.jpg', { type: 'image/jpeg' })
    Object.defineProperty(largeFile, 'size', { value: MAX_IMAGE_SIZE_BYTES + 1 })
    selectLibraryImage(largeFile)
    expect(screen.getByRole('alert')).toHaveTextContent('Bilden är för stor.')
    expect(mockLayoutOcr).not.toHaveBeenCalled()
  })

  it('visar separata framsteg för layoutpasset', async () => {
    let finishLayout: ((layout: OcrLayoutResult) => void) | undefined
    mockLayoutOcr.mockImplementation(
      (_image, onProgress) =>
        new Promise((resolve) => {
          finishLayout = resolve
          onProgress?.({ progress: 0.42, stage: 'layout' })
        }),
    )

    render(<App />)
    await openScanMode()
    selectLibraryImage(new File(['bild'], 'etikett.png', { type: 'image/png' }))

    expect(await screen.findByText('Söker efter ingredienslistan')).toBeInTheDocument()
    expect(screen.getByRole('progressbar')).toHaveValue(23)
    act(() => finishLayout?.(makeLayout()))
    expect(
      await screen.findByText('Vi hittade ingredienslistan. Kontrollera markeringen.'),
    ).toBeInTheDocument()
  })

  it('kör andra OCR-passet bara på vald region och visar endast ingredienser', async () => {
    render(<App />)
    const user = await openScanMode()
    await selectAndWaitForAutomaticCrop()

    expect(screen.queryByRole('heading', { name: 'Histaminkompatibilitetsindex' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Använd markerat område' }))

    expect(await screen.findByLabelText('Avlästa ingredienser')).toHaveValue(
      'Tomat, socker, ättika, salt.',
    )
    expect(screen.getByText('Hög textigenkänningssäkerhet')).toBeInTheDocument()
    expect(mockIngredientOcr).toHaveBeenCalledOnce()
    const [sourceImage, usedCrop, usedSource, progressCallback] =
      mockIngredientOcr.mock.calls[0] ?? []
    expect(sourceImage).toBeInstanceOf(Blob)
    expect(usedCrop?.width).toBeGreaterThan(0)
    expect(usedCrop?.height).toBeGreaterThan(0)
    expect(usedSource).toBe('automatic')
    expect(progressCallback).toEqual(expect.any(Function))
    expect(screen.queryByText(/Energi 309|TOMATKETCHUP/)).not.toBeInTheDocument()
  })

  it('misslyckas stängt till manuell beskärning utan ingrediensrubrik', async () => {
    mockLayoutOcr.mockResolvedValue(makeLayout(false))
    render(<App />)
    await openScanMode()
    selectLibraryImage(new File(['bild'], 'framsida.jpg', { type: 'image/jpeg' }))

    expect(
      await screen.findByText('Ingredienslistan kunde inte identifieras automatiskt.'),
    ).toBeInTheDocument()
    expect(
      screen.getByText(/Markera ingrediensförteckningen i bilden eller skriv ingredienserna manuellt/),
    ).toBeInTheDocument()
    expect(screen.queryByLabelText('Avlästa ingredienser')).not.toBeInTheDocument()
    expect(mockIngredientOcr).not.toHaveBeenCalled()
  })

  it('ger en touchvänlig manuell beskärning och tillåter rubriklös ingredienstext', async () => {
    mockLayoutOcr.mockResolvedValue(makeLayout(false))
    mockIngredientOcr.mockResolvedValue({
      ingredientText: asIngredientText('Vatten, socker, E211.'),
      confidence: 76,
      source: 'manual',
      preprocessing: 'enhanced',
    })
    render(<App />)
    const user = await openScanMode()
    selectLibraryImage(new File(['bild'], 'etikett.jpg', { type: 'image/jpeg' }))

    expect(await screen.findByRole('group', { name: 'Finjustera markeringen' })).toBeInTheDocument()
    expect(screen.getByLabelText('Vänsterkant')).toHaveAttribute('type', 'range')
    await user.click(screen.getByRole('button', { name: 'Använd markerat område' }))

    expect(await screen.findByLabelText('Avlästa ingredienser')).toHaveValue(
      'Vatten, socker, E211.',
    )
    expect(mockIngredientOcr).toHaveBeenCalledWith(
      expect.any(Blob),
      expect.any(Object),
      'manual',
      expect.any(Function),
    )
  })

  it('går tillbaka till manuell beskärning när regiontexten inte är säker', async () => {
    mockIngredientOcr.mockRejectedValue(new IngredientSectionNotFoundError())
    render(<App />)
    const user = await openScanMode()
    await selectAndWaitForAutomaticCrop()
    await user.click(screen.getByRole('button', { name: 'Använd markerat område' }))

    expect(await screen.findByText(/Texten i markeringen kunde inte identifieras säkert/)).toBeInTheDocument()
    expect(screen.queryByLabelText('Avlästa ingredienser')).not.toBeInTheDocument()
  })

  it('visar begriplig lågkonfidensvarning utan vetenskapligt säkerhetsanspråk', async () => {
    mockIngredientOcr.mockResolvedValue({
      ingredientText: asIngredientText('Tomat, salt.'),
      confidence: 48.4,
      source: 'automatic',
      preprocessing: 'enhanced',
    })
    render(<App />)
    const user = await openScanMode()
    await selectAndWaitForAutomaticCrop()
    await user.click(screen.getByRole('button', { name: 'Använd markerat område' }))

    expect(
      await screen.findByText(
        'Kontrollera texten noggrant – delar av texten kunde vara svåra att läsa.',
      ),
    ).toBeInTheDocument()
    expect(screen.queryByText(/48/)).not.toBeInTheDocument()
  })

  it('analyserar bara användargranskad IngredientText och aldrig layoutens råtext', async () => {
    const analyze = vi.fn(analyzeIngredients)
    render(<AnalyzerTool analyze={analyze} />)
    const user = await openScanMode()
    await selectAndWaitForAutomaticCrop()
    await user.click(screen.getByRole('button', { name: 'Använd markerat område' }))

    const textarea = await screen.findByLabelText('Avlästa ingredienser')
    await user.clear(textarea)
    await user.type(textarea, 'tomat')
    await user.click(screen.getByRole('button', { name: 'Analysera ingredienser' }))

    await waitFor(() => expect(analyze).toHaveBeenCalledWith('tomat'))
    expect(analyze).not.toHaveBeenCalledWith(expect.stringContaining('Energi'))
    expect(screen.getByRole('heading', { name: 'Histaminkompatibilitetsindex' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 4, name: 'tomat' })).toBeInTheDocument()
  })

  it('behåller textinmatningsläget när användaren växlar', async () => {
    render(<App />)
    const user = userEvent.setup()
    await user.type(screen.getByLabelText('Ingrediensförteckning'), 'broccoli')
    await user.click(screen.getByRole('button', { name: /Skanna ingredienslista/i }))
    await user.click(screen.getByRole('button', { name: /Skriv ingredienser/i }))
    expect(screen.getByLabelText('Ingrediensförteckning')).toHaveValue('broccoli')
  })
})

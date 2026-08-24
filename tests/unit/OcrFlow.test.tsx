import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from '../../src/App'
import { preprocessIngredientImage } from '../../src/features/ocr/preprocessImage'
import { recognizeIngredientImage } from '../../src/features/ocr/recognizeIngredientImage'
import { MAX_IMAGE_SIZE_BYTES } from '../../src/features/ocr/validateImageFile'
import type { OcrRecognitionResult } from '../../src/features/ocr/types'

vi.mock('../../src/features/ocr/preprocessImage', () => ({
  preprocessIngredientImage: vi.fn(),
}))

vi.mock('../../src/features/ocr/recognizeIngredientImage', () => ({
  recognizeIngredientImage: vi.fn(),
}))

const mockPreprocess = vi.mocked(preprocessIngredientImage)
const mockRecognize = vi.mocked(recognizeIngredientImage)

async function openScanMode() {
  const user = userEvent.setup()
  await user.click(screen.getByRole('button', { name: /Skanna ingredienslista/i }))
  return user
}

function selectLibraryImage(file: File) {
  fireEvent.change(screen.getByLabelText('Välj befintlig bild'), {
    target: { files: [file] },
  })
}

describe('lokalt OCR-flöde', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockPreprocess.mockResolvedValue(new Blob(['bearbetad bild'], { type: 'image/jpeg' }))
    mockRecognize.mockResolvedValue({
      text: 'Ingredienser: broccoli, tomat',
      confidence: 91,
    })
  })

  it('erbjuder bildbibliotek och bakre kamera samt visar en godkänd bild', async () => {
    const { unmount } = render(<App />)
    await openScanMode()

    const libraryInput = screen.getByLabelText('Välj befintlig bild')
    const cameraInput = screen.getByLabelText('Ta nytt foto')
    expect(libraryInput).toHaveAttribute('accept', 'image/*')
    expect(cameraInput).toHaveAttribute('accept', 'image/*')
    expect(cameraInput).toHaveAttribute('capture', 'environment')

    selectLibraryImage(new File(['bild'], 'ingredienser.webp', { type: 'image/webp' }))

    expect(
      screen.getByAltText('Förhandsvisning av vald ingrediensbild'),
    ).toBeInTheDocument()
    expect(screen.getByText('ingredienser.webp')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Läs text från bilden' })).toBeEnabled()
    expect(
      screen.getByText(
        'Din bild behandlas lokalt i webbläsaren och laddas inte upp för analys.',
      ),
    ).toBeInTheDocument()
    const revokeObjectUrlMock = Object.getOwnPropertyDescriptor(
      URL,
      'revokeObjectURL',
    )?.value as ReturnType<typeof vi.fn>
    expect(revokeObjectUrlMock).not.toHaveBeenCalled()
    unmount()
    expect(revokeObjectUrlMock).toHaveBeenCalledOnce()
  })

  it('avvisar en filtyp som inte stöds', async () => {
    render(<App />)
    await openScanMode()

    selectLibraryImage(new File(['bild'], 'ingredienser.gif', { type: 'image/gif' }))

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Filformatet stöds inte. Välj en bild i JPG-, JPEG-, PNG- eller WebP-format.',
    )
    expect(
      screen.queryByAltText('Förhandsvisning av vald ingrediensbild'),
    ).not.toBeInTheDocument()
  })

  it('avvisar en bild som är för stor', async () => {
    render(<App />)
    await openScanMode()

    const file = new File(['bild'], 'stor.jpg', { type: 'image/jpeg' })
    Object.defineProperty(file, 'size', { value: MAX_IMAGE_SIZE_BYTES + 1 })
    selectLibraryImage(file)

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Bilden är för stor. Välj en bild som är högst 15 MB.',
    )
  })

  it('visar OCR-laddning och fortskridande förlopp', async () => {
    let finishRecognition: ((result: OcrRecognitionResult) => void) | undefined
    mockRecognize.mockImplementation(
      (_image, onProgress) =>
        new Promise((resolve) => {
          finishRecognition = resolve
          onProgress?.({ progress: 0.42 })
        }),
    )

    render(<App />)
    const user = await openScanMode()
    selectLibraryImage(new File(['bild'], 'ingredienser.png', { type: 'image/png' }))
    await user.click(screen.getByRole('button', { name: 'Läs text från bilden' }))

    await waitFor(() => expect(mockRecognize).toHaveBeenCalledOnce())
    expect(screen.getByRole('status')).toHaveTextContent('Textigenkänning pågår')
    expect(screen.getByRole('progressbar')).toHaveValue(42)
    expect(screen.getByRole('button', { name: 'Läser text…' })).toBeDisabled()

    act(() => {
      finishRecognition?.({ text: 'Ingredienser: broccoli', confidence: 90 })
    })
    expect(await screen.findByLabelText('Avläst ingredienstext')).toHaveValue(
      'Ingredienser: broccoli',
    )
  })

  it('visar ett svenskt fel när OCR misslyckas', async () => {
    mockRecognize.mockRejectedValue(new Error('worker failed'))
    render(<App />)
    const user = await openScanMode()
    selectLibraryImage(new File(['bild'], 'ingredienser.jpg', { type: 'image/jpeg' }))

    await user.click(screen.getByRole('button', { name: 'Läs text från bilden' }))

    expect(await screen.findByText('Textigenkänningen misslyckades')).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Försök med en skarpare bild med bättre ljus, eller skriv ingredienserna manuellt.',
    )
  })

  it('visar fel när ingen läsbar text identifieras', async () => {
    mockRecognize.mockResolvedValue({ text: '  ', confidence: 12 })
    render(<App />)
    const user = await openScanMode()
    selectLibraryImage(new File(['bild'], 'suddig.jpg', { type: 'image/jpeg' }))

    await user.click(screen.getByRole('button', { name: 'Läs text från bilden' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Ingen läsbar ingredienstext kunde identifieras.',
    )
    expect(screen.queryByLabelText('Avläst ingredienstext')).not.toBeInTheDocument()
  })

  it('visar låg tillförlitlighet och analyserar aldrig OCR-text automatiskt', async () => {
    mockRecognize.mockResolvedValue({ text: 'Ingredienser: tomat', confidence: 48.4 })
    render(<App />)
    const user = await openScanMode()
    selectLibraryImage(new File(['bild'], 'ingredienser.jpg', { type: 'image/jpeg' }))

    await user.click(screen.getByRole('button', { name: 'Läs text från bilden' }))

    expect(await screen.findByLabelText('Avläst ingredienstext')).toHaveValue(
      'Ingredienser: tomat',
    )
    expect(
      screen.getByText('Textigenkänningen är osäker. Kontrollera texten noggrant.'),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('heading', { name: 'Histaminkompatibilitetsindex' }),
    ).not.toBeInTheDocument()
  })

  it('låter användaren redigera OCR-texten och analysera med samma analysmotor', async () => {
    render(<App />)
    const user = await openScanMode()
    selectLibraryImage(new File(['bild'], 'ingredienser.jpg', { type: 'image/jpeg' }))
    await user.click(screen.getByRole('button', { name: 'Läs text från bilden' }))

    const ocrTextarea = await screen.findByLabelText('Avläst ingredienstext')
    await user.clear(ocrTextarea)
    await user.type(ocrTextarea, 'tomat')
    await user.click(screen.getByRole('button', { name: 'Analysera ingredienser' }))

    expect(
      screen.getByRole('heading', { name: 'Histaminkompatibilitetsindex' }),
    ).toBeInTheDocument()
    expect(screen.getAllByLabelText('Index 2. Hög risk. Dålig tolerans.')).toHaveLength(2)
    expect(screen.getByRole('heading', { level: 4, name: 'tomat' })).toBeInTheDocument()
  })

  it('avvisar redigerad OCR-text som bara består av skiljetecken', async () => {
    render(<App />)
    const user = await openScanMode()
    selectLibraryImage(new File(['bild'], 'ingredienser.jpg', { type: 'image/jpeg' }))
    await user.click(screen.getByRole('button', { name: 'Läs text från bilden' }))

    const ocrTextarea = await screen.findByLabelText('Avläst ingredienstext')
    await user.clear(ocrTextarea)
    await user.type(ocrTextarea, ', ; () --- !!!')
    await user.click(screen.getByRole('button', { name: 'Analysera ingredienser' }))

    expect(ocrTextarea).toHaveFocus()
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Ingen ingrediens kunde identifieras. Skriv minst ett ingrediensnamn.',
    )
    expect(
      screen.queryByRole('heading', { name: 'Histaminkompatibilitetsindex' }),
    ).not.toBeInTheDocument()
  })

  it('bevarar inmatningen när användaren växlar mellan text och bild', async () => {
    render(<App />)
    const user = userEvent.setup()
    await user.type(screen.getByLabelText('Ingredienslista'), 'broccoli')
    await user.click(screen.getByRole('button', { name: /Skanna ingredienslista/i }))
    selectLibraryImage(new File(['bild'], 'ingredienser.png', { type: 'image/png' }))

    await user.click(screen.getByRole('button', { name: /Skriv ingredienser/i }))
    expect(screen.getByLabelText('Ingredienslista')).toHaveValue('broccoli')

    await user.click(screen.getByRole('button', { name: /Skanna ingredienslista/i }))
    expect(
      screen.getByAltText('Förhandsvisning av vald ingrediensbild'),
    ).toBeInTheDocument()
  })
})

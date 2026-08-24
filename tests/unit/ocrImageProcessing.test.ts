import {
  MAX_OCR_IMAGE_DIMENSION,
  MAX_OCR_IMAGE_PIXELS,
  calculatePreprocessedDimensions,
} from '../../src/features/ocr/preprocessImage'
import {
  MAX_IMAGE_SIZE_BYTES,
  validateImageFile,
} from '../../src/features/ocr/validateImageFile'

describe('validering av OCR-bilder', () => {
  it.each([
    ['ingredienser.jpg', 'image/jpeg'],
    ['ingredienser.jpeg', 'image/jpeg'],
    ['ingredienser.png', 'image/png'],
    ['ingredienser.webp', 'image/webp'],
  ])('godkänner %s med rätt MIME-typ', (name, type) => {
    const file = new File(['bild'], name, { type })

    expect(validateImageFile(file)).toEqual({ valid: true })
  })

  it('godkänner en stödd filändelse när enheten saknar MIME-typ', () => {
    const file = new File(['bild'], 'ingredienser.JPEG')

    expect(validateImageFile(file)).toEqual({ valid: true })
  })

  it('avvisar fel filtyp med ett svenskt felmeddelande', () => {
    const file = new File(['bild'], 'ingredienser.gif', { type: 'image/gif' })

    expect(validateImageFile(file)).toEqual({
      valid: false,
      code: 'unsupported_type',
      message:
        'Filformatet stöds inte. Välj en bild i JPG-, JPEG-, PNG- eller WebP-format.',
    })
  })

  it('avvisar en bild som är större än 15 MB', () => {
    const file = new File(['bild'], 'stor-bild.jpg', { type: 'image/jpeg' })
    Object.defineProperty(file, 'size', { value: MAX_IMAGE_SIZE_BYTES + 1 })

    expect(validateImageFile(file)).toEqual({
      valid: false,
      code: 'file_too_large',
      message: 'Bilden är för stor. Välj en bild som är högst 15 MB.',
    })
  })
})

describe('storleksanpassning inför OCR', () => {
  it('behåller mindre bilder i ursprunglig storlek och skalar aldrig upp', () => {
    expect(calculatePreprocessedDimensions(1200, 800)).toEqual({
      width: 1200,
      height: 800,
    })
  })

  it('skalar ned stora bilder proportionellt inom dimensions- och minnesgränsen', () => {
    const dimensions = calculatePreprocessedDimensions(8000, 6000)

    expect(dimensions.width / dimensions.height).toBeCloseTo(4 / 3, 2)
    expect(dimensions.width).toBeLessThanOrEqual(MAX_OCR_IMAGE_DIMENSION)
    expect(dimensions.height).toBeLessThanOrEqual(MAX_OCR_IMAGE_DIMENSION)
    expect(dimensions.width * dimensions.height).toBeLessThanOrEqual(
      MAX_OCR_IMAGE_PIXELS,
    )
  })

  it('avvisar ogiltiga bilddimensioner', () => {
    expect(() => calculatePreprocessedDimensions(0, 800)).toThrow(
      'Bilden har ogiltiga dimensioner.',
    )
  })
})

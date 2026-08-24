export const MAX_IMAGE_SIZE_BYTES = 15 * 1024 * 1024

export const SUPPORTED_IMAGE_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
] as const

export type ImageValidationErrorCode = 'unsupported_type' | 'file_too_large'

export type ImageValidationResult =
  | { valid: true }
  | {
      valid: false
      code: ImageValidationErrorCode
      message: string
    }

const supportedFileExtension = /\.(?:jpe?g|png|webp)$/i

export function validateImageFile(file: File): ImageValidationResult {
  const hasSupportedType = SUPPORTED_IMAGE_TYPES.includes(
    file.type.toLocaleLowerCase('en-US') as (typeof SUPPORTED_IMAGE_TYPES)[number],
  )
  const hasSupportedExtensionWithoutType =
    file.type === '' && supportedFileExtension.test(file.name)

  if (!hasSupportedType && !hasSupportedExtensionWithoutType) {
    return {
      valid: false,
      code: 'unsupported_type',
      message:
        'Filformatet stöds inte. Välj en bild i JPG-, JPEG-, PNG- eller WebP-format.',
    }
  }

  if (file.size > MAX_IMAGE_SIZE_BYTES) {
    return {
      valid: false,
      code: 'file_too_large',
      message: 'Bilden är för stor. Välj en bild som är högst 15 MB.',
    }
  }

  return { valid: true }
}

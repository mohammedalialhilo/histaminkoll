import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const tokens = readFileSync(
  join(process.cwd(), 'src/styles/tokens.css'),
  'utf8',
)
const globalStyles = readFileSync(
  join(process.cwd(), 'src/styles/global.css'),
  'utf8',
)
const documentHtml = readFileSync(join(process.cwd(), 'index.html'), 'utf8')

function token(name: string): string {
  const value = new RegExp(`${name}:\\s*(#[0-9a-f]{6})`, 'iu').exec(tokens)?.[1]
  if (!value) throw new Error(`Färgtoken saknas: ${name}`)
  return value
}

function relativeLuminance(hex: string): number {
  const channels = hex
    .slice(1)
    .match(/.{2}/gu)
    ?.map((channel) => Number.parseInt(channel, 16) / 255)
    .map((channel) =>
      channel <= 0.04045
        ? channel / 12.92
        : ((channel + 0.055) / 1.055) ** 2.4,
    )

  if (!channels || channels.length !== 3) throw new Error(`Ogiltig färg: ${hex}`)
  return 0.2126 * channels[0]! + 0.7152 * channels[1]! + 0.0722 * channels[2]!
}

function contrast(foreground: string, background: string): number {
  const first = relativeLuminance(foreground)
  const second = relativeLuminance(background)
  return (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05)
}

describe('tillgänglighetskritiska stilar', () => {
  it.each([
    ['--color-text-muted', '--color-surface'],
    ['--risk-0', '--risk-0-soft'],
    ['--risk-1', '--risk-1-soft'],
    ['--risk-2', '--risk-2-soft'],
    ['--risk-3', '--risk-3-soft'],
    ['--risk-unknown', '--risk-unknown-soft'],
  ])('har minst 4,5:1 i textkontrast för %s', (foreground, background) => {
    expect(contrast(token(foreground), token(background))).toBeGreaterThanOrEqual(4.5)
  })

  it('ger inmatningskontroller en urskiljbar kant', () => {
    expect(
      contrast(token('--color-border-strong'), token('--color-surface-subtle')),
    ).toBeGreaterThanOrEqual(3)

    const placeholderColor = /textarea::placeholder\s*\{[^}]*color:\s*(#[0-9a-f]{6})/isu.exec(
      globalStyles,
    )?.[1]
    expect(placeholderColor).toBeDefined()
    expect(contrast(placeholderColor as string, '#ffffff')).toBeGreaterThanOrEqual(4.5)
  })

  it('tillåter zoom och respekterar minskad rörelse', () => {
    expect(documentHtml).toContain('width=device-width, initial-scale=1.0')
    expect(documentHtml).not.toMatch(/user-scalable\s*=\s*no/iu)
    expect(globalStyles).toContain('@media (prefers-reduced-motion: reduce)')
  })

  it('behåller det återhållna visuella systemet utan gradienter', () => {
    expect(globalStyles).not.toMatch(/(?:linear|radial|conic)-gradient/iu)
    expect(globalStyles).not.toContain('backdrop-filter')
  })
})

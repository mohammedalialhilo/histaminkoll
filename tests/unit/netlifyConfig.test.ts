import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { contentSecurityPolicy } from '../../config/securityHeaders'

const projectRoot = process.cwd()
const netlifyConfig = readFileSync(join(projectRoot, 'netlify.toml'), 'utf8')
const packageJson = JSON.parse(
  readFileSync(join(projectRoot, 'package.json'), 'utf8'),
) as { scripts: Record<string, string> }

describe('Netlify-konfiguration', () => {
  it('bygger den statiska appen med Node 22 och publicerar dist', () => {
    expect(netlifyConfig).toMatch(/command\s*=\s*"npm run build"/u)
    expect(netlifyConfig).toMatch(/publish\s*=\s*"dist"/u)
    expect(netlifyConfig).toMatch(/NODE_VERSION\s*=\s*"22"/u)
    expect(packageJson.scripts.build).toContain('node scripts/audit-dist.mjs')
  })

  it('har SPA-fallback och rätt cachepolicy', () => {
    expect(netlifyConfig).toMatch(
      /\[\[redirects\]\][\s\S]*from\s*=\s*"\/\*"[\s\S]*to\s*=\s*"\/index\.html"[\s\S]*status\s*=\s*200/u,
    )
    expect(netlifyConfig).toMatch(
      /for\s*=\s*"\/assets\/\*"[\s\S]*max-age=31536000, immutable/u,
    )
    expect(netlifyConfig).toMatch(
      /for\s*=\s*"\/ocr-assets\/\*"[\s\S]*max-age=0, must-revalidate/u,
    )
  })

  it('tillåter lokal OCR under en restriktiv CSP', () => {
    expect(netlifyConfig).toContain(
      `Content-Security-Policy = "${contentSecurityPolicy}"`,
    )
    expect(contentSecurityPolicy).toContain("connect-src 'self'")
    expect(contentSecurityPolicy).toContain("script-src 'self' 'wasm-unsafe-eval'")
    expect(contentSecurityPolicy).toContain("worker-src 'self' blob:")
  })

  it('konfigurerar inga Netlify Functions', () => {
    expect(netlifyConfig).not.toMatch(/functions\s*=/iu)
    expect(existsSync(join(projectRoot, 'netlify', 'functions'))).toBe(false)
    expect(existsSync(join(projectRoot, 'functions'))).toBe(false)
  })
})

#!/usr/bin/env node

import { readdir, readFile, stat } from 'node:fs/promises'
import { extname, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const projectRoot = fileURLToPath(new URL('../', import.meta.url))
const distRoot = resolve(projectRoot, 'dist')
const allowedTopLevelEntries = new Set(['assets', 'favicon.svg', 'index.html', 'ocr-assets'])
const requiredOcrFiles = [
  'ocr-assets/worker.min.js',
  'ocr-assets/lang/swe.traineddata.gz',
  'ocr-assets/core/tesseract-core-lstm.wasm.js',
  'ocr-assets/core/tesseract-core-simd-lstm.wasm.js',
  'ocr-assets/core/tesseract-core-relaxedsimd-lstm.wasm.js',
]
const forbiddenExtensions = new Set([
  '.env',
  '.key',
  '.map',
  '.md',
  '.pdf',
  '.pem',
  '.py',
  '.ts',
  '.tsx',
])
const inspectedTextExtensions = new Set(['.css', '.html', '.js', '.svg'])

async function listFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true })
  const nestedFiles = await Promise.all(
    entries.map(async (entry) => {
      const absolutePath = resolve(directory, entry.name)
      return entry.isDirectory() ? listFiles(absolutePath) : [absolutePath]
    }),
  )
  return nestedFiles.flat()
}

function toPublicPath(absolutePath) {
  return relative(distRoot, absolutePath).split(sep).join('/')
}

const errors = []
let files
try {
  files = await listFiles(distRoot)
} catch (error) {
  console.error(`DIST-AUDIT MISSLYCKADES: dist kunde inte läsas: ${error.message}`)
  process.exit(1)
}

const publicPaths = new Set(files.map(toPublicPath))
for (const publicPath of publicPaths) {
  const topLevelEntry = publicPath.split('/')[0]
  if (!allowedTopLevelEntries.has(topLevelEntry)) {
    errors.push(`Oväntad toppnivåfil eller katalog: ${publicPath}`)
  }
  if (forbiddenExtensions.has(extname(publicPath).toLocaleLowerCase('en-US'))) {
    errors.push(`Förbjuden filtyp i dist: ${publicPath}`)
  }
}

for (const requiredFile of ['index.html', 'favicon.svg', ...requiredOcrFiles]) {
  if (!publicPaths.has(requiredFile)) errors.push(`Nödvändig produktionsfil saknas: ${requiredFile}`)
}

const viteAssets = [...publicPaths].filter((publicPath) => publicPath.startsWith('assets/'))
if (viteAssets.length === 0) errors.push('Inga hashade Vite-assets hittades.')
for (const asset of viteAssets) {
  if (!/-[A-Za-z0-9_-]{8,}\.[^.]+$/u.test(asset)) {
    errors.push(`Vite-asset saknar innehållshash: ${asset}`)
  }
}

const localPathVariants = [
  projectRoot,
  projectRoot.split(sep).join('/'),
  projectRoot.split(sep).join('\\\\'),
].filter((value, index, values) => value && values.indexOf(value) === index)

const forbiddenContentPatterns = [
  { label: 'localhost-URL', pattern: /https?:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?/iu },
  {
    label: 'lokal file-URL',
    pattern: /file:\/\/(?:\/?[A-Za-z]:[\\/]|\/(?:Users|home|workspace|tmp)[\\/])/iu,
  },
  { label: 'referens-PDF', pattern: /SIGHI-FoodList[^"'\s]*\.pdf/iu },
  { label: 'reference-sökväg', pattern: /reference[\\/]/iu },
  { label: 'intern auditdata', pattern: /extraction-review\.json|pdfSha256|tableRow|reviewReasons/iu },
  {
    label: 'privat nyckel',
    pattern: /-----BEGIN (?:EC |OPENSSH |RSA )?PRIVATE KEY-----/u,
  },
  {
    label: 'trolig API-hemlighet',
    pattern:
      /(?:api[_-]?key|client[_-]?secret|access[_-]?token)\s*[:=]\s*["'][A-Za-z0-9_./+=-]{16,}["']/iu,
  },
]

for (const absolutePath of files) {
  if (!inspectedTextExtensions.has(extname(absolutePath).toLocaleLowerCase('en-US'))) continue

  const contents = await readFile(absolutePath, 'utf8')
  const publicPath = toPublicPath(absolutePath)
  for (const localPath of localPathVariants) {
    if (contents.includes(localPath)) errors.push(`Lokal projektsökväg hittades i ${publicPath}`)
  }
  for (const { label, pattern } of forbiddenContentPatterns) {
    if (pattern.test(contents)) errors.push(`${label} hittades i ${publicPath}`)
  }
}

const totalBytes = (
  await Promise.all(files.map(async (file) => (await stat(file)).size))
).reduce((total, size) => total + size, 0)

if (errors.length > 0) {
  console.error('DIST-AUDIT MISSLYCKADES')
  for (const error of errors) console.error(`  FEL: ${error}`)
  process.exit(1)
}

console.log('Dist-audit GODKÄND')
console.log(`  Filer: ${files.length}`)
console.log(`  Total storlek: ${(totalBytes / (1024 * 1024)).toFixed(2)} MB`)
console.log('  Endast hashade app-assets, favicon och lokala OCR-resurser publiceras.')

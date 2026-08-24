import { defineConfig } from 'vite'
import type { Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { contentSecurityPolicy } from './config/securityHeaders.ts'

const ocrAssetSources = [
  {
    fileName: 'ocr-assets/worker.min.js',
    source: 'node_modules/tesseract.js/dist/worker.min.js',
    contentType: 'text/javascript; charset=utf-8',
  },
  ...[
    'tesseract-core-lstm.wasm.js',
    'tesseract-core-simd-lstm.wasm.js',
    'tesseract-core-relaxedsimd-lstm.wasm.js',
  ].map((name) => ({
    fileName: `ocr-assets/core/${name}`,
    source: `node_modules/tesseract.js-core/${name}`,
    contentType: 'text/javascript; charset=utf-8',
  })),
  {
    fileName: 'ocr-assets/lang/swe.traineddata.gz',
    source: 'node_modules/@tesseract.js-data/swe/4.0.0_best_int/swe.traineddata.gz',
    contentType: 'application/gzip',
  },
] as const

const projectRoot = fileURLToPath(new URL('.', import.meta.url))

function localOcrAssets(): Plugin {
  const assets = ocrAssetSources.map((asset) => ({
    ...asset,
    bytes: readFileSync(fileURLToPath(new URL(asset.source, import.meta.url))),
  }))

  return {
    name: 'histaminkoll-local-ocr-assets',
    buildStart() {
      for (const asset of assets) {
        this.emitFile({
          type: 'asset',
          fileName: asset.fileName,
          source: asset.bytes,
        })
      }
    },
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        response.setHeader('Content-Security-Policy', contentSecurityPolicy)
        const pathname = request.url?.split('?')[0]?.replace(/^\//, '')
        const asset = assets.find(({ fileName }) => fileName === pathname)

        if (!asset) {
          next()
          return
        }

        response.statusCode = 200
        response.setHeader('Content-Type', asset.contentType)
        response.setHeader('Cache-Control', 'no-store')
        response.end(asset.bytes)
      })
    },
    configurePreviewServer(server) {
      server.middlewares.use((_request, response, next) => {
        response.setHeader('Content-Security-Policy', contentSecurityPolicy)
        next()
      })
    },
  }
}

export default defineConfig({
  root: projectRoot,
  plugins: [react(), localOcrAssets()],
  build: {
    // Den minimerade SIGHI-listan ingår avsiktligt i den statiska klienten.
    chunkSizeWarningLimit: 700,
    target: 'es2022',
  },
})

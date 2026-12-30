import { resolve } from 'node:path'
import { readFileSync } from 'node:fs'
import { defineConfig, type Plugin, type HtmlTagDescriptor } from 'vite'
import react from '@vitejs/plugin-react'
import { palettePlugin } from './src/build/palettePlugin'
import {
  applicationBuild,
  backends,
  runtimeAssets,
  type Target,
} from './src/build/applicationBuild'
import { checkEmulators } from './src/build/checkEmulators'

const resources = new Map<string, string>(
  runtimeAssets.map((name) => ['/' + name, 'public/' + name]),
)
function localServer(): Plugin {
  return {
    name: 'pokecabinet-local-server',
    async configureServer(server) {
      await checkEmulators()
      server.middlewares.use((req, res, next) => {
        const path = req.url?.split('?')[0] ?? ''
        if (path.startsWith('/public/') || path === '/sw.js') {
          res.statusCode = 404
          res.end()
          return
        }
        const file = resources.get(path)
        if (!file) return next()
        const mime = path.endsWith('.js')
          ? 'text/javascript'
          : path.endsWith('.svg')
            ? 'image/svg+xml'
            : 'image/' + path.split('.').pop()
        res.setHeader('Content-Type', mime)
        res.end(readFileSync(file))
      })
    },
    async configurePreviewServer() {
      await checkEmulators()
    },
  }
}

function page(target: Target, development: boolean): Plugin {
  const title =
    target === 'preview'
      ? 'Vista previa · PokéCabinet · Mis cartas'
      : target === 'emulators'
        ? 'PokéCabinet · Pruebas locales'
        : 'PokéCabinet · Mis cartas'
  return {
    name: 'pokecabinet-page-metadata',
    transformIndexHtml() {
      const tags: HtmlTagDescriptor[] = []
      if (target === 'preview')
        tags.push(
          {
            tag: 'meta',
            attrs: {
              'http-equiv': 'Content-Security-Policy',
              content:
                "default-src 'self'; script-src 'self'; connect-src 'self' https://api.tcgdex.net https://assets.tcgdex.net; img-src 'self' data: blob: https://assets.tcgdex.net; style-src 'self' 'unsafe-inline'; frame-src 'none'; object-src 'none'; base-uri 'self'; form-action 'self'",
            },
            injectTo: 'head-prepend',
          },
          {
            tag: 'meta',
            attrs: { name: 'robots', content: 'noindex,nofollow' },
            injectTo: 'head-prepend',
          },
          {
            tag: 'meta',
            attrs: { name: 'preview-data', content: 'browser-only' },
            injectTo: 'head-prepend',
          },
        )
      tags.push({ tag: 'title', children: title, injectTo: 'head-prepend' })
      if (!development)
        tags.push({ tag: 'link', attrs: { rel: 'manifest', href: './manifest.webmanifest' } })
      return tags
    },
  }
}

export default defineConfig(({ command, mode, isPreview }) => {
  const development = command === 'serve' && !isPreview
  if (!development && !['production', 'pilot', 'hosting-preview'].includes(mode))
    throw Error('Modo de compilación desconocido: ' + mode)
  // Un servidor de desarrollo siempre usa emuladores, incluso con --mode production.
  const target: Target =
    development || mode === 'pilot'
      ? 'emulators'
      : mode === 'hosting-preview'
        ? 'preview'
        : 'production'
  const backend = backends[target]
  return {
    root: 'src',
    publicDir: false,
    resolve: { alias: { '#backend': resolve(backend) } },
    plugins: [
      react(),
      palettePlugin(),
      target === 'emulators' && localServer(),
      page(target, development),
      applicationBuild(target),
    ],
    server: {
      host: '127.0.0.1',
      port: 5173,
      strictPort: true,
      fs: {
        deny: [
          '**/public/**',
          '**/.git/**',
          '.env',
          '.env.*',
          '*.{crt,pem}',
          '**/src/backends/production.ts',
          '**/src/backends/demo.ts',
          '**/src/sw.js',
        ],
      },
    },
    preview: { host: '127.0.0.1', port: 4173, strictPort: true },
    build: {
      outDir: resolve(
        target === 'emulators'
          ? 'node_modules/.vite/emulators-build'
          : target === 'preview'
            ? 'dist-preview'
            : 'dist',
      ),
      emptyOutDir: true,
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes('/node_modules/@firebase/firestore/')) return 'firestore'
            if (id.includes('/node_modules/@firebase/')) return 'firebase'
            if (/\/node_modules\/(react|react-dom|scheduler)\//.test(id)) return 'react'
          },
        },
      },
    },
  }
})

import { emulatorPage } from './src/pilot/emulatorPage'
import { applicationBuild, runtimeAssets } from './src/pilot/productionBuild'
import { connectDeck } from './src/pilot/connectScreens'
import { buildSync } from 'esbuild'
import { readFileSync } from 'node:fs'
import { defineConfig, type Plugin } from 'vite'
import { palettePlugin } from './src/styles/palettePlugin'
import { connectInventory } from './src/pilot/connectInventory'
import react from '@vitejs/plugin-react'
import { emulators } from './firebase.pilot.json'

const assets = new Map<string, string>()
for (const file of runtimeAssets) assets.set('/' + file, 'public/' + file)
assets.set('/deck-review.js', 'public/deck-review.js')

function localAsset(file: string) {
  return file === 'public/deck-review.js'
    ? Buffer.from(connectDeck(readFileSync(file, 'utf8')))
    : readFileSync(file)
}
function localHome() {
  const source = readFileSync('public/index.html', 'utf8')
  const html = emulatorPage(connectInventory(source))
    .replace("navigator.serviceWorker.register('./sw.js')", 'Promise.resolve()')
    .replace('src="./firebase.js"', 'src="./local-sdk.js"')
    .replace(
      '<title>PokéCabinet · Mis cartas</title>',
      '<title>PokéCabinet · Pruebas locales</title>',
    )
  if (html.includes('serviceWorker.register(')) throw Error('Desactiva el worker en desarrollo')
  return html
}

function localSdk() {
  const result = buildSync({
    outfile: 'local-sdk.js',
    charset: 'utf8',
    jsx: 'automatic',
    define: { 'process.env.NODE_ENV': '"production"' },
    stdin: {
      contents:
        readFileSync('sdk.js', 'utf8') +
        '\nexport * from "./src/pilot/api.ts"' +
        '\nexport {connectAuthEmulator} from "firebase/auth"\nexport {connectFirestoreEmulator} from "firebase/firestore"',
      resolveDir: process.cwd(),
    },
    bundle: true,
    format: 'iife',
    globalName: 'FB',
    write: false,
    minify: true,
  })
  const css = result.outputFiles.find((file) => file.path.endsWith('.css'))!.text
  const script = result.outputFiles.find((file) => file.path.endsWith('.js'))!.text
  return Buffer.from(
    script +
      ';document.head.appendChild(document.createElement("style")).textContent=' +
      JSON.stringify(css) +
      ';',
  )
}

async function checkEmulators() {
  const endpoints: [string, typeof emulators.auth, string][] = [
    ['Auth', emulators.auth, '/emulator/v1/projects/demo-pokecabinet/config'],
    [
      'Firestore',
      emulators.firestore,
      '/v1/projects/demo-pokecabinet/databases/(default)/documents/inventory?pageSize=1',
    ],
  ]
  const failed = await Promise.all(
    endpoints.map(async ([name, host, path]) => {
      try {
        if (host.host !== '127.0.0.1') throw Error()
        const response = await fetch('http://127.0.0.1:' + host.port + path, {
          signal: AbortSignal.timeout(2500),
          redirect: 'error',
          headers: { Authorization: 'Bearer owner' },
        })
        const data = await response.json()
        if (response.ok && data && typeof data === 'object' && !data.error) return ''
      } catch {
        /* Mostrar todos los emuladores inaccesibles juntos. */
      }
      return name
    }),
  )
  if (failed.some(Boolean))
    throw new Error(
      'Emuladores locales requeridos sin conexión: ' +
        failed.filter(Boolean).join(', ') +
        '. Ejecuta npm run emulators en otra terminal.',
    )
}

function pilot(): Plugin {
  return {
    name: 'pokecabinet-pilot',
    async configureServer(server) {
      const examples = server.config.mode === 'examples'
      if (!examples) await checkEmulators()
      let sdk = examples ? null : localSdk()
      if (!examples) {
        server.watcher.on('change', (file) => {
          const path = file.replaceAll('\\', '/')
          if (
            path.endsWith('/public/index.html') ||
            path.endsWith('/sdk.js') ||
            /\/src\/(features|services|pilot|components)\/.*\.(tsx?|css)$/.test(path)
          ) {
            sdk = localSdk()
            server.ws.send({ type: 'full-reload' })
          }
        })
      }
      server.middlewares.use((req, res, next) => {
        const path = req.url?.split('?')[0] ?? ''
        if (path.startsWith('/public/') || path === '/sw.js') {
          res.statusCode = 404
          res.end()
          return
        }
        if (!examples && (path === '/' || path === '/index.html')) {
          res.setHeader('Content-Type', 'text/html; charset=utf-8')
          res.end(localHome().replace('<link rel="manifest" href="./manifest.webmanifest">', ''))
          return
        }
        if (path === '/local-sdk.js' && sdk) {
          res.setHeader('Content-Type', 'text/javascript')
          res.end(sdk)
          return
        }
        const file = assets.get(path)
        if (!file) return next()
        const mime = path.endsWith('.js')
          ? 'text/javascript'
          : path.endsWith('.svg')
            ? 'image/svg+xml'
            : 'image/' + path.split('.').pop()
        res.setHeader('Content-Type', mime)
        res.end(localAsset(file))
      })
    },
    async configurePreviewServer() {
      await checkEmulators()
    },
  }
}

export default defineConfig(({ command, mode, isPreview }) => {
  const testBuild = mode === 'pilot'
  const hostedPreview = mode === 'hosting-preview'
  const local = command === 'serve' && !isPreview
  return {
    plugins: [
      react(),
      palettePlugin(),
      (local || testBuild) && pilot(),
      applicationBuild(testBuild ? localHome : hostedPreview ? 'hosting-preview' : undefined),
    ],
    publicDir: false,
    server: {
      host: '127.0.0.1',
      port: 5173,
      strictPort: true,
      fs: { deny: ['**/public/**', '**/.git/**', '.env', '.env.*', '*.{crt,pem}'] },
    },
    preview: { host: '127.0.0.1', port: 4173, strictPort: true },
    build: {
      outDir: testBuild
        ? 'node_modules/.vite/pilot-build'
        : hostedPreview
          ? 'dist-preview'
          : 'dist',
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

import { buildSync } from 'esbuild'
import { readdirSync, readFileSync } from 'node:fs'
import { defineConfig, type Plugin } from 'vite'
import { palettePlugin } from './src/styles/palettePlugin'
import react from '@vitejs/plugin-react'
import { emulators } from './firebase.pilot.json'

const assets = new Map<string, string>()
for (const file of readdirSync('public/poke-assets')) {
  if (
    /^(mark|favicon|energy-[a-z]+|group-[a-z-]+)\.svg$|^banner-cards-\d+\.webp$|^apple-touch-icon\.png$|^favicon(-32\.png|\.ico)$/.test(
      file,
    )
  )
    assets.set('/poke-assets/' + file, 'public/poke-assets/' + file)
}
assets.set('/deck-review.js', 'public/deck-review.js')

function localHome() {
  const source = readFileSync('public/index.html', 'utf8')
  const config = {
    projectId: 'demo-pokecabinet',
    apiKey: 'demo-key',
    authDomain: 'demo-pokecabinet.firebaseapp.com',
  }
  const html = source
    .replace(
      /const firebaseApp=FB.initializeApp\(.*\)/,
      'const firebaseApp=FB.initializeApp(' + JSON.stringify(config) + ')',
    )
    .replace(
      'const auth=FB.getAuth(firebaseApp)',
      '$&\nFB.connectAuthEmulator(auth,"http://127.0.0.1:' +
        emulators.auth.port +
        '",{disableWarnings:true})',
    )
    .replace(
      /db=FB.initializeFirestore[^\r\n]*/,
      '$&\nFB.connectFirestoreEmulator(db,"127.0.0.1",' + emulators.firestore.port + ')',
    )
    .replace("navigator.serviceWorker.register('./sw.js')", 'Promise.resolve()')
    .replace('<link rel="manifest" href="./manifest.webmanifest">', '')
    .replace('src="./firebase.js"', 'src="./local-sdk.js"')
    .replace(
      '<title>PokéCabinet · Mis cartas</title>',
      '<title>PokéCabinet · Pruebas locales</title>',
    )
  if (
    !html.includes('FB.connectAuthEmulator(') ||
    !html.includes('FB.connectFirestoreEmulator(') ||
    html.includes('coucat-c1433') ||
    html.includes('serviceWorker.register(')
  ) {
    throw Error('Revisa el aislamiento del inicio local en vite.config.ts')
  }
  return html
}

function localSdk() {
  return buildSync({
    stdin: {
      contents:
        readFileSync('sdk.js', 'utf8') +
        '\nexport {connectAuthEmulator} from "firebase/auth"\nexport {connectFirestoreEmulator} from "firebase/firestore"',
      resolveDir: process.cwd(),
    },
    bundle: true,
    format: 'iife',
    globalName: 'FB',
    write: false,
    minify: true,
  }).outputFiles[0].contents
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
      const sdk = examples ? null : localSdk()
      server.middlewares.use((req, res, next) => {
        const path = req.url?.split('?')[0] ?? ''
        if (path.startsWith('/public/') || path === '/sw.js') {
          res.statusCode = 404
          res.end()
          return
        }
        if (!examples && (path === '/' || path === '/index.html')) {
          res.setHeader('Content-Type', 'text/html; charset=utf-8')
          res.end(localHome())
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
        res.end(readFileSync(file))
      })
    },
    transformIndexHtml(html, ctx) {
      if (ctx.server) return html
      const worker = html.match(/<script type="module"[^>]+><\/script>/)?.[0]
      if (!worker) throw Error('Falta el registro del service worker')
      return localHome() + worker
    },
    async configurePreviewServer() {
      await checkEmulators()
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'local-sdk.js', source: localSdk() })
      for (const [path, file] of assets)
        this.emitFile({ type: 'asset', fileName: path.slice(1), source: readFileSync(file) })
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: readFileSync('src/sw.js') })
    },
  }
}

export default defineConfig({
  plugins: [
    react(),
    palettePlugin(),
    pilot(),
    {
      name: 'register-production-worker',
      apply: 'build',
      transformIndexHtml: {
        order: 'pre',
        handler() {
          return '<!doctype html><html><head></head><body><script type="module" src="/src/register-worker.ts"></script></body></html>'
        },
      },
    },
  ],
  publicDir: false,
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    fs: { deny: ['**/public/**', '**/.git/**', '.env', '.env.*', '*.{crt,pem}'] },
  },
  preview: { host: '127.0.0.1', port: 4173, strictPort: true },
  build: { outDir: 'dist', emptyOutDir: true },
})

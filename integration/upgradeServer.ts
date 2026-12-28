import { execFileSync } from 'node:child_process'
import { buildSync } from 'esbuild'
import { preview } from 'vite'
import { emulatorPage } from '../src/build/emulatorPage'

// Última PWA clásica. Solo esta prueba necesita el historial de Git.
function classicFile(name: string) {
  return execFileSync('git', ['show', '037bc336c80d5f60bb0ac03f01d249656b5063c5:' + name])
}

// en memoria para aislar la cuenta y pausar Firestore sin bloquear la descarga del SW.
export async function staging() {
  const stable = emulatorPage(classicFile('public/index.html').toString())
  if (!stable.includes('navigator.serviceWorker.register('))
    throw Error('Falta el registro de la PWA estable')
  const sdk = buildSync({
    stdin: {
      contents:
        classicFile('sdk.js').toString() +
        '\nexport {connectAuthEmulator} from "firebase/auth"\nexport {connectFirestoreEmulator,disableNetwork} from "firebase/firestore"',
      resolveDir: process.cwd(),
    },
    bundle: true,
    write: false,
    format: 'iife',
    globalName: 'FB',
    minify: true,
  }).outputFiles[0].contents
  let classic = true
  let disconnected = false
  const server = await preview({
    mode: 'pilot',
    preview: { host: '127.0.0.1', port: 0, strictPort: false },
    plugins: [
      {
        name: 'upgrade-fixture',
        configurePreviewServer(server) {
          server.middlewares.use((req, res, next) => {
            if (disconnected) {
              res.writeHead(503).end()
              return
            }
            if (!classic) return next()
            const path = req.url?.split('?')[0] ?? ''
            const name = path === '/' ? 'index.html' : path.slice(1)
            if (
              !/^(?:index\.html|firebase\.js|sw\.js|deck-review\.js|manifest\.webmanifest|poke-assets\/[a-zA-Z0-9.-]+)$/.test(
                name,
              )
            )
              return next()
            res.setHeader('Cache-Control', 'no-store')
            if (name.endsWith('.js')) res.setHeader('Content-Type', 'text/javascript')
            if (name === 'index.html') res.setHeader('Content-Type', 'text/html; charset=utf-8')
            res.end(
              name === 'index.html'
                ? stable
                : name === 'firebase.js'
                  ? sdk
                  : classicFile('public/' + name),
            )
          })
        },
      },
    ],
  })
  return {
    origin: server.resolvedUrls!.local[0],
    upgrade() {
      classic = false
    },
    offline() {
      disconnected = true
    },
    online() {
      disconnected = false
    },
    close: () => server.close(),
  }
}

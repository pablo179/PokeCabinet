import { readFileSync } from 'node:fs'
import { buildSync } from 'esbuild'
import { preview } from 'vite'
import { emulatorPage } from '../src/pilot/emulatorPage'

// El HTML y el SW originales se sirven desde public/. Solo se adapta Firebase
// en memoria para aislar la cuenta y pausar Firestore sin bloquear la descarga del SW.
export async function staging() {
  const stable = emulatorPage(readFileSync('public/index.html', 'utf8'))
  if (!stable.includes('navigator.serviceWorker.register('))
    throw Error('Falta el registro de la PWA estable')
  const sdk = buildSync({
    stdin: {
      contents:
        readFileSync('sdk.js', 'utf8') +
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
                  : readFileSync('public/' + name),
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

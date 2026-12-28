import { readFileSync } from 'node:fs'
import type { Plugin } from 'vite'
import { generateWorker } from './precache'
import { previewPage } from '../preview/previewPage'

export const runtimeAssets = [
  'mark.svg',
  'favicon.svg',
  'favicon.ico',
  'favicon-32.png',
  'apple-touch-icon.png',
  'banner-cards-480.webp',
  'banner-cards-960.webp',
  'group-collection.svg',
  'group-deck-official.svg',
  'group-deck-informal.svg',
  ...['grass', 'fire', 'water', 'lightning', 'psychic', 'fighting', 'dark', 'metal'].map(
    (type) => 'energy-' + type + '.svg',
  ),
].map((name) => 'poke-assets/' + name)

const webManifest = 'manifest.webmanifest'
const entry = '/src/pilot/application.js'
const styles = '/src/pilot/application.css'

// El adaptador genera un solo módulo para que los controladores y el análisis
// compartan el ámbito de la sesión sin publicar objetos globales de Firebase.
function application(source: string, emulated: boolean, preview: boolean) {
  // El motor necesita el SDK antes de ejecutarse y debe estar disponible al iniciar la sesión.
  const scripts = Array.from(source.matchAll(/<script(?: src="([^"]+)")?>([\s\S]*?)<\/script>/g))
  const blocks = scripts.filter((script) => !script[1]).map((script) => script[2])
  const css = source.match(/<style>([\s\S]*?)<\/style>/)?.[1]
  if (
    blocks.length !== 3 ||
    scripts.at(-2)?.[1] !== './deck-review.js' ||
    !css ||
    !blocks[2].includes(preview ? 'FB.demo.watch(' : 'FB.initializeApp(')
  )
    throw Error('Revisa la estructura de la entrada de producción')
  const markup = source
    .replace(/<script(?: src="[^"]+")?>[\s\S]*?<\/script>/g, '')
    .replace('<html lang="es-MX">', '<html lang="es-MX"><head>')
    .replace(
      /<style>[\s\S]*?<\/style>/,
      '<script type="module" src="' + entry + '"></script></head><body>',
    )
    .replace('</html>', '</body></html>')
    .trimEnd()
  const dependencies = preview
    ? ["import * as FB from '/src/preview/demo.ts'"]
    : [
        "import * as firebase from '/sdk.js'",
        "import * as pilotApi from '/src/pilot/api.ts'",
        emulated
          ? "import {connectAuthEmulator} from 'firebase/auth';import {connectFirestoreEmulator} from 'firebase/firestore';const FB={...firebase,...pilotApi,connectAuthEmulator,connectFirestoreEmulator}"
          : 'const FB={...firebase,...pilotApi}',
      ]
  const code = [
    ...dependencies,
    "import '" + styles + "'",
    blocks[0],
    blocks[1],
    readFileSync('public/deck-review.js', 'utf8'),
    blocks[2],
    // Solo el navegador de los emuladores usa estas lecturas para comprobar la caché y el valor compartido.
    emulated ? 'Object.assign(globalThis,{store,priceFor})' : '',
    "import '/src/register-worker.ts'",
  ].join('\n;\n')
  return { markup, code, css }
}

export function applicationBuild(target?: 'hosting-preview' | (() => string)): Plugin {
  const pilotHome = typeof target === 'function' ? target : undefined
  const preview = target === 'hosting-preview'
  const packaged = new Set<string>()
  let app: ReturnType<typeof application>
  return {
    name: 'pokecabinet-application',
    apply: 'build',
    enforce: 'pre',
    buildStart() {
      for (const file of [
        'src/application.html',
        'public/deck-review.js',
        'public/' + webManifest,
        'src/sw.js',
      ])
        this.addWatchFile(file)
      const source = pilotHome
        ? pilotHome()
        : readFileSync('src/application.html', 'utf8').replaceAll('\r', '')
      app = application(preview ? previewPage(source) : source, !!pilotHome, preview)
    },
    transformIndexHtml: { order: 'pre', handler: () => app.markup },
    resolveId(id) {
      if (id === entry || id === styles) return id
    },
    load(id) {
      if (id === entry) return app.code
      if (id === styles) return app.css
    },
    // Vite ya generó index.html y asignó los nombres definitivos de los módulos.
    generateBundle: {
      order: 'post',
      handler(_, bundle) {
        packaged.clear()
        for (const name of runtimeAssets) packaged.add(name)
        const manifest = readFileSync('public/' + webManifest, 'utf8')
        const icons: { src: string }[] = JSON.parse(manifest).icons

        for (const { src } of icons) {
          if (!/^poke-assets\/(icon|maskable)-(192|512)\.png$/.test(src))
            throw Error('Icono inesperado: ' + src)
          packaged.add(src)
        }
        for (const fileName of packaged) {
          this.emitFile({
            type: 'asset',
            fileName,
            source: readFileSync('public/' + fileName),
          })
        }
        this.emitFile({ type: 'asset', fileName: webManifest, source: manifest })
        this.emitFile({
          type: 'asset',
          fileName: 'sw.js',
          source: generateWorker(bundle, readFileSync('src/sw.js', 'utf8')),
        })
      },
    },
    writeBundle(_, bundle) {
      const output = new Set(Object.keys(bundle))
      const requiredFiles = new Set([...packaged, webManifest, 'index.html', 'sw.js'])
      for (const required of requiredFiles) {
        if (!output.has(required)) this.error('Falta un recurso de la aplicación: ' + required)
      }
      for (const file of Object.values(bundle)) {
        if (requiredFiles.has(file.fileName)) continue
        if (!/^assets\/[a-zA-Z0-9_-]+-[a-zA-Z0-9_-]{8}\.(js|css)$/.test(file.fileName))
          this.error('Archivo fuera de la lista de distribución: ' + file.fileName)
        if (file.type !== 'chunk') continue
        if (
          preview &&
          /demo-pokecabinet|AIzaSy|firestore.googleapis.com|firebaseapp.com|connectAuthEmulator/.test(
            file.code,
          )
        )
          this.error('Proyecto de Firebase encontrado en la demo')
        for (const id of file.moduleIds) {
          if (
            preview &&
            (/\/node_modules\/(?:@firebase|firebase)\//.test(id) || id.endsWith('/sdk.js'))
          )
            this.error('La demo no permite el SDK de Firebase: ' + id)
          if (!preview && id.includes('/src/preview/'))
            this.error('La versión normal no permite datos ficticios')
          if (/\/(?:tests|integration|domain-tests)\/|\/src\/(?:Examples|main)\.tsx$/.test(id))
            this.error('Un módulo de prueba entró al paquete: ' + id)
        }
        if (!pilotHome && file.code.includes('demo-pokecabinet'))
          this.error('La compilación incluye el proyecto de pruebas')
      }
      const page = bundle['index.html']
      if (
        page?.type !== 'asset' ||
        typeof page.source !== 'string' ||
        !page.source.includes('type="module"') ||
        page.source.includes('local-sdk.js')
      )
        this.error('Entrada HTML de distribución inválida')
      for (const [, url] of page.source.matchAll(/(?:src|href)="([^"]+)"/g)) {
        if (!output.has(url.replace(/^\.?\//, ''))) this.error('Recurso HTML ausente: ' + url)
      }
    },
  }
}

import { readFileSync } from 'node:fs'
import type { Plugin } from 'vite'
import { generateWorker } from './precache'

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
]
  .map((name) => 'poke-assets/' + name)
  .concat('theme.js')

const webManifest = 'manifest.webmanifest'

export const backends = {
  production: 'src/backends/production.ts',
  emulators: 'src/backends/emulators.ts',
  preview: 'src/backends/demo.ts',
} as const
export type Target = keyof typeof backends
export function applicationBuild(target: Target): Plugin {
  const preview = target === 'preview'
  const emulated = target === 'emulators'
  const packaged = new Set<string>()
  return {
    name: 'pokecabinet-application-bundle',
    apply: 'build',
    buildStart() {
      for (const name of [...runtimeAssets, webManifest]) this.addWatchFile('public/' + name)
      this.addWatchFile('src/sw.js')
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
      const missing = new Set<string>([
        'src/main.ts',
        'src/startApplication.ts',
        'src/services/deckReview.js',
        backends[target],
      ])
      if (!preview) missing.add('src/backends/firebase.ts')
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
          for (const path of missing) if (id.endsWith('/' + path)) missing.delete(path)
          if (
            preview &&
            (/\/node_modules\/(?:@firebase|firebase)\//.test(id) ||
              id.endsWith('/src/backends/firebase.ts'))
          )
            this.error('La demo no permite el SDK de Firebase: ' + id)

          if (id.endsWith('/src/backends/production.ts') && target !== 'production')
            this.error('El inicio de producción está fuera de su entorno')
          if (id.endsWith('/src/backends/emulators.ts') && !emulated)
            this.error('Se incluyeron los emuladores fuera de las pruebas')
          if (!preview && id.endsWith('/src/backends/demo.ts'))
            this.error('La versión normal no permite datos ficticios')
          if (/\/(?:tests|integration|domain-tests)\//.test(id))
            this.error('Un módulo de prueba entró al paquete: ' + id)
        }
        if (!emulated && file.code.includes('demo-pokecabinet'))
          this.error('La compilación incluye el proyecto de pruebas')
      }
      if (missing.size) this.error('Faltan módulos de arranque: ' + [...missing].join(', '))
      const page = bundle['index.html']
      if (
        page?.type !== 'asset' ||
        typeof page.source !== 'string' ||
        !page.source.includes('type="module"') ||
        !page.source.includes('src="./theme.js"')
      )
        this.error('Entrada HTML de distribución inválida')
      for (const [, url] of page.source.matchAll(/(?:src|href)="([^"]+)"/g)) {
        if (!output.has(url.replace(/^\.?\//, ''))) this.error('Recurso HTML ausente: ' + url)
      }
    },
  }
}

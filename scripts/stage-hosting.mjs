import assert from 'node:assert/strict'
import { cpSync, lstatSync, readFileSync, rmSync } from 'node:fs'
import { argv } from 'node:process'

// Hosting exige que la carpeta pública esté dentro de la raíz de su configuración.
const mode = argv[2]
assert(mode === 'production' || mode === 'preview')
const preview = mode === 'preview'
const config = preview ? 'firebase/firebase.preview.json' : 'firebase/firebase.json'
const { hosting } = JSON.parse(readFileSync(config, 'utf8'))
const source = preview ? 'dist-preview' : 'dist'
assert.equal(hosting.public, source)
assert(lstatSync(source).isDirectory() && lstatSync('firebase').isDirectory())
const html = readFileSync(source + '/index.html', 'utf8')
assert.equal(html.includes('name="preview-data"'), preview)
const destination = 'firebase/' + source
rmSync(destination, { recursive: true, force: true })
cpSync(source, destination, {
  recursive: true,
  filter: (path) => {
    assert(!lstatSync(path).isSymbolicLink(), 'Enlace en el paquete: ' + path)
    return true
  },
})

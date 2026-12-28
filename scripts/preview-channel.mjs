/* global console, URL */
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync, readdirSync, lstatSync } from 'node:fs'
import { execPath } from 'node:process'
import { checkPreview } from './check-preview.mjs'

const config = 'firebase.preview.json'
const project = JSON.parse(readFileSync('.firebaserc', 'utf8')).projects.default
const channel = 'fase5-react'
const { hosting } = JSON.parse(readFileSync(config, 'utf8'))
assert.match(project, /^[a-z][a-z0-9-]{4,28}[a-z0-9]$/)
assert.equal(hosting.public, 'dist-preview')
assert(
  !hosting.site &&
    !hosting.target &&
    !hosting.rewrites &&
    !lstatSync(hosting.public).isSymbolicLink(),
)
const html = readFileSync('dist-preview/index.html', 'utf8')
assert(
  html.includes('name="preview-data" content="browser-only"'),
  'Solo se puede publicar la demo local',
)
const dir = hosting.public
const names = readdirSync(dir, { recursive: true, withFileTypes: true })
  .filter((f) => f.isFile())
  .map((file) => (file.parentPath + '/' + file.name).replaceAll('\\', '/').slice(dir.length + 1))
const worker = readFileSync(dir + '/sw.js', 'utf8')
const precache = JSON.parse(worker.match(/const \{ version, entries \} = (\{.*\})/)[1])
assert.deepEqual(
  names.sort(),
  [...precache.entries.map(([file]) => file), 'sw.js'].sort(),
  'Hay archivos ajenos al paquete de prueba',
)
for (const name of names.filter((name) => name.endsWith('.js'))) {
  const code = readFileSync(dir + '/' + name, 'utf8')
  assert(
    !/AIzaSy|firebaseapp\.com|firestore\.googleapis\.com|demo-pokecabinet|connectAuthEmulator/.test(
      code,
    ),
    'Revisa los recursos del canal',
  )
}

// Nunca se acepta el nombre de canal ni el proyecto por argumentos externos.
let result
try {
  const json = execFileSync(
    execPath,
    [
      'node_modules/firebase-tools/lib/bin/firebase.js',
      'hosting:channel:deploy',
      channel,
      '--expires',
      '48h',
      '--no-authorized-domains',
      '--config',
      config,
      '--project',
      project,
      '--non-interactive',
      '--json',
    ],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] },
  )
  const response = JSON.parse(json)
  assert.equal(response.status, 'success')
  result = response.result[project]
} catch (error) {
  const info = String(error.stdout ?? '')
  if (/not authenticated|authenticate|firebase login|credentials|not authorized/i.test(info))
    throw Error('Inicia sesión con npx firebase login y repite npm run preview:channel.')
  throw Error(
    'Firebase Hosting no confirmó la publicación. Revisa la sesión y el permiso de Hosting del proyecto.',
  )
}
const url = new URL(result.url)
assert(
  url.hostname.startsWith(project + '--' + channel + '-') &&
    url.hostname.endsWith('.web.app') &&
    url.protocol === 'https:',
)
console.log('Vista previa temporal:', url.origin, 'Caducidad:', result.expireTime)
await checkPreview(url.href)

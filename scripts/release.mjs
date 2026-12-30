/* global fetch, AbortSignal, Buffer, console, process */
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { setTimeout as wait } from 'node:timers/promises'

const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim()
const sha256 = (data) => createHash('sha256').update(data).digest('hex')
const site =
  'https://' +
  JSON.parse(readFileSync('firebase/.firebaserc', 'utf8')).projects.default +
  '.web.app/'

function stamp(commit) {
  const worker = readFileSync('dist/sw.js')
  const html = readFileSync('dist/index.html')
  writeFileSync(
    'dist/release.json',
    JSON.stringify({ commit, worker: sha256(worker), html: sha256(html) }),
  )
}

async function download(file) {
  const response = await fetch(site + file + '?check=' + Date.now(), {
    cache: 'no-store',
    signal: AbortSignal.timeout(8000),
  })
  if (!response.ok) throw Error(file + ': HTTP ' + response.status)
  return Buffer.from(await response.arrayBuffer())
}

async function verify(commit) {
  const release = JSON.parse((await download('release.json')).toString())
  if (release.commit !== commit) throw Error('Hosting todavía sirve otro commit')
  const [worker, html] = await Promise.all([download('sw.js'), download('index.html')])
  if (sha256(worker) !== release.worker || sha256(html) !== release.html)
    throw Error('El HTML o el service worker difieren de la compilación')
  const manifest = JSON.parse((await download('manifest.webmanifest')).toString())
  const modules = Array.from(
    html.toString().matchAll(/(?:src|href)="\.?\/?(assets\/[\w.-]+\.(?:js|css))"/g),
    (match) => match[1],
  )
  if (
    !modules.some((path) => path.endsWith('.js')) ||
    !modules.some((path) => path.endsWith('.css')) ||
    !manifest.icons?.length
  )
    throw Error('Faltan recursos de inicio')
  const resources = new Set([
    ...modules,
    ...manifest.icons.map((icon) => icon.src.replace(/^\.\//, '')),
    'poke-assets/mark.svg',
  ])
  const entries = JSON.parse(
    worker.toString().match(/const \{ version, entries \} = (\{.*\})/)?.[1] ?? '{}',
  ).entries
  const hashes = new Map(entries)
  for (const path of resources) {
    if (!hashes.has(path)) throw Error('Falta en precaché: ' + path)
    const bytes = await download(path)
    if ('sha256-' + createHash('sha256').update(bytes).digest('base64') !== hashes.get(path))
      throw Error('Recurso distinto: ' + path)
  }
  console.log('Versión verificada en', site, commit, release.worker)
}

async function publish() {
  if (git('branch', '--show-current') !== 'main' || git('status', '--porcelain'))
    throw Error('Integra los cambios en main y deja limpio el directorio antes de publicar.')
  const commit = git('rev-parse', 'HEAD')
  execFileSync('git', ['push', 'origin', commit + ':refs/heads/main'], { stdio: 'inherit' })
  console.log('Esperando a GitHub Actions y Firebase Hosting...', commit)
  const deadline = Date.now() + 600000
  while (true) {
    try {
      return await verify(commit)
    } catch (error) {
      if (Date.now() >= deadline)
        throw Error('Despliegue sin confirmar. Revisa GitHub Actions. ' + error.message)
      await wait(8000)
    }
  }
}

try {
  const mode = process.argv[2]
  if (mode === '--stamp') stamp(git('rev-parse', 'HEAD'))
  else if (mode === '--verify') {
    for (let attempt = 1; ; attempt++) {
      try {
        await verify(git('rev-parse', 'HEAD'))
        break
      } catch (error) {
        if (attempt === 6) throw error
        await wait(4000)
      }
    }
  } else if (!mode) await publish()
  else throw Error('Opción desconocida')
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}

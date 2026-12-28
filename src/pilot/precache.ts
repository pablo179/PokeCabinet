import { createHash } from 'node:crypto'
import type { OutputBundle } from 'rollup'

function digest(data: string | Uint8Array) {
  return createHash('sha256').update(data).digest('base64')
}

export function generateWorker(bundle: OutputBundle, template: string) {
  const files = Object.keys(bundle)
    .filter((name) => name !== 'sw.js')
    .sort()
  if (!files.includes('index.html') || !files.includes('manifest.webmanifest'))
    throw Error('La precaché necesita el HTML y el manifiesto finales')
  const entries = files.map((name) => {
    const file = bundle[name]
    const data = file.type === 'chunk' ? file.code : file.source
    return [name, 'sha256-' + digest(data)]
  })
  // También cambia la versión si se corrige únicamente el propio worker.
  const version = createHash('sha256')
    .update(template)
    .update(JSON.stringify(entries))
    .digest('hex')
  const marker = 'self.__PRECACHE__'
  if (template.split(marker).length !== 2) throw Error('Revisa el marcador de precaché de sw.js')
  return template.replace(marker, () => JSON.stringify({ version, entries }))
}

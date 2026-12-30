/* global self, fetch, caches, URL, Request, Response */

// Vite sustituye este marcador con las rutas y firmas del paquete compilado.
const { version, entries } = self.__PRECACHE__
const scope = self.registration.scope
const prefix = 'cartadex:' + scope + ':'
const shell = prefix + 'app:' + version
const index = new URL('index.html', scope).href
const resources = new Map(
  entries.map(([path, integrity]) => [new URL(path, scope).href, integrity]),
)

const images = prefix + 'images'
const sets = prefix + 'sets'
const limits = new Map([
  [images, 400],
  [sets, 80],
])

async function install() {
  const exists = await caches.has(shell)
  const cache = await caches.open(shell)
  try {
    // addAll realiza un solo lote. Una respuesta incompleta o de otra versión
    // rechaza la instalación antes de que el worker pueda atender solicitudes.
    await cache.addAll(
      Array.from(
        resources,
        ([url, integrity]) => new Request(url, { cache: 'reload', integrity, redirect: 'error' }),
      ),
    )
  } catch (error) {
    if (!exists) await caches.delete(shell)
    throw error
  }
}
self.addEventListener('install', (event) => event.waitUntil(install()))

async function activate() {
  // Sin skipWaiting: las pestañas abiertas terminan usando su propia versión.
  // El catálogo anterior contenía fichas completas con cotizaciones.
  await caches.delete(prefix + 'catalog')
  await self.clients.claim()
  for (const key of await caches.keys()) {
    if (key === shell || !key.startsWith(prefix)) continue
    // Las versiones anteriores a React usaban un número como identificador.
    if (/^(?:\d+|app:[a-f0-9]{64})$/.test(key.slice(prefix.length))) await caches.delete(key)
  }
}
self.addEventListener('activate', (event) => event.waitUntil(activate()))

let writes = Promise.resolve()
function remember(bucket, request, response) {
  const copy = response.clone()
  writes = writes
    .then(async () => {
      const cache = await caches.open(bucket)
      await cache.put(request, copy)
      const keys = await cache.keys()
      const excess = keys.length - limits.get(bucket)
      if (excess > 0) await Promise.all(keys.slice(0, excess).map((key) => cache.delete(key)))
    })
    .catch(() => {})
  return writes
}

async function cachedRequest(request, image) {
  const bucket = image ? images : sets
  const cache = await caches.open(bucket).catch(() => null)
  const hit = await cache?.match(request).catch(() => null)
  if (hit && request.cache !== 'reload') return hit
  try {
    const response = await fetch(request)
    const type = response.headers.get('content-type') || ''
    if (response.ok && type.startsWith(image ? 'image/' : 'application/json')) {
      await remember(bucket, request, response)
      return response
    }
    if (!image) return response
  } catch {
    // Cuando no hay red, aún se puede mostrar la otra resolución.
  }
  if (image && cache) {
    const other = new URL(request.url)
    other.pathname = other.pathname.endsWith('/high.webp')
      ? other.pathname.replace(/high\.webp$/, 'low.webp')
      : other.pathname.replace(/low\.webp$/, 'high.webp')
    const alternative = await cache.match(other.href)
    if (alternative) return alternative
  }
  return Response.error()
}

self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  const image =
    url.origin === 'https://assets.tcgdex.net' && /\/(low|high)\.webp$/.test(url.pathname)
  const lookup =
    url.origin === 'https://api.tcgdex.net' && /^\/v2\/(es-mx|en)\/sets$/.test(url.pathname)
  if (image || lookup) {
    event.respondWith(cachedRequest(request, image))
    return
  }
  url.search = ''
  const key = url.href === scope ? index : url.href
  if (!resources.has(key)) return
  event.respondWith(
    caches.open(shell).then(async (cache) => (await cache.match(key)) || fetch(request)),
  )
})

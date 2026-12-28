import { cardKey } from '../features/inventory/model.ts'

type CatalogData = Record<string, unknown>
export function createCatalog() {
  const cache = new Map<string, CatalogData | CatalogData[]>()
  const storeName = 'cartadex:' + new URL('./', location.href).href + ':catalog'
  async function catalog(path: string, signal?: AbortSignal, refresh = false) {
    if (!refresh && cache.has(path)) return cache.get(path)
    const response = await fetch('https://api.tcgdex.net/v2/' + path, {
      signal,
      credentials: 'omit',
      cache: refresh ? 'reload' : 'default',
    })
    if (response.status === 404) return null
    if (!response.ok) throw Error('TCGdex')
    const data = await response.json()
    if (
      !data ||
      typeof data !== 'object' ||
      (Array.isArray(data) && data.some((item) => !item || typeof item !== 'object'))
    )
      throw Error('Respuesta inválida de TCGdex')
    cache.set(path, data)
    return data
  }
  async function cardDetails(setId: string, local: string, signal?: AbortSignal, fresh = false) {
    const prefix = '/sets/' + encodeURIComponent(setId) + '/'
    const short = local.replace(/^([A-Z]*)0+(?=\d)/, '$1')
    const token = prefix + short
    if (!fresh && cache.has(token)) return cache.get(token)
    const aliases = [
      ...new Set([
        local,
        short,
        ...(/^\d+$/.test(short) ? [short.padStart(3, '0'), short.padStart(2, '0')] : []),
      ]),
    ]
    if (!fresh && window.caches) {
      try {
        const store = await caches.open(storeName)
        for (const locale of ['es-mx', 'en']) {
          for (const alias of aliases) {
            const hit = await store.match(
              'https://api.tcgdex.net/v2/' + locale + prefix + encodeURIComponent(alias),
            )
            if (!hit) continue
            const card = await hit.json()
            if (
              card?.name &&
              typeof card.localId === 'string' &&
              cardKey('', card.localId) === cardKey('', local)
            ) {
              cache.set(token, card)
              return card
            }
          }
        }
      } catch {
        /* La caché persistente es opcional. */
      }
    }
    const path = prefix + encodeURIComponent(local)
    const card =
      (await catalog('es-mx' + path, signal, fresh)) || (await catalog('en' + path, signal, fresh))
    if (
      card &&
      !Array.isArray(card) &&
      typeof card.name === 'string' &&
      typeof card.localId === 'string' &&
      cardKey('', card.localId) === cardKey('', local)
    ) {
      cache.set(token, card)
      return card
    }
    return null
  }
  return { catalog, cardDetails }
}

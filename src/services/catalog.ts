import { cardKey } from '../features/inventory/model.ts'

type CatalogData = Record<string, unknown>
export function createCatalog() {
  const cache = new Map<string, CatalogData | CatalogData[]>()
  async function catalog(path: string, signal?: AbortSignal, refresh = false) {
    const sets = path.includes('/sets?')
    if (sets && !refresh && cache.has(path)) return cache.get(path)
    const response = await fetch('https://api.tcgdex.net/v2/' + path, {
      signal,
      credentials: 'omit',
      cache: sets ? (refresh ? 'reload' : 'default') : 'no-store',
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
    // Al verificar mazos solo necesitamos los datos de reglas, no la respuesta completa.
    if (sets) cache.set(path, data)
    return data
  }
  async function cardDetails(setId: string, local: string, signal?: AbortSignal, fresh = false) {
    const prefix = '/sets/' + encodeURIComponent(setId) + '/'
    const short = local.replace(/^([A-Z]*)0+(?=\d)/, '$1')
    const token = prefix + short
    if (!fresh && cache.has(token)) return cache.get(token)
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

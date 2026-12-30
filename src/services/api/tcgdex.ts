import type { CardProvider, CatalogCard, CatalogSet, Language } from '../catalog.ts'
import { createJsonClient } from './http.ts'

function record(data: unknown): data is Record<string, unknown> {
  return !!data && typeof data === 'object' && !Array.isArray(data)
}

function list(data: unknown) {
  if (data === null) return []
  if (!Array.isArray(data) || !data.every(record)) throw Error('Lista inválida de TCGdex')
  return data
}

function parseCard(data: unknown, language: Language): CatalogCard | null {
  if (data === null) return null
  if (
    !record(data) ||
    typeof data.name !== 'string' ||
    !data.name ||
    typeof data.localId !== 'string'
  )
    throw Error('Ficha inválida de TCGdex')
  const asset =
    typeof data.image === 'string' && data.image.startsWith('https://assets.tcgdex.net/')
      ? data.image
      : null
  const set = record(data.set) ? data.set : undefined
  return {
    ...data,
    language,
    name: data.name,
    localId: data.localId,
    expansion: typeof set?.name === 'string' ? set.name : '',
    official: officialCount(set),
    thumbnail: asset ? asset + '/low.webp' : null,
    fullImage: asset ? asset + '/high.webp' : null,
  }
}

function officialCount(set?: Record<string, unknown>) {
  const count = set?.cardCount
  if (record(count) && typeof count.official === 'number') return count.official
}

export function createTCGdex(request?: typeof fetch): CardProvider {
  const get = createJsonClient('https://api.tcgdex.net/v2/', request)
  return {
    name: 'TCGdex',
    async sets(code, language, options) {
      const result = await get(language + '/sets', {
        ...options,
        cache: options.cache ?? 'default',
        query: { 'abbreviation.official': 'eq:' + code },
      })
      return list(result).map((set): CatalogSet => {
        if (typeof set.id !== 'string' || !set.id) throw Error('Expansión inválida de TCGdex')
        return { id: set.id, official: officialCount(set) }
      })
    },
    async printing(setId, local, language, options) {
      const path = language + '/sets/' + encodeURIComponent(setId) + '/' + encodeURIComponent(local)
      return parseCard(await get(path, options), language)
    },
    async byId(id, options) {
      return parseCard(await get('en/cards/' + encodeURIComponent(id), options), 'en')
    },
    async reprints(name, format, options) {
      const query = { name: 'eq:' + name, ['legal.' + format]: 'true' }
      const data = await get('en/cards', { ...options, query })
      if (data === null) throw Error('No se pudo verificar la reimpresión')
      return list(data).map((card) => {
        if (typeof card.id !== 'string' || typeof card.name !== 'string')
          throw Error('Reimpresión inválida de TCGdex')
        return { id: card.id, name: card.name }
      })
    },
  }
}

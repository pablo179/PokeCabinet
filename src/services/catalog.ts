import { cardKey, norm, type Printing } from '../features/inventory/model.ts'
import { deadline } from './api/http.ts'

export type Language = 'es-mx' | 'en'
export type CatalogSet = { id: string; official?: number }
export type CatalogCard = Record<string, unknown> & {
  name: string
  localId: string
  language: Language
  expansion: string
  official?: number
  thumbnail: string | null
  fullImage: string | null
}
type Options = { signal: AbortSignal; cache?: RequestCache }
export interface CardProvider {
  name: string
  sets(code: string, language: Language, options: Options): Promise<CatalogSet[]>
  printing(
    id: string,
    number: string,
    language: Language,
    options: Options,
  ): Promise<CatalogCard | null>
  byId(id: string, options: Options): Promise<CatalogCard | null>
  reprints(name: string, format: string, options: Options): Promise<{ id: string; name: string }[]>
}

type Print = Pick<Printing, 'code' | 'number'>
type Mode = 'registration' | 'viewer' | 'refresh'
const timeouts = { registration: 8000, viewer: 12000, refresh: 10000 }

// En el alta, una expansión única permite explicar una discrepancia con el número impreso.
// Al abrir una carta registrada exigimos el denominador exacto para no asignar otro precio.
function selectSet(sets: CatalogSet[], denominator: string, registration = false) {
  const choices =
    denominator && !(registration && sets.length === 1)
      ? sets.filter((set) => set.official === Number(denominator))
      : sets
  return choices.length === 1 ? choices[0] : null
}

export function createCatalog(provider: CardProvider) {
  const expansions = new Map<string, CatalogSet[]>()
  // Solo resultados válidos durante la sesión. Una búsqueda cancelada no bloquea la siguiente.
  const cards = new Map<string, CatalogCard>()

  async function findPrinting({ code, number }: Print, signal: AbortSignal, mode: Mode = 'viewer') {
    const [local, denominator] = number.split('/')
    const options = { signal: deadline(timeouts[mode], signal) }
    options.signal.throwIfAborted()
    let sets = expansions.get(code)
    if (!sets) {
      sets = await provider.sets(code, 'es-mx', options)
      if (!sets.length) sets = await provider.sets(code, 'en', options)
      if (sets.length) expansions.set(code, sets)
    }
    const set = selectSet(sets, denominator, mode === 'registration')
    if (!set) return { error: 'set' } as const
    const key = cardKey(set.id, local)
    const cached = cards.get(key)
    if (cached && mode !== 'refresh') return { card: cached }
    const card =
      (await provider.printing(set.id, local, 'es-mx', options)) ??
      (await provider.printing(set.id, local, 'en', options))
    if (!card || cardKey(code, norm(card.localId)) !== cardKey(code, local))
      return { error: 'card' } as const
    cards.set(key, card)
    return { card }
  }

  // Los tres trabajadores comparten consultas solo durante la misma revisión.
  function createDeckQueries() {
    const requests = new Map<string, Promise<unknown>>()
    function once<T>(key: string, load: (options: Options) => Promise<T>): Promise<T> {
      if (!requests.has(key)) requests.set(key, load({ signal: deadline(9000), cache: 'reload' }))
      return requests.get(key) as Promise<T>
    }
    const byId = (id: string) => once('id:' + id, (options) => provider.byId(id, options))
    async function findCard(row: Print, knownId?: string) {
      const [local, denominator] = row.number.split('/')
      function verify(card: CatalogCard) {
        if (
          cardKey(row.code, norm(card.localId)) !== cardKey(row.code, local) ||
          (denominator && card.official && Number(denominator) !== card.official)
        )
          throw Error('Impresión incorrecta')
        return card
      }
      if (knownId) {
        const known = await byId(knownId)
        if (known) return verify(known)
      }
      const sets = await once('sets:' + row.code, (options) =>
        provider.sets(row.code, 'en', options),
      )
      const set = selectSet(sets, denominator)
      if (!set) return null
      for (const n of new Set([local, local.replace(/^0+(?=\d)/, ''), local.toLowerCase()])) {
        const card = await once(JSON.stringify([set.id, n]), (options) =>
          provider.printing(set.id, n, 'en', options),
        )
        if (card) return verify(card)
      }
      return null
    }
    function reprints(name: string, format: string) {
      return once('reprints:' + format + ':' + name, (options) =>
        provider.reprints(name, format, options),
      )
    }
    return { byId, findCard, reprints }
  }
  return { name: provider.name, findPrinting, createDeckQueries }
}

export type Catalog = ReturnType<typeof createCatalog>
